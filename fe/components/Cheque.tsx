import { CONTRACT_ID, short } from "@/lib/drawee";

export type ChequeState = "verified" | "unknown" | "frozen" | "lapsed" | "pending";

const STAMP: Record<Exclude<ChequeState, "verified">, { text: string; sub: string; cls: string }> = {
  unknown: { text: "Not registered", sub: "payment blocked", cls: "text-danger border-danger" },
  frozen: { text: "Frozen", sub: "second claim on this LEI · payments refused", cls: "text-danger border-danger" },
  lapsed: { text: "Not renewed", sub: "GLEIF record lapsed · check another way", cls: "text-warn border-warn" },
  pending: { text: "Change pending", sub: "old address can still cancel", cls: "text-warn border-warn" },
};

/** The cheque that guides the story: one card, its state changes. */
export function Cheque({
  state,
  payee,
  amount = "12,400.00",
  lei,
  className = "",
}: {
  state: ChequeState;
  payee: string;
  amount?: string;
  lei?: string;
  className?: string;
}) {
  const stamp = state === "verified" ? null : STAMP[state];
  const isAddress = /^[GC][A-Z0-9]{55}$/.test(payee);
  return (
    <div className={`cheque rounded-lg border border-line p-5 shadow-2xl shadow-black/60 ${className}`}>
      <div className="flex justify-between border-b border-dashed border-ink-3/50 pb-2 font-mono text-[10px] text-ink-3">
        <span>No. 000231 · 20 Dec 2026 · INV-2026-0438</span>
      </div>
      <p className="mt-3 font-display text-lg leading-tight">Drawee Registry</p>
      <p className="text-[11px] text-ink-3">Stellar testnet · USDC</p>
      <p className="mt-3 text-[11px] text-ink-2">Pay to the order of</p>
      <p className={`border-b border-ink-3/40 pb-1 ${isAddress ? "font-mono text-base" : "font-display text-2xl"}`}>
        {isAddress ? short(payee, 10, 10) : payee}
      </p>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="flex items-end gap-2">
          <span className="border border-ink px-3 py-1.5 font-display text-2xl">{amount}</span>
          <span className="pb-1 text-[11px] text-ink-3">USDC</span>
        </div>
        {stamp ? (
          <div className={`-rotate-3 rounded border-2 px-3 py-1 text-center ${stamp.cls}`}>
            <p className="font-display text-lg font-bold uppercase tracking-widest">{stamp.text}</p>
            <p className="text-[9px]">{stamp.sub}</p>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="gleif-stamp grid size-16 -rotate-12 place-items-center rounded-full border-2 border-accent text-center text-accent">
              <span className="text-[8px] leading-none">VERIFIED</span>
              <span className="-my-2 font-display text-base font-bold">GLEIF</span>
            </div>
          </div>
        )}
      </div>
      <p className="mt-3 border-t border-ink-3/30 pt-2 text-[11px] text-ink-2">
        {state === "verified" ? "2 of 2 signed on Stellar" : state === "unknown" ? "No verifier signature" : ""}
      </p>
      <p className="mt-2 font-mono text-[10px] text-ink-3">
        ⑈{lei ?? "no LEI"}⑈ {short(CONTRACT_ID, 6, 4)} ⑆ 000231
      </p>
    </div>
  );
}
