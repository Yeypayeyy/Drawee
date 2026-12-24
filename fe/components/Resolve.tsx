"use client";
import { useEffect, useState } from "react";
import { StrKey } from "@stellar/stellar-sdk";
import { PayBox } from "@/components/PayBox";
import { Reveal } from "@/components/Reveal";
import { resolve, short, type View } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";

const valid = (a: string) => StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a);
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const EXAMPLES: [string, string, string][] = [
  ["The vendor's address", DEMO.vendor.address, "-rotate-1"],
  ["The one from the email", DEMO.attacker, "rotate-[0.8deg]"],
  ["A company that did not renew", DEMO.lapsed.address, "-rotate-[0.6deg]"],
  ["A company treasury contract", DEMO.treasury.address, "rotate-1"],
];

/** Paste an address, read its binding from the registry contract, and pay the company behind it. */
export function Resolve() {
  const [address, setAddress] = useState<string>(DEMO.vendor.address);
  const [view, setView] = useState<View | null | undefined>(undefined);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const a = address.trim();
  const ok = valid(a);

  useEffect(() => {
    // Never show the last company against a new address while the contract is still answering.
    setView(undefined);
    setError("");
    if (!ok) return;
    let live = true;
    resolve(a)
      .then((v) => live && setView(v))
      .catch((e) => live && setError(String(e.message ?? e)));
    return () => {
      live = false;
    };
  }, [a, ok]);

  const pick = (v: string) => {
    setTouched(true);
    setAddress(v);
  };
  const border =
    view?.status === "Verified"
      ? "border-accent"
      : view?.status === "Lapsed"
        ? "border-warn"
        : view === null || view || (a && !ok)
          ? "border-danger"
          : "border-line";

  return (
    <>
      <Reveal className="max-w-3xl">
        <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
          <label className="block text-sm text-ink-2" htmlFor="addr">
            Paste the address you were given
          </label>
          <input
            id="addr"
            value={address}
            onChange={(e) => pick(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            className={`mt-2 w-full rounded-lg border bg-panel px-4 py-3 font-mono text-base outline-none transition-colors focus:border-primary md:text-sm ${border}`}
            placeholder="G… or C…"
          />
        </div>
        <p className="rise mt-4 text-sm text-ink-2" style={{ "--i": 3 } as React.CSSProperties}>
          Or try one of these:
        </p>
        <div className="light mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
          {EXAMPLES.map(([label, v, tilt], i) => (
            <div key={v} className="rise" style={{ "--i": 4 + i } as React.CSSProperties}>
              <button
                onClick={() => pick(v)}
                aria-pressed={a === v}
                className={`note h-full w-full bg-[var(--sheet)] px-3 pb-4 pt-2.5 text-left text-ink hover:bg-white sm:px-4 ${tilt}`}
              >
                <span className="block text-[13px] font-semibold leading-snug sm:text-sm">{label}</span>
                <span className="mt-1 block font-mono text-xs text-ink-3 max-sm:hidden">{short(v, 6, 6)}</span>
              </button>
            </div>
          ))}
        </div>
      </Reveal>
      {a && !ok && <p className="mt-6 text-danger">That is not a Stellar address (G… or C…, 56 characters).</p>}
      {error && <p className="mt-6 text-danger">Could not reach Stellar testnet: {error}</p>}
      {ok && !error && (
        <div className="mt-9 grid items-start gap-10 lg:grid-cols-[minmax(0,48rem)_minmax(0,1fr)]">
          <PayBox key={a} address={a} view={view} show={touched} />
          {view && <Facts key={`facts-${a}`} v={view} />}
        </div>
      )}
    </>
  );
}

function Facts({ v }: { v: View }) {
  const Row = ([k, val]: [string, string], i: number) => (
    <div key={k} className="rise py-2.5" style={{ "--i": i } as React.CSSProperties}>
      <dt className="text-ink-3">{k}</dt>
      <dd className="mt-0.5 break-words font-mono text-ink">{val}</dd>
    </div>
  );
  return (
    <Reveal className="rounded-xl border border-line bg-panel/95 px-5 pb-4 pt-5 text-sm">
      <h2 className="font-display text-xl">What the registry holds</h2>
      <dl className="mt-3 divide-y divide-line border-y border-line">
        {(
          [
            ["GLEIF status", v.regStatus],
            [v.status === "Lapsed" ? "Renewal was due" : "Next renewal", day(v.nextRenewal)],
            ["Pays to", short(v.payout, 8, 8)],
          ] as [string, string][]
        ).map(Row)}
      </dl>
      <details className="group mt-3">
        <summary className="flex list-none justify-between py-1 text-ink-2 transition-colors hover:text-ink">
          Details
          <span aria-hidden className="text-lg leading-none group-open:rotate-45">
            +
          </span>
        </summary>
        <dl className="mt-1 divide-y divide-line">
          {(
            [
              ["Company number (LEI)", v.lei],
              ["Registered as", v.registeredAs],
              ["Hash of the GLEIF record", short(v.sourceHash, 8, 8)],
            ] as [string, string][]
          ).map(Row)}
        </dl>
      </details>
    </Reveal>
  );
}
