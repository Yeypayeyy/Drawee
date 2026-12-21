"use client";
import { useEffect, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import { Cheque, type ChequeState } from "@/components/Cheque";
import { PayBox } from "@/components/PayBox";
import { resolve, short, type View } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";
import { Reveal } from "@/components/Reveal";

const valid = (a: string) => StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a);
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function chequeState(v: View | null): ChequeState {
  if (!v) return "unknown";
  if (v.status === "Frozen") return "frozen";
  if (v.status === "Lapsed") return "lapsed";
  return v.pendingPayout ? "pending" : "verified";
}

/**
 * Paste an address, read its binding from the registry contract. `pay` adds the payment box under it,
 * `card` the cheque beside it, `start` is the address it opens with.
 */
export function Resolve({ pay = false, card = true, start = DEMO.vendor.address }: { pay?: boolean; card?: boolean; start?: string }) {
  const [address, setAddress] = useState<string>(start);
  const [view, setView] = useState<View | null | undefined>(undefined);
  const [error, setError] = useState("");
  const a = address.trim();
  const ok = valid(a);

  useEffect(() => {
    if (!ok) return setView(undefined);
    let live = true;
    // Never show the last company against a new address while the contract is still answering.
    setView(undefined);
    setError("");
    resolve(a)
      .then((v) => {
        if (!live) return;
        setView(v);
      })
      .catch((e) => live && setError(String(e.message ?? e)));
    return () => {
      live = false;
    };
  }, [a, ok]);

  return (
    <div className={card ? "grid gap-8 lg:grid-cols-[1fr_420px]" : ""}>
      <div>
        <label className="block text-sm text-ink-2" htmlFor="addr">
          Paste the address you were given
        </label>
        <input
          id="addr"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          spellCheck={false}
          className={`mt-2 w-full rounded-lg border bg-panel px-4 py-3 font-mono text-sm outline-none focus:border-primary ${
            a && !ok ? "border-danger" : view ? "border-accent" : "border-line"
          }`}
          placeholder="G… or C…"
        />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
          Try:
          {[
            ["vendor's address", DEMO.vendor.address],
            ["address from the email", DEMO.attacker],
            ["company that did not renew", DEMO.lapsed.address],
          ].map(([label, v]) => (
            <button key={v} onClick={() => setAddress(v)} className="underline underline-offset-2 hover:text-ink">
              {label}
            </button>
          ))}
        </div>
        {a && !ok && <p className="mt-3 text-sm text-danger">That is not a Stellar address (G… or C…, 56 characters).</p>}
        {error && <p className="mt-3 text-sm text-danger">Could not reach Stellar testnet: {error}</p>}
        {view === null && (
          <p className="mt-6 text-danger">
            {short(a, 4, 4)} is in nobody&apos;s record. No company is bound to it, so do not pay it.
          </p>
        )}
        {view && (
          <Reveal key={a}>
            <Facts v={view} />
          </Reveal>
        )}
        {pay && view && <PayBox view={view} />}
      </div>
      {card && view !== undefined && (
        <Cheque key={a} state={chequeState(view)} payee={view?.legalName ?? a} lei={view?.lei} className="resolve-cheque" />
      )}
    </div>
  );
}

function Facts({ v }: { v: View }) {
  const rows: [string, string][] = [
    ["LEI", v.lei],
    ["Registered as", v.registeredAs],
    ["GLEIF status", `${v.regStatus} · renews ${day(v.nextRenewal)}`],
    ["Payout", short(v.payout, 6, 6)],
    ["Source hash", short(v.sourceHash, 8, 8)],
  ];
  return (
    <div className="mt-6">
      <p className="font-display text-2xl">{v.legalName}</p>
      {v.status === "Lapsed" && (
        <p className="mt-2 text-sm text-warn">
          The company&apos;s GLEIF data was not renewed. That is not proof of fraud: confirm with the company another way.
          Payment through Drawee is paused.
        </p>
      )}
      {v.status === "Frozen" && (
        <p className="mt-2 text-sm text-danger">A second address claimed this LEI. Payments are refused until the verifier resolves it.</p>
      )}
      {v.pendingPayout && v.readyAt && (
        <p className="mt-2 text-sm text-warn">
          Moving to {short(v.pendingPayout, 4, 4)} on {v.readyAt.toUTCString()}. Until then every payment still goes to{" "}
          {short(v.payout, 4, 4)}.
        </p>
      )}
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, val], i) => (
          <div key={k} className="rise flex justify-between gap-4 py-2" style={{ "--i": i } as React.CSSProperties}>
            <dt className="text-ink-3">{k}</dt>
            <dd className="font-mono text-ink-2">{val}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
