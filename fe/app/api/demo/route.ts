// Server side of the demo: the shared demo payer and the attack tiles. Keys come from env (see .env.example).
import { after } from "next/server";
import { contract, Keypair, rpc } from "@stellar/stellar-sdk";
import { CONTRACT_ID, PASSPHRASE, RPC_URL, contractError, getLei, invoiceHash, payError, resolve, toUnits } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";
import { limiter } from "@/lib/limit";

const MAX_DEMO_PAY = toUnits("1"); // per click, so the shared balance lasts
// Room for a visitor to try everything a few times; at most 5 USDC an hour per network.
const TEN_MINUTES = 600_000;
const waitForAny = limiter(20, TEN_MINUTES);
const waitForPay = limiter(5, 6 * TEN_MINUTES);
const server = new rpc.Server(RPC_URL);

/** How long a frozen LEI or a waiting change stays on show before the verifier clears it for the next visitor. */
const SHOW_MS = 60_000;
export const maxDuration = 120; // the action itself, plus the wait above
let lastClaim = 0;

const key = (name: string) => {
  const s = process.env[name];
  if (!s) throw new Error(`Not run: this copy of the app has no demo keys (${name}). \`npm run demo\` attacks a fresh registry without any.`);
  return Keypair.fromSecret(s);
};

type Methods = Record<string, (args: object) => Promise<contract.AssembledTransaction<unknown>>>;
const clientFor = async (kp: Keypair) =>
  (await contract.Client.from({
    contractId: CONTRACT_ID,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: kp.publicKey(),
    ...contract.basicNodeSigner(kp, PASSPHRASE),
  })) as unknown as Methods;

const leiOf = async (address: string) => {
  const v = await resolve(address);
  if (!v) throw new Error(`Demo address ${address} is not bound yet: run npm run demo first`);
  return v.lei;
};

/** A contract error comes back as a failed simulation, not a throw: turn it into one. */
async function built<T>(p: Promise<contract.AssembledTransaction<T>>) {
  const tx = await p;
  if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
  return tx;
}

/** Adds the signature of a non-source address the call needs. */
const cosign = (tx: contract.AssembledTransaction<unknown>, kp: Keypair) =>
  tx.signAuthEntries({ address: kp.publicKey(), ...contract.basicNodeSigner(kp, PASSPHRASE) });

/** Methods that return `Result<T, Error>` come back wrapped in `Ok`. */
const unwrap = (r: unknown) => (r as { unwrap?: () => unknown })?.unwrap?.() ?? r;
const sent = (s: contract.SentTransaction<unknown>) => ({ hash: s.sendTransactionResponse?.hash, result: unwrap(s.result) });

/** The verifier keeps the bound address, so the claim tile starts from Verified again. */
async function liftFreeze(lei: string) {
  const v = await getLei(lei);
  if (v?.status !== "Frozen") return;
  const c = await clientFor(key("DRAWEE_VERIFIER_SECRET"));
  await (await built(c.unfreeze({ lei, keep: v.payout }))).signAndSend();
}
const logLift = (e: unknown) => console.error("unfreeze after the claim demo failed:", e);

/** The verifier cancels the waiting change, if there is one. */
async function cancelPending(lei: string) {
  if (!(await getLei(lei))?.pendingPayout) return;
  const verifier = key("DRAWEE_VERIFIER_SECRET");
  await (await built((await clientFor(verifier)).cancel_change({ lei, by: verifier.publicKey() }))).signAndSend();
}

/** Submits a transaction that lacks a signature the contract needs, so the refusal is on-chain with a hash. */
async function submitUnsigned(tx: contract.AssembledTransaction<unknown>, kp: Keypair) {
  const built = tx.built!;
  built.sign(kp);
  const r = await server.sendTransaction(built);
  if (r.status === "ERROR") return { hash: undefined };
  const done = await server.pollTransaction(r.hash, { attempts: 20 });
  return { hash: r.hash, onChain: done.status };
}

/** The account each action sends from. `lapsed` sends nothing. */
const SENDER: Record<string, string> = { pay: "payer", swap: "attacker", claim: "verifier", finalize: "verifier" };
const lines = new Map<string, Promise<unknown>>();
/**
 * One transaction at a time per shared account. Two sent together carry the same sequence number: the network answers
 * PENDING to both, then silently drops one, and that visitor waits half a minute for an error.
 * ponytail: a line per server instance, like the limits above. Two instances can still clash; "Try again" works then.
 */
function inLine<T>(account: string | undefined, run: () => Promise<T>): Promise<T> {
  if (!account) return run();
  const mine = (lines.get(account) ?? Promise.resolve()).then(run);
  lines.set(account, mine.catch(() => {})); // One failed action must not stop the ones behind it.
  return mine;
}

type Body = { action: string; lei?: string; amount?: string; invoice?: string };
const unexpected = () => Response.json({ error: "Expected a refusal but the contract accepted it" }, { status: 500 });

/** Pays from the shared demo account. */
async function pay({ lei, amount, invoice = "" }: Body) {
  const units = toUnits(amount ?? "0");
  if (units <= 0n || units > MAX_DEMO_PAY) return Response.json({ error: "Demo payments are 0 to 1 USDC" }, { status: 400 });
  if (typeof invoice !== "string" || invoice.length > 64) return Response.json({ error: "An invoice number has at most 64 characters" }, { status: 400 });
  const payer = key("DRAWEE_PAYER_SECRET");
  const tx = await built((await clientFor(payer)).pay({ from: payer.publicKey(), lei, amount: units, invoice: invoiceHash(invoice) }));
  return Response.json(sent(await tx.signAndSend()));
}

/** Attacker asks to move the vendor's payout to itself. Only the attacker signs; the owner does not. */
async function swap() {
  const attacker = key("DRAWEE_ATTACKER_SECRET");
  const lei = await leiOf(DEMO.vendor.address);
  const tx = await built((await clientFor(attacker)).request_change({ lei, new_payout: attacker.publicKey() }));
  const r = await submitUnsigned(tx, attacker);
  if (r.onChain === "FAILED") return Response.json({ refused: "owner did not sign", ...r });
  return Response.json({ error: `No refusal recorded on-chain (${r.onChain ?? "not accepted by the network"})`, ...r });
}

/** A second address claims a bound LEI, with a real verifier signature. The contract freezes, never overwrites. */
async function claim() {
  const verifier = key("DRAWEE_VERIFIER_SECRET");
  const attacker = key("DRAWEE_ATTACKER_SECRET");
  const c = await clientFor(verifier);
  const lei = await leiOf(DEMO.claimed.address);
  const mine = ++lastClaim;
  // Normally a no-op. If it fails the claim below still answers Frozen, so it must not stop the demo.
  await liftFreeze(lei).catch(logLift);
  const { record } = (await c.get({ lei })).result as { record: object };
  const tx = await built(c.register({ lei, payout: attacker.publicKey(), record }));
  await cosign(tx, attacker);
  const s = sent(await tx.signAndSend());
  // ponytail: best effort, and only this instance's claims are counted. If it is lost, the next claim lifts the freeze first.
  after(async () => {
    await new Promise((r) => setTimeout(r, SHOW_MS));
    if (mine === lastClaim) await inLine("verifier", () => liftFreeze(lei)).catch(logLift);
  });
  return Response.json({ ...s, result: (s.result as { tag: string }).tag });
}

/** Puts a payout change on the demo LEI: owner and new address both sign it, as a real change needs. */
async function ensurePendingChange(lei: string) {
  const v = await getLei(lei);
  if (v?.pendingPayout && v.readyAt && v.readyAt > new Date()) return;
  await cancelPending(lei); // Its delay is over, so it could be finalized: replace it with a fresh one.
  const owner = key("DRAWEE_PENDING_OWNER_SECRET");
  const next = key("DRAWEE_PENDING_NEXT_SECRET");
  const tx = await built((await clientFor(owner)).request_change({ lei, new_payout: next.publicKey() }));
  await cosign(tx, next);
  await tx.signAndSend();
}

/** Attacker finalizes a payout change before its public delay ends. Refused in simulation, so nothing is sent. */
async function finalize() {
  const lei = await leiOf(DEMO.pending.address);
  await ensurePendingChange(lei);
  // Once the 300 s delay is over anyone may finalize it, which would move the demo company away from its address. So it is
  // always cancelled well before that, even if another visitor has just pressed the button: their next press asks for a new one.
  after(async () => {
    await new Promise((r) => setTimeout(r, SHOW_MS));
    await inLine("verifier", () => cancelPending(lei)).catch((e) => console.error("cancel after the finalize demo failed:", e));
  });
  await built((await clientFor(key("DRAWEE_ATTACKER_SECRET"))).finalize_change({ lei }));
  return unexpected();
}

/** Pays an LEI whose GLEIF record was not renewed. Refused in simulation, so nothing is sent. */
async function lapsed() {
  const payer = key("DRAWEE_PAYER_SECRET");
  const lei = await leiOf(DEMO.lapsed.address);
  await built((await clientFor(payer)).pay({ from: payer.publicKey(), lei, amount: 1n, invoice: undefined }));
  return unexpected();
}

const ACTIONS = new Map<string, (body: Body) => Promise<Response>>(Object.entries({ pay, swap, claim, finalize, lapsed }));

function tooMany(req: Request, action: string) {
  // Vercel sets this header itself, so a visitor cannot spoof it there.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const wait = waitForAny(ip) || (action === "pay" ? waitForPay(ip) : 0);
  if (!wait) return null;
  return Response.json(
    { error: `Not run: too many demo requests from your network. Try again in ${Math.ceil(wait / 60)} min, or run \`npm run demo\`, which has no limit.` },
    { status: 429, headers: { "Retry-After": String(wait) } },
  );
}

function failed(action: string, e: unknown) {
  const message = action === "pay" || action === "lapsed" ? payError(e) : contractError(e);
  if (message.startsWith("USDC token"))
    return Response.json(
      { error: "The shared demo account is out of testnet USDC. Pay from your own wallet, or run `npm run demo`, which needs no USDC." },
      { status: 503 },
    );
  // Only an answer from a contract is a refusal. A missing key or a dead RPC must never look like one.
  return /Error\(Contract, #\d+\)/.test(String(e)) ? Response.json({ refused: message }) : Response.json({ error: message }, { status: 500 });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Body | null;
  const run = ACTIONS.get(body?.action ?? "");
  if (!body || !run) return Response.json({ error: "Unknown action" }, { status: 400 });
  try {
    return tooMany(req, body.action) ?? (await inLine(SENDER[body.action], () => run(body)));
  } catch (e) {
    return failed(body.action, e);
  }
}
