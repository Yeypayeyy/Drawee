"use client";
import { useEffect, useRef, useState } from "react";
import { contract, rpc } from "@stellar/stellar-sdk";
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { CONTRACT_ID, PASSPHRASE, RPC_URL, isLei, payError, short, toUnits, txUrl, type View } from "@/lib/drawee";
import { onPhone, varialApp } from "@/lib/varial-mobile";

type Result = { hash?: string; refused?: string; error?: string };

/** The browser extension, when there is one. */
async function varialExtension() {
  if (!(await isConnected()).isConnected) throw new Error("The Varial extension was not found in this browser. Install it, or pay from the demo account.");
  const { address, error } = await requestAccess();
  if (error || !address) throw new Error(error?.message ?? "Varial did not share an address. Is it on testnet?");
  return { address, signTransaction: (xdr: string, opts?: object) => signTransaction(xdr, { ...opts, address }) };
}

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The rest of the form: which company is behind `query` (empty before the first check), the amount, and paying it by LEI, so
 *  the contract looks up the bound address itself. `view` is undefined while the contract is still answering.
 *  `help` follows a "Not registered", `children` follow a payment. */
export function PayBox({
  query,
  view,
  help,
  children,
}: {
  query: string;
  view: View | null | undefined;
  help?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [amount, setAmount] = useState("0.1");
  const [busy, setBusy] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [openVarial, setOpenVarial] = useState(""); // Link into the Varial app while it waits for the user.
  const payable = view?.status === "Verified";
  const ready = payable && !busy && toUnits(amount) > 0n;

  // The button that asked may be gone once the answer is in. Do not drop a keyboard user back at the top of the page.
  const answer = useRef<HTMLDivElement>(null);
  const known = !!query && view !== undefined;
  useEffect(() => {
    if (known && document.activeElement === document.body) answer.current?.focus({ preventScroll: true });
  }, [known, res?.hash]);

  async function demo() {
    if (!view) return;
    setBusy("demo");
    setRes(null);
    try {
      const r = await fetch("/api/demo", { method: "POST", body: JSON.stringify({ action: "pay", lei: view.lei, amount }) });
      setRes(await r.json());
    } catch (e) {
      setRes({ error: String(e) });
    }
    setBusy("");
  }

  async function wallet() {
    if (!view) return;
    setBusy("wallet");
    setRes(null);
    try {
      const { address, signTransaction } = await (onPhone() ? varialApp(setOpenVarial) : varialExtension());
      const c = (await contract.Client.from({
        contractId: CONTRACT_ID,
        networkPassphrase: PASSPHRASE,
        rpcUrl: RPC_URL,
        publicKey: address,
        signTransaction: signTransaction as never,
      })) as unknown as Record<string, (a: object) => Promise<contract.AssembledTransaction<unknown>>>;
      const tx = await c.pay({ from: address, lei: view.lei, amount: toUnits(amount) });
      if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
      const sent = await tx.signAndSend();
      setRes({ hash: sent.sendTransactionResponse?.hash });
    } catch (e) {
      // Only a contract's answer is a refusal; a missing or declined wallet is not.
      setRes(/Error\(Contract, #\d+\)/.test(String(e)) ? { refused: payError(e) } : { error: payError(e) });
    }
    setOpenVarial("");
    setBusy("");
  }

  const failed = res?.refused ? `Refused: ${res.refused}` : res?.error;
  return (
    <>
      <div ref={answer} tabIndex={-1} aria-live="polite" className={query ? `mt-5 rounded-lg px-4 py-3.5 outline-none ${view ? STATUS[view.status][2] : view === null ? "bg-danger/10" : "bg-ink/5"}` : undefined}>
        {view ? (
          <Company v={view} />
        ) : view === null ? (
          <>
            <p className="font-semibold text-danger">Not registered</p>
            <p className="mt-1 text-sm text-ink-2">
              {isLei(query)
                ? "No address is registered for this LEI, so Drawee cannot tell you where to pay this company."
                : `Drawee cannot tell you who owns ${short(query)}. Confirm it with the company another way before you pay.`}
            </p>
            {help}
          </>
        ) : (
          query && <p className="text-sm leading-7 text-ink-3">Reading the contract…</p>
        )}
      </div>

      {res?.hash ? (
        <div className="mt-6" role="status">
          <p className="text-lg font-semibold text-accent">Paid {amount} USDC</p>
          <p className="mt-1 text-sm text-ink-2">
            Sent to the address bound to {view?.legalName}.{" "}
            <a className="font-mono underline underline-offset-2 hover:text-primary" href={txUrl(res.hash)} target="_blank" rel="noreferrer">
              tx {short(res.hash, 8, 8)}
            </a>
          </p>
          {children}
          <button className="btn btn-line mt-4 w-full py-3!" onClick={() => setRes(null)}>
            Pay again
          </button>
        </div>
      ) : payable && (
        <>
          <label htmlFor="amt" className="mt-6 block text-sm font-semibold">
            Amount
          </label>
          <div className="mt-2 flex items-center rounded-lg border border-ink/30 bg-white pr-4 focus-within:border-primary has-disabled:bg-transparent has-disabled:text-ink-3">
            <input
              id="amt"
              inputMode="decimal"
              autoComplete="off"
              value={amount}
              disabled={!!busy}
              onChange={(e) => {
                // One number or nothing: "0.1.9" must not quietly pay 0.1. Seven decimals is what USDC has on Stellar.
                const next = e.target.value.replace(",", ".");
                if (/^\d*\.?\d{0,7}$/.test(next)) setAmount(next);
              }}
              className="min-w-0 flex-1 bg-transparent px-4 py-3 text-base outline-none disabled:cursor-not-allowed"
            />
            <span className="text-sm">USDC</span>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button className="btn btn-ink py-3!" disabled={!ready} onClick={demo}>
              {busy === "demo" ? "Paying…" : "Pay from the demo account"}
            </button>
            <button className="btn btn-line py-3!" disabled={!ready} onClick={wallet}>
              {busy === "wallet" ? "Waiting for Varial…" : "Pay with Varial"}
            </button>
          </div>
          {openVarial && (
            <p className="mt-4 text-sm text-ink-2" role="status">
              <a href={openVarial} className="btn btn-ink mb-2 block w-full py-3! text-center">
                Open Varial
              </a>
              Approve it there on Testnet, then come back to this page.
            </p>
          )}
          <p role="status" className="mt-4 text-sm text-danger empty:hidden">
            {failed}
          </p>
          <p className="mt-4 text-sm text-ink-3">
            Testnet USDC. The demo account pays up to 1 at a time. Varial (formerly Freighter) needs a USDC trustline.
          </p>
        </>
      )}
    </>
  );
}

const STATUS = {
  // Label, its colour, the fill of the answer.
  Verified: ["Verified", "text-accent", "bg-accent/10"],
  Lapsed: ["Not renewed", "text-warn", "bg-warn/10"],
  Frozen: ["Frozen", "text-danger", "bg-danger/10"],
} as const;

/** The company as the registry holds it. */
function Company({ v }: { v: View }) {
  const [label, tone] = STATUS[v.status];
  const rows = [
    ["LEI", v.lei],
    ["Bound address", v.payout],
    ["GLEIF status", v.regStatus],
    [v.status === "Lapsed" ? "Renewal was due" : "Next renewal", day(v.nextRenewal)],
    ["National registration number", v.registeredAs],
    ["Hash of the GLEIF record", short(v.sourceHash, 8, 8)],
  ].filter(([, value]) => value);
  return (
    <>
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 break-words text-lg font-semibold leading-snug">{v.legalName}</p>
        <p className={`shrink-0 text-sm font-semibold ${tone}`}>{label}</p>
      </div>
      {v.status === "Verified" && (
        <p className="mt-1 text-sm text-ink-2">
          Payments go to <span className="font-mono text-[13px] text-ink">{short(v.payout, 6, 6)}</span>, the address registered for this LEI.
        </p>
      )}
      {v.status === "Lapsed" && (
        <p className="mt-1 text-sm text-ink-2">
          Its GLEIF data was not renewed. That is not proof of fraud: confirm with the company another way. Payment through Drawee is paused.
        </p>
      )}
      {v.status === "Frozen" && <p className="mt-1 text-sm text-ink-2">A second address claimed this LEI. Payments are refused until the verifier resolves it.</p>}
      {v.pendingPayout && v.readyAt && (
        <p className="mt-1 text-sm text-warn">
          {v.readyAt > new Date()
            ? `Moving to ${short(v.pendingPayout)} on ${v.readyAt.toUTCString()}. Until then`
            : `The wait for ${short(v.pendingPayout)} is over, so anyone can now finalize the change. Until someone does,`}{" "}
          every payment still goes to {short(v.payout)}.
        </p>
      )}
      <details className="mt-1.5 text-sm">
        <summary className="w-fit text-ink-2 underline underline-offset-2 hover:text-primary">Registry details</summary>
        <dl className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {rows.map(([k, value]) => (
            <div key={k}>
              <dt className="text-ink-3">{k}</dt>
              <dd className="break-words font-mono text-[13px]">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
