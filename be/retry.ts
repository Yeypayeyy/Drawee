// One dropped connection must not end a two-minute demo.
import { xdr } from "@stellar/stellar-sdk";

const BUSY = [429, 502, 503, 504];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * `fetch` that tries again for up to two minutes while there is no complete answer: no connection, a connection that drops
 * halfway through the body, silence for 20 s, a busy gateway, or a network that says TRY_AGAIN_LATER to a transaction.
 * Sending a signed transaction again is safe: its sequence number lets the network apply it only once.
 */
export const retrying = (once: typeof fetch, giveUpAfter = 120_000, pause = 1000): typeof fetch => async (input, init) => {
  const start = Date.now();
  const sending = String(init?.body).includes('"sendTransaction"');
  for (let attempt = 1; ; attempt++) {
    const last = () => Date.now() - start >= giveUpAfter;
    try {
      const signals = [AbortSignal.timeout(20_000), ...(init?.signal ? [init.signal] : [])];
      const r = await once(input, { ...init, signal: AbortSignal.any(signals) });
      const text = await r.arrayBuffer();
      const result = sending && r.ok ? JSON.parse(new TextDecoder().decode(text)).result : undefined;
      if ((!BUSY.includes(r.status) && result?.status !== "TRY_AGAIN_LATER") || last()) {
        // The network already has it, so the attempt whose answer was lost did arrive: report it as sent, and the caller waits for its result.
        if (attempt > 1 && result && alreadyThere(result)) return Response.json({ result: { status: "PENDING", hash: result.hash } });
        return new Response(text.byteLength ? text : null, r);
      }
    } catch (e) {
      if (init?.signal?.aborted || last()) throw e;
    }
    if (attempt === 2) console.error("  (connection trouble, still trying)");
    await sleep(Math.min(attempt, 5) * pause);
  }
};

const alreadyThere = (r: { status: string; errorResultXdr?: string }) =>
  r.status === "DUPLICATE" ||
  (r.status === "ERROR" && !!r.errorResultXdr && xdr.TransactionResult.fromXdr(r.errorResultXdr, "base64").result.type === "txBadSeq");
