"use client";
import { useEffect, useRef, useState } from "react";
import { contract, rpc } from "@stellar/stellar-sdk";
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { Icon } from "@/components/Icon";
import { CONTRACT_ID, PASSPHRASE, RPC_URL, invoiceHash, isLei, payError, short, toUnits, txUrl, type View } from "@/lib/drawee";
import { onPhone, varialApp } from "@/lib/varial-mobile";

type Result = { hash?: string; refused?: string; error?: string };

/** The browser extension, when there is one. */
async function varialExtension() {
  if (!(await isConnected()).isConnected) throw new Error("The Varial extension was not found in this browser. Install it, or pay from the demo account.");
  const { address, error } = await requestAccess();
  if (error || !address) throw new Error(error?.message ?? "Varial did not share an address. Is it on testnet?");
  return { address, signTransaction: (xdr: string, opts?: object) => signTransaction(xdr, { ...opts, address }) };
}

const LINK = "items-center whitespace-nowrap py-1.5 gap-1.5 text-sm underline underline-offset-2 hover:text-primary";
export const TxLink = ({ hash, className = "" }: { hash: string; className?: string }) => (
  <a className={`flex w-fit font-mono ${LINK} ${className}`} href={txUrl(hash)} target="_blank" rel="noreferrer">
    tx {short(hash, 6, 6)}
    <Icon name="external-link" className="size-3.5" />
  </a>
);

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The rest of the form: which company is behind `query` (empty before the first check), the amount, and paying it by LEI, so
 *  the contract looks up the bound address itself. `view` is undefined while the contract is still answering.
 *  `help` follows a "Not registered". `children` follow a payment, and a failed one too: the shared demo account has limits,
 *  and running into them must not hide the attack. */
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
  const [invoice, setInvoice] = useState("");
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
      const r = await fetch("/api/demo", { method: "POST", body: JSON.stringify({ action: "pay", lei: view.lei, amount, invoice }) });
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
      const tx = await c.pay({ from: address, lei: view.lei, amount: toUnits(amount), invoice: invoiceHash(invoice) });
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

  const paid = invoiceHash(invoice);
  const paidFor = paid && Array.from(paid, (b) => b.toString(16).padStart(2, "0")).join("");
  const failed = res?.refused ? `Refused: ${res.refused}` : res?.error;
  const tone = view ? STATUS[view.status][2] : view === null ? "bg-(--danger-bg)" : "bg-(--grey)";
  return (
    <>
      {!query && (
        <div className="mt-5 grid min-h-38 flex-1 place-content-center justify-items-center gap-3 rounded-[1.25rem] bg-(--grey) p-5 text-center text-ink-3">
          <Icon name="building-2" className="size-7" />
          <p>The registered company appears here.</p>
        </div>
      )}
      <div ref={answer} tabIndex={-1} aria-live="polite" className={query ? `mt-5 rounded-[1.25rem] p-4 outline-none! sm:p-5 ${tone}` : undefined}>
        {view ? (
          <Company v={view} />
        ) : view === null ? (
          <>
            <Title icon="shield-alert" tone="text-danger">
              <span className="text-danger">Not registered</span>
            </Title>
            <p className="mt-2 text-ink-2">
              {isLei(query)
                ? "No address is registered for this LEI yet, so Drawee cannot tell you where to pay this company. That is not a sign of fraud: confirm the address with the company another way."
                : `Drawee cannot tell you who owns ${short(query)}. It could be a scam, or a real company that has not registered. Confirm it with the company another way before you pay.`}
            </p>
            {help}
          </>
        ) : (
          query && (
            // The shape of the answer that replaces it.
            <>
              <div className="flex h-7 items-center gap-3" aria-hidden="true">
                <span className="size-6.5 rounded-full bg-line" />
                <span className="h-5 w-3/5 rounded-lg bg-line" />
              </div>
              <p className="mt-2 text-ink-2">Reading the contract…</p>
              <span className="mt-3 block h-4 w-32 rounded-lg bg-line" aria-hidden="true" />
            </>
          )
        )}
      </div>

      {res?.hash ? (
        <>
          <div className="mt-5 flex items-center gap-3.5" role="status">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-white">
              <Icon name="check" className="size-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[1.25rem] font-semibold leading-snug tracking-tight">Paid {amount} USDC</p>
              <TxLink hash={res.hash} />
              {paidFor && (
                <p className="break-words text-sm text-ink-2">
                  Invoice {invoice.trim()} is in the payment event as {short(paidFor, 6, 6)}.
                </p>
              )}
            </div>
          </div>
          {children}
          <button className="btn btn-line mt-5 w-full" onClick={() => setRes(null)}>
            Pay again
          </button>
        </>
      ) : payable && (
        <>
          <label htmlFor="amt" className="mt-5 block font-semibold">
            Amount
          </label>
          <div className="mt-2.5 flex h-18 items-center rounded-2xl border border-(--field) bg-white pr-5 focus-within:border-primary has-disabled:text-ink-3">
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
              className="h-full min-w-0 flex-1 rounded-2xl bg-transparent px-5 text-[2.125rem] font-semibold tracking-tight outline-none disabled:cursor-not-allowed lg:text-[2.75rem]"
            />
            <span className="font-semibold text-ink-2">USDC</span>
          </div>
          <label htmlFor="inv" className="mt-4 block font-semibold">
            Invoice number <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input
            id="inv"
            autoComplete="off"
            maxLength={64}
            placeholder="INV-2026-118"
            value={invoice}
            disabled={!!busy}
            onChange={(e) => setInvoice(e.target.value)}
            aria-describedby="inv-help"
            className="mt-2.5 h-12 w-full rounded-2xl border border-(--field) bg-white px-5 outline-none focus:border-primary disabled:cursor-not-allowed disabled:text-ink-3"
          />
          <p id="inv-help" className="mt-2 text-sm text-ink-3">
            Its hash is published with the payment, so the vendor can match the two.
          </p>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            <button className={`btn px-2! ${failed && children ? "btn-line" : "btn-ink"}`} disabled={!ready} onClick={demo}>
              {busy === "demo" ? "Paying…" : "Pay from the demo account"}
            </button>
            <button className="btn btn-line px-2!" disabled={!ready} onClick={wallet}>
              {busy === "wallet" ? "Waiting for Varial…" : "Pay with Varial"}
            </button>
          </div>
          <p className="mt-3 text-sm text-ink-3">Varial (formerly Freighter) is a Stellar wallet. Without one, use the demo account.</p>
          {openVarial && (
            <p className="mt-4 text-ink-2" role="status">
              <a href={openVarial} className="btn btn-ink mb-2 block w-full">
                Open Varial
              </a>
              Approve it there on Testnet, then come back to this page.
            </p>
          )}
          <p role="status" className="mt-4 break-words text-danger empty:hidden">
            {failed}
          </p>
          {failed && children}
        </>
      )}
    </>
  );
}

const STATUS = {
  // Label, its colour, the fill of the answer, its icon.
  Verified: ["Verified", "text-accent", "bg-(--ok-bg)", "shield-check"],
  Lapsed: ["Not renewed", "text-warn", "bg-(--warn-bg)", "calendar-x"],
  Frozen: ["Frozen", "text-danger", "bg-(--danger-bg)", "shield-alert"],
} as const;

const Title = ({ icon, tone, children }: { icon: "shield-check" | "shield-alert" | "calendar-x"; tone: string; children: React.ReactNode }) => (
  <div className="flex items-center gap-3">
    <Icon name={icon} className={`size-6.5 ${tone}`} />
    <p className="min-w-0 flex-1 break-words text-[1.25rem] font-semibold leading-snug tracking-tight">{children}</p>
  </div>
);

/** The company as the registry holds it. */
function Company({ v }: { v: View }) {
  const [label, tone, , icon] = STATUS[v.status];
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
      <div className="sm:flex sm:items-center sm:justify-between sm:gap-3">
        <Title icon={icon} tone={tone}>
          {v.legalName}
        </Title>
        <p className={`shrink-0 font-semibold max-sm:pl-9.5 ${tone}`}>{label}</p>
      </div>
      {v.status === "Verified" && (
        <p className="mt-2 text-ink-2">
          Payments go to {short(v.payout, 6, 6)}, the address registered for this LEI.
        </p>
      )}
      {v.status === "Lapsed" && (
        <p className="mt-2 text-ink-2">
          Its GLEIF data was not renewed. That is not proof of fraud: confirm with the company another way. Payment through Drawee is paused.
        </p>
      )}
      {v.status === "Frozen" && <p className="mt-2 text-ink-2">A second address claimed this LEI. Payments are refused until the verifier resolves it.</p>}
      {v.pendingPayout && v.readyAt && (
        <p className="mt-2 text-warn">
          {v.readyAt > new Date()
            ? `Moving to ${short(v.pendingPayout)} on ${v.readyAt.toUTCString()}. Until then`
            : `The wait for ${short(v.pendingPayout)} is over, so anyone can now finalize the change. Until someone does,`}{" "}
          every payment still goes to {short(v.payout)}.
        </p>
      )}
      <div className="mt-1.5 flex flex-wrap gap-x-5 text-sm">
        <details className="group open:w-full">
          <summary className="flex w-fit list-none items-center gap-1.5 py-1.5 font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
            Registry details
            <Icon name="chevron-down" className="size-4 group-open:rotate-180" />
          </summary>
          <dl className="my-1.5 grid grid-cols-[minmax(0,1fr)] gap-2.5">
            {rows.map(([k, value]) => (
              <div key={k} className="sm:flex sm:justify-between sm:gap-6">
                <dt className="shrink-0 text-ink-2">{k}</dt>
                <dd className="min-w-0 break-all font-mono sm:text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </details>
        <a className={`inline-flex font-semibold ${LINK}`} href={`https://search.gleif.org/#/record/${v.lei}`} target="_blank" rel="noreferrer">
          Compare on GLEIF
          <Icon name="external-link" className="size-3.5" />
        </a>
      </div>
    </>
  );
}
