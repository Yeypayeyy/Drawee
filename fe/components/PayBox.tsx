"use client";
import { useEffect, useRef, useState } from "react";
import { contract, rpc } from "@stellar/stellar-sdk";
import { isConnected, requestAccess, signTransaction } from "@stellar/freighter-api";
import { Cheque, type ChequeState } from "@/components/Cheque";
import { CONTRACT_ID, PASSPHRASE, RPC_URL, isLei, payError, short, toUnits, type View } from "@/lib/drawee";
import { onPhone, varialApp } from "@/lib/varial-mobile";

type Result = { hash?: string; refused?: string; error?: string };

function chequeState(v: View | null | undefined): ChequeState {
  if (v === undefined) return "reading";
  if (!v) return "unknown";
  if (v.status === "Frozen") return "frozen";
  if (v.status === "Lapsed") return "lapsed";
  return v.pendingPayout ? "pending" : "verified";
}

/** The browser extension, when there is one. */
async function varialExtension() {
  if (!(await isConnected()).isConnected) throw new Error("The Varial extension was not found in this browser. Install it, or pay from the demo account.");
  const { address, error } = await requestAccess();
  if (error || !address) throw new Error(error?.message ?? "Varial did not share an address. Is it on testnet?");
  return { address, signTransaction: (xdr: string, opts?: object) => signTransaction(xdr, { ...opts, address }) };
}

/** The cheque for one address or LEI (`query`), and paying it by LEI: the contract looks up the bound address itself.
 *  `view` is undefined while the contract is still answering. `show` brings the cheque into view once it has. */
export function PayBox({ query, view, show }: { query: string; view: View | null | undefined; show: boolean }) {
  const [amount, setAmount] = useState("0.1");
  const [busy, setBusy] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [openVarial, setOpenVarial] = useState(""); // Link into the Varial app while it waits for the user.
  const payable = view?.status === "Verified";
  const ready = payable && !busy && toUnits(amount) > 0n;

  // On a phone the answer can land below the fold.
  const cheque = useRef<HTMLDivElement>(null);
  const known = view !== undefined;
  useEffect(() => {
    if (show && known) cheque.current?.scrollIntoView({ block: "nearest" });
  }, [show, known]);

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

  return (
    <div>
      <div ref={cheque} className="scroll-mb-6 scroll-mt-20">
        <Cheque
          state={chequeState(view)}
          payee={view?.legalName ?? query}
          lei={view?.lei ?? (isLei(query) ? query : undefined)}
          amount={amount}
          // A new amount is a new cheque: the paid one goes away.
          setAmount={payable && !busy ? (a) => (setAmount(a), setRes(null)) : undefined}
          paid={res?.hash}
        />
      </div>
      {view === null && (
        <p className="mt-6 text-lg text-danger">
          {isLei(query)
            ? "No address is registered for this LEI, so Drawee cannot tell you where to pay this company. Confirm the address with it"
            : `${short(query, 4, 4)} is not in the registry, so Drawee cannot tell you whose it is. Confirm it with the company`}{" "}
          another way before you pay.
        </p>
      )}
      {view?.status === "Lapsed" && (
        <p className="mt-6 max-w-xl text-warn">
          The company&apos;s GLEIF data was not renewed. That is not proof of fraud: confirm with the company another way.
          Payment through Drawee is paused.
        </p>
      )}
      {view?.status === "Frozen" && (
        <p className="mt-6 max-w-xl text-danger">A second address claimed this LEI. Payments are refused until the verifier resolves it.</p>
      )}
      {view?.pendingPayout && view.readyAt && (
        <p className="mt-6 max-w-xl text-warn">
          {view.readyAt > new Date()
            ? `Moving to ${short(view.pendingPayout, 4, 4)} on ${view.readyAt.toUTCString()}. Until then`
            : `The wait for ${short(view.pendingPayout, 4, 4)} is over, so anyone can now finalize the change. Until someone does,`}{" "}
          every payment still goes to {short(view.payout, 4, 4)}.
        </p>
      )}
      {payable && (
        <div className="mt-7">
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-light max-sm:w-full max-sm:py-3" disabled={!ready} onClick={demo}>
              {busy === "demo" ? "Paying…" : "Pay from the demo account"}
            </button>
            <button className="btn btn-dark max-sm:w-full max-sm:py-3" disabled={!ready} onClick={wallet}>
              {busy === "wallet" ? "Waiting for Varial…" : "Pay with Varial"}
            </button>
          </div>
          {openVarial && (
            <p className="mt-4 flex flex-wrap items-center gap-3" role="status">
              <a href={openVarial} className="text-center btn btn-light max-sm:w-full max-sm:py-3">
                Open Varial
              </a>
              <span className="text-sm text-ink-2">Approve it there on Testnet, then come back to this page.</span>
            </p>
          )}
          <p className="mt-3 max-w-xl text-sm text-ink-2">
            Demo account: testnet USDC, up to 1 per payment, no wallet needed. Varial (formerly Freighter) needs a USDC
            trustline on testnet.
          </p>
        </div>
      )}
      <p role="status" className="mt-3 text-danger empty:hidden">
        {res?.refused ? `Refused: ${res.refused}` : res?.error}
      </p>
    </div>
  );
}
