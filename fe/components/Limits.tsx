import { Fragment } from "react";
import { DEMO } from "@/lib/demo";

// "What it does not do": a paid cheque leaning on the wall behind the desk, and one plain limit beside the part of
// the cheque it is about. Below lg it is one cheque, each limit written under its own part.
// Each part and its note share a grid row, so the line between them always meets both.

const label = "text-[13px] text-ink-3";

const ROWS: { part: React.ReactNode; title: string; body: string }[] = [
  {
    part: (
      <>
        <p className={label}>Pay {DEMO.vendor.name} for</p>
        <p className="mt-0.5 font-display text-lg leading-tight lg:text-[calc(1.7*var(--fit))]">Invoice INV-2026-0438</p>
      </>
    ),
    title: "It checks the address, not the invoice.",
    body: "A real company can still send you a wrong invoice.",
  },
  {
    part: (
      <>
        <p className={label}>Amount</p>
        <p className="mt-0.5 font-display text-lg leading-tight lg:text-[calc(1.7*var(--fit))]">12,400.00 test USDC</p>
      </>
    ),
    title: "It runs on testnet only.",
    body: "Circle's test USDC, so no real money moves.",
  },
  {
    part: (
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className={label}>GLEIF record</p>
          <p className="mt-0.5 sm:whitespace-nowrap lg:text-lg">Renewed until 13 Oct 2027</p>
        </div>
        <p className="grid size-12 shrink-0 -rotate-12 text-xs lg:size-14 lg:text-sm place-items-center rounded-full border-2 border-accent font-display font-bold text-accent">
          GLEIF
        </p>
      </div>
    ),
    title: "Not renewed is not fraud.",
    body: "Often a fee was simply not paid. Drawee stops the payment and asks you to check another way.",
  },
  {
    part: (
      <>
        <p className={label}>Signed by</p>
        <p className="mt-0.5 font-display text-lg italic lg:text-[max(1.2rem,1.45*var(--fit))] leading-tight">The vendor, and Drawee</p>
      </>
    ),
    title: "One verifier key, for now.",
    body: "In production a GLEIF issuer or a vLEI holder signs, so the signer can prove they act for the company.",
  },
];

export function Limits() {
  return (
    <div className="mt-[calc(2.75*var(--fit))] grid max-lg:max-w-lg max-lg:pb-3 max-lg:bg-[var(--sheet)] lg:grid-cols-[max(21.5rem,25*var(--fit))_calc(3.5*var(--fit))_calc(25*var(--fit))]">
      {/* The paper itself, behind the four parts. */}
      <div aria-hidden className="hidden drop-shadow-[0_18px_20px_rgb(0_0_0/0.5)] lg:col-start-1 lg:row-start-1 lg:row-end-5 lg:block">
        <div className="cheque-paper size-full" />
      </div>
      {ROWS.map((r, i) => (
        <Fragment key={r.title}>
          <div
            className={`cheque-part light relative flex flex-col justify-center border-dashed border-[#0b1026]/25 px-6 pt-5 lg:px-7 lg:py-6 lg:pl-11 text-[#0b1026] lg:col-start-1 ${i ? "border-t" : ""}`}
            style={{ "--r": i + 1 } as React.CSSProperties}
          >
            {r.part}
          </div>
          <div aria-hidden className="lead hidden self-center border-t border-[var(--cream)]/60 lg:col-start-2 lg:block" style={{ gridRowStart: i + 1, "--i": i } as React.CSSProperties} />
          <div className="cheque-part rise px-6 pb-5 pt-2.5 lg:pr-0 lg:col-start-3 lg:self-center lg:py-3 lg:pl-4" style={{ "--i": i + 2, "--r": i + 1 } as React.CSSProperties}>
            <h3 className="font-display text-[max(1.2rem,1.35*var(--fit))] leading-tight max-lg:text-[1.35rem] max-lg:text-[#0b1026]">{r.title}</h3>
            <p className="mt-1 text-ink-2 max-lg:text-[var(--body-ink)] lg:text-sm">{r.body}</p>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
