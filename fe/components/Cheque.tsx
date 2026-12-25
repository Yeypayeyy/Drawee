import { isLei, short, txUrl } from "@/lib/drawee";

export type ChequeState = "reading" | "verified" | "unknown" | "frozen" | "lapsed" | "pending";

const STAMP: Record<Exclude<ChequeState, "reading" | "verified">, { text: string; sub: string; cls: string }> = {
  unknown: { text: "Not registered", sub: "payment blocked", cls: "text-danger border-danger" },
  frozen: { text: "Frozen", sub: "second claim, payments refused", cls: "text-danger border-danger" },
  lapsed: { text: "Not renewed", sub: "GLEIF record lapsed", cls: "text-warn border-warn" },
  pending: { text: "Change pending", sub: "old address can still cancel", cls: "text-warn border-warn" },
};

/** A closed wave around the middle of the 120 x 120 seal: the scalloped rim, and the engraved rosette inside. */
const wave = (r: number, depth: number, n: number, turn = 0) =>
  `M${Array.from({ length: 360 }, (_, i) => {
    const a = (i * Math.PI) / 180;
    const d = r + depth * Math.sin(n * a + turn);
    return `${(60 + d * Math.cos(a)).toFixed(2)} ${(60 + d * Math.sin(a)).toFixed(2)}`;
  }).join("L")}Z`;
const RIM = wave(56.5, 1.5, 36);
const ROSETTE = [0, 1, 2, 3].map((i) => wave(24, 9, 10, (i * Math.PI) / 2));

/** The verified stamp. It names what was checked (the GLEIF record), not an endorsement by GLEIF. */
const Seal = () => (
  <svg viewBox="0 0 120 120" role="img" aria-label="Verified: GLEIF record, LEI issued" className="gleif-stamp ml-auto size-32 -rotate-12 text-accent">
    <g fill="none" stroke="currentColor">
      <path d={RIM} strokeWidth="2" />
      <circle cx="60" cy="60" r="52" strokeWidth="0.75" />
      <circle cx="60" cy="60" r="36" strokeWidth="1.25" />
      {ROSETTE.map((d, i) => (
        <path key={i} d={d} pathLength={1} strokeWidth="0.6" opacity="0.5" className="seal-line" style={{ "--i": i } as React.CSSProperties} />
      ))}
    </g>
    <path id="seal-top" d="M19 60A41 41 0 0 1 101 60" fill="none" />
    <path id="seal-bottom" d="M12.8 60A47.2 47.2 0 0 0 107.2 60" fill="none" />
    <g fill="currentColor" textAnchor="middle" className="font-sans text-[8.5px] font-semibold tracking-[0.12em]">
      <text>
        <textPath href="#seal-top" startOffset="50%">GLEIF RECORD</textPath>
      </text>
      <text>
        <textPath href="#seal-bottom" startOffset="50%">LEI ISSUED</textPath>
      </text>
    </g>
    {/* The word sits on its own strip of clear paper, across the inner ring. */}
    <rect x="17" y="48.5" width="86" height="23" rx="2" fill="var(--sheet)" stroke="currentColor" strokeWidth="1.5" />
    <text x="60" y="66" textAnchor="middle" fill="currentColor" className="font-display text-[18px] font-bold">
      Verified
    </text>
  </svg>
);

/** The cheque for the address being checked: the same security paper as the landing's, held by its book until it is
 *  paid. Then it tears off, the Paid stamp lands and the transaction prints on it. */
export function Cheque({
  state,
  payee,
  amount,
  setAmount,
  lei,
  paid,
}: {
  state: ChequeState;
  payee: string;
  amount: string;
  /** Left out while the amount cannot be changed. */
  setAmount?: (a: string) => void;
  lei?: string;
  /** Hash of the payment. */
  paid?: string;
}) {
  const stamp = state === "verified" || state === "reading" ? null : STAMP[state];
  const isAddress = /^[GC][A-Z0-9]{55}$/.test(payee);
  return (
    <div className="light resolve-cheque text-ink">
      {/* The book's spine: it stays when the cheque goes. */}
      <div aria-hidden className="relative z-10 h-4 rounded-t-md bg-[#2a3270] shadow-[0_3px_6px_rgb(0_0_0/0.35)]" />
      <div className="leaf drop-shadow-[0_18px_20px_rgb(0_0_0/0.5)]" data-paid={!!paid}>
        <div className="cheque-paper px-6 pb-5 pt-6 sm:pl-11 sm:pr-8">
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-display text-lg leading-tight">Drawee Registry</p>
            <p className="text-right text-[13px] text-ink-3">Stellar testnet</p>
          </div>
          <p className="mt-5 text-[13px] text-ink-3">Pay to the order of</p>
          <p
            className={`min-h-10 break-words border-b border-ink/30 pb-1.5 leading-tight ${
              state === "reading" ? "pt-1 text-lg text-ink-3" : isAddress || isLei(payee) ? "pt-1 font-mono text-lg" : "font-display text-2xl sm:text-3xl"
            }`}
            role="status"
          >
            {state === "reading" ? "Reading the contract…" : isAddress ? short(payee, 10, 10) : payee}
          </p>
          <div className="mt-5 flex min-h-32 flex-wrap items-center justify-between gap-x-4 gap-y-5">
            <div>
              <label htmlFor="amt" className="block text-[13px] text-ink-3">
                Amount in USDC
              </label>
              <input
                id="amt"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                disabled={!setAmount}
                onChange={(e) => {
                  // One number or nothing: "0.1.9" must not quietly pay 0.1. Seven decimals is what USDC has on Stellar.
                  const next = e.target.value.replace(",", ".");
                  if (/^\d*\.?\d{0,7}$/.test(next)) setAmount?.(next);
                }}
                className="mt-1 w-32 border border-ink bg-white px-3 py-1.5 font-display text-2xl outline-none focus:outline-2 focus:outline-primary disabled:cursor-not-allowed disabled:border-ink/30 disabled:bg-transparent disabled:text-ink-3 sm:w-44"
              />
            </div>
            {paid && (
              <p className="stamp -rotate-6 rounded-md border-[3px] border-primary px-4 py-0.5 font-display text-3xl font-bold text-primary max-sm:order-last">
                Paid
              </p>
            )}
            {stamp && (
              <div className={`stamp -rotate-3 rounded-md border-[3px] px-4 py-1.5 text-center ${stamp.cls}`}>
                <p className="font-display text-2xl font-bold leading-tight">{stamp.text}</p>
                <p className="text-xs">{stamp.sub}</p>
              </div>
            )}
            {state === "verified" && <Seal />}
          </div>
          <div className="mt-4 border-t border-dashed border-ink/25 pt-3 text-[13px]" aria-live="polite">
            {paid ? (
              <p key={paid} className="print">
                Paid to the bound address.{" "}
                <a className="font-mono underline underline-offset-2 hover:text-primary" href={txUrl(paid)} target="_blank" rel="noreferrer">
                  tx {short(paid, 8, 8)}
                </a>
              </p>
            ) : (
              <p className="text-ink-2">
                {state === "reading"
                  ? "\u00a0"
                  : state === "unknown"
                    ? "No verifier signature"
                    : "Binding signed by the payout address and the verifier"}
              </p>
            )}
            <p className="mt-1.5 font-mono text-xs text-ink-3">{lei ? `LEI ${lei}` : state === "reading" ? "\u00a0" : "No LEI"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
