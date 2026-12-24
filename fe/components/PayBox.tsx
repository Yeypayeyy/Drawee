"use client";
import { useState } from "react";
import { contract, rpc } from "@stellar/stellar-sdk";
import { requestAccess, signTransaction } from "@stellar/freighter-api";
import { CONTRACT_ID, PASSPHRASE, RPC_URL, payError, toUnits, txUrl, type View } from "@/lib/drawee";

type Result = { hash?: string; refused?: string; error?: string };

/** Pays by LEI: the contract looks up the bound address itself. */
export function PayBox({ view }: { view: View }) {
  const [amount, setAmount] = useState("0.1");
  const [busy, setBusy] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const payable = view.status === "Verified";

  async function demo() {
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
    setBusy("wallet");
    setRes(null);
    try {
      const { address, error } = await requestAccess();
      if (error || !address) throw new Error(error?.message ?? "Varial did not share an address. Is it installed and on testnet?");
      const c = (await contract.Client.from({
        contractId: CONTRACT_ID,
        networkPassphrase: PASSPHRASE,
        rpcUrl: RPC_URL,
        publicKey: address,
        signTransaction: (xdr, opts) => signTransaction(xdr, { ...opts, address }) as never,
      })) as unknown as Record<string, (a: object) => Promise<contract.AssembledTransaction<unknown>>>;
      const tx = await c.pay({ from: address, lei: view.lei, amount: toUnits(amount) });
      if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
      const sent = await tx.signAndSend();
      setRes({ hash: sent.sendTransactionResponse?.hash });
    } catch (e) {
      setRes({ refused: payError(e) });
    }
    setBusy("");
  }

  return (
    <div className="mt-8 rounded-xl border border-line bg-panel p-5">
      <label htmlFor="amt" className="block text-sm text-ink-2">
        Amount in USDC
      </label>
      <input
        id="amt"
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
        className="mt-2 w-40 rounded-lg border border-line bg-paper px-3 py-2 font-mono outline-none focus:border-primary"
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn btn-light" disabled={!payable || !!busy} onClick={demo}>
          {busy === "demo" ? "Paying…" : "Pay from the demo account"}
        </button>
        <button className="btn btn-dark" disabled={!payable || !!busy} onClick={wallet}>
          {busy === "wallet" ? "Waiting for Varial…" : "Pay with Varial"}
        </button>
      </div>
      <p className="mt-3 text-xs text-ink-3">
        {payable
          ? "Demo account: testnet USDC, up to 1 per payment, no wallet needed. Varial (formerly Freighter) needs a USDC trustline on testnet."
          : "Payment is locked: this LEI is not verified right now."}
      </p>
      {res?.hash && (
        <p className="mt-3 text-sm text-accent">
          Paid to the bound address.{" "}
          <a className="underline" href={txUrl(res.hash)} target="_blank" rel="noreferrer">
            See the transaction
          </a>
        </p>
      )}
      {(res?.refused || res?.error) && <p className="mt-3 text-sm text-danger">{res.refused ? `Refused: ${res.refused}` : res.error}</p>}
    </div>
  );
}
