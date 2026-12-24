// Varial on a phone is a separate app, not a browser extension, so it is reached over WalletConnect.
// Docs: https://docs.varialwallet.com/mobile-walletconnect/installation
type Client = Awaited<ReturnType<typeof import("@walletconnect/sign-client").SignClient.init>>;

// Names this app to WalletConnect's relay. Public by design: every visitor's browser sends it.
const PROJECT_ID = process.env.NEXT_PUBLIC_WC_PROJECT_ID ?? "9642fdbe34ac760627d20e928ff19e19";
const CHAIN = "stellar:testnet";
// The link Varial registered with WalletConnect (it kept its Freighter scheme). The app silently ignores any other path.
const APP = "freighterwallet://wc-redirect";

export const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

let started: Promise<Client> | undefined;
const start = () =>
  (started ??= import("@walletconnect/sign-client")
    .then(({ SignClient }) =>
      SignClient.init({
        projectId: PROJECT_ID,
        metadata: {
          name: "Drawee",
          description: "Check the company, not the address. Stellar testnet.",
          url: location.origin,
          icons: [`${location.origin}/icon.svg`],
        },
      }),
    )
    .catch((e) => {
      started = undefined;
      throw e;
    }));

/** When the app cannot process a message, WalletConnect sends its Error as JSON, which arrives as an empty {}. */
const unread = (step: "connection" | "payment", e: { message?: string }) =>
  e?.message ? e : new Error(`Varial could not read the ${step} request, so nothing was paid. Unlock Varial, set it to Testnet, then tap Pay with Varial again. (Its answer: ${JSON.stringify(e)})`);

/** The page is hidden once the user switches to Varial. Already there: give the app a moment. */
const varialOpened = () =>
  new Promise<unknown>((done) =>
    document.visibilityState === "hidden" ? setTimeout(done, 2000) : document.addEventListener("visibilitychange", done, { once: true }),
  );

/**
 * Connects to the Varial app and returns the account and its signer. A browser only opens another app from a tap,
 * so each time Varial is needed `ask` gets the link for the page to show, and "" once the answer is in.
 */
export async function varialApp(ask: (link: string) => void) {
  const client = await start();
  let session = client.session.getAll().find((s) => s.expiry * 1000 > Date.now() && s.namespaces.stellar?.accounts.some((a) => a.startsWith(CHAIN)));
  if (!session) {
    const { uri, approval } = await client.connect({
      optionalNamespaces: { stellar: { chains: [CHAIN], methods: ["stellar_signXDR"], events: ["accountsChanged"] } },
    });
    if (!uri) throw new Error("WalletConnect did not return a link. Try again.");
    ask(`${APP}/wc?uri=${encodeURIComponent(uri)}`);
    session = await approval().catch((e) => {
      throw unread("connection", e);
    });
    ask("");
  }
  const { topic, namespaces } = session;
  const address = namespaces.stellar?.accounts.find((a) => a.startsWith(CHAIN))?.split(":")[2];
  if (!address) throw new Error("Varial did not share a testnet account. Switch it to Testnet in its settings and try again.");
  return {
    address,
    signTransaction: async (xdr: string) => {
      for (let tries = 1; ; tries++) {
        const answer = client.request<{ signedXDR: string }>({ topic, chainId: CHAIN, request: { method: "stellar_signXDR", params: { xdr } } });
        ask(APP);
        try {
          const { signedXDR } = await answer;
          ask("");
          return { signedTxXdr: signedXDR, signerAddress: address };
        } catch (e) {
          if ((e as Error)?.message) throw e; // A real answer, such as "User rejected the request".
          if (tries === 4) {
            // Forget the connection: the app may no longer know it, and the next try then connects afresh.
            await client.disconnect({ topic, reason: { code: 6000, message: "Connecting again" } }).catch(() => {});
            throw unread("payment", e as object);
          }
          // Right after connecting, Varial is in the background and answers {}. Ask again once the user opens it.
          await varialOpened();
        }
      }
    },
  };
}
