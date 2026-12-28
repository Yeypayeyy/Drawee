// npm run health: is the live demo still working? Runs every day in CI (.github/workflows/daily.yml). Needs no keys.
import { contract } from "@stellar/stellar-sdk";
import { type Methods, PASSPHRASE, RPC_URL, SHARED_CONTRACT } from "./chain.ts";

const SITE = process.env.DRAWEE_SITE ?? "https://drawee-weld.vercel.app";
const VENDOR_LEI = "648800H9FY4X3GLNAR55"; // Osprey Shipping, the vendor in the app
const PENDING_LEI = "926900B3A5F7650E3741"; // PT Perdana Lintas Samudra
const PENDING_ADDRESS = "GDOXUU7MXTHCLOFWSS4PZYEEQVJQHLPI2TX5V3WSVD5ZOWMQAOKH3U23"; // same as DEMO.pending in fe/lib/demo.ts
const PAYER = "GCFFRNDURRM2SO23GNYOYKHTTVLM263WVBM5UAX2J7GXHY7K5CPH6YD6"; // the shared demo account
const LOW_USDC = 10; // one visitor can spend 5 an hour. Refill at https://faucet.circle.com

const page = (path: string) => async () => {
  const r = await fetch(SITE + path);
  return [r.ok, `HTTP ${r.status}`] as const;
};

const checks: Record<string, () => Promise<readonly [boolean, string]>> = {
  "landing page opens": page("/"),
  "/app opens": page("/app"),
  "Osprey Shipping is Verified": async () => {
    const c = (await contract.Client.from({ contractId: SHARED_CONTRACT, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL })) as unknown as Methods;
    const v = (await c.get({ lei: VENDOR_LEI })).result as { status: { tag: string } } | undefined;
    return [v?.status.tag === "Verified", v?.status.tag ?? "not bound"];
  },
  // The "Skip the wait" attack puts a change on this company and cancels it a minute later. Left over, anyone could finalize it.
  "PT Perdana keeps its demo address": async () => {
    const c = (await contract.Client.from({ contractId: SHARED_CONTRACT, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL })) as unknown as Methods;
    const v = (await c.get({ lei: PENDING_LEI })).result as { payout: string; pending_payout?: string | null; ready_at: bigint } | undefined;
    const open = !!v?.pending_payout && Number(v.ready_at) * 1000 <= Date.now();
    return [v?.payout === PENDING_ADDRESS && !open, open ? "a change is waiting that anyone can finalize: press the attack once to replace it" : (v?.payout ?? "not bound")];
  },
  // Goes through the server and its keys, but the contract refuses in simulation, so it spends nothing.
  "the site's server reaches the contract": async () => {
    const r = await fetch(`${SITE}/api/demo`, { method: "POST", body: JSON.stringify({ action: "lapsed" }) });
    const text = await r.text();
    return [text.includes('"refused":"#6 Lapsed"'), text.slice(0, 200)];
  },
  [`demo account holds at least ${LOW_USDC} USDC`]: async () => {
    const r = await fetch(`https://horizon-testnet.stellar.org/accounts/${PAYER}`);
    if (!r.ok) return [false, `balance not read: Horizon answered HTTP ${r.status}`];
    const { balances = [] } = (await r.json()) as { balances?: { asset_code?: string; balance: string }[] };
    const usdc = balances.find((b) => b.asset_code === "USDC")?.balance ?? "0";
    return [Number(usdc) >= LOW_USDC, `${usdc} USDC`];
  },
};

await Promise.all(
  Object.entries(checks).map(async ([what, run]) => {
    const [ok, detail] = await run().catch((e) => [false, String(e)] as const);
    console.log(ok ? "ok  " : "FAIL", `${what}: ${detail}`);
    if (!ok) process.exitCode = 1;
  }),
);
