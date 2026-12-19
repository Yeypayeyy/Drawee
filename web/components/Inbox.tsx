import { Cheque } from "@/components/Cheque";
import { DEMO } from "@/lib/demo";

// Chapter 2: we are inside the laptop screen, close to the glass. Scroll plays the mistake step by step:
// select the new address, Copy, the wallet slides up, Paste, the cheque comes back made out to a stranger.
// Story.tsx sets --p (0..1) on the chapter from the scroll position; without it (poster version) --p is 1,
// so the poster shows the last step.
const r = (a: number, b: number) => `clamp(0, (var(--p, 1) - ${a}) / ${b - a}, 1)`;
/** Visible only between two points of --p. */
const between = (a: number, b: number) => `min(${r(a - 0.04, a)}, calc(1 - ${r(b - 0.04, b)}))`;

const CAPTIONS: [number, number, React.ReactNode][] = [
  [0, 0.42, "08:14. Your vendor writes: the payout address has changed."],
  [0.42, 0.8, "You copy it into your wallet. The wallet checks the format, and it is valid."],
  [
    0.8,
    1.05,
    <>
      <h2 className="inline font-display text-3xl">An address is just a string.</h2>{" "}
      <span>Nothing on the ledger says whose it is.</span>
    </>,
  ],
];

export function Inbox() {
  return (
    <section className="chapter relative min-h-screen overflow-hidden bg-[#fff4dc] text-[#0b1026]" style={{ background: "#fff4dc" }}>
      {/* The email, seen from very close: bigger than the screen and a little tilted. */}
      <div className="absolute inset-0 origin-top-left -rotate-[3deg] scale-105 px-[10vw] pt-[22vh]">
        <p className="text-xl font-semibold">
          Finance · {DEMO.vendor.name} <span className="font-mono text-lg font-normal text-[#7a6a50]">&lt;accounts@osprey-shiping.co&gt;</span>
        </p>
        <p className="mt-3 font-display text-5xl">Updated wallet for INV-2026-0438</p>
        <p className="mt-6 max-w-[60rem] text-2xl leading-snug text-[#2a1f10]">
          Hi, our payout wallet has changed. Please pay INV-2026-0438 (12,400.00 USDC) to our new address:
        </p>
        <p className="relative mt-4 inline-block px-3 py-2 font-mono text-2xl">
          {/* The text selection grows across the address. */}
          <span className="absolute inset-0 origin-left rounded-sm bg-[#3a4380]" style={{ transform: `scaleX(${r(0.12, 0.3)})` }} />
          <span className="relative" style={{ color: `color-mix(in srgb, #ffe3b0 calc(${r(0.12, 0.3)} * 100%), #8e1f12)` }}>
            {DEMO.attacker}
          </span>
        </p>
        <div className="mt-3 w-56 rounded-xl bg-[#0b1026] p-2 text-xl text-ink shadow-2xl" style={{ opacity: between(0.32, 0.5) }}>
          <p className="rounded-md bg-[#3a4380] px-4 py-2">Copy</p>
          <p className="px-4 py-2">Look Up</p>
        </div>
      </div>

      {/* The wallet comes up from below, and the address is pasted into it. */}
      <div
        className="absolute bottom-[5vh] left-[6vw] w-[42vw] overflow-hidden rounded-2xl bg-[#fff4dc] shadow-[0_30px_80px_-20px_rgb(58_34_8/0.45)] ring-1 ring-[#e8c88e]"
        style={{ transform: `translateY(calc((1 - ${r(0.42, 0.56)}) * 70vh))` }}
      >
        <div className="flex items-center gap-2 bg-[#1e2656] px-4 py-2.5 text-sm text-ink-2">
          <span className="size-3 rounded-full bg-[#e0715a]" />
          <span className="size-3 rounded-full bg-[#f2b45a]" />
          <span className="size-3 rounded-full bg-[#a9bba6]" />
          <span className="ml-2">Send USDC</span>
        </div>
        <div className="space-y-2 p-5">
          <p className="text-sm font-semibold">To</p>
          <p className="overflow-hidden rounded-lg border-2 border-[#3a4380] bg-white px-4 py-3 font-mono text-lg text-[#8e1f12]">
            <span className="block whitespace-nowrap" style={{ clipPath: `inset(0 calc((1 - ${r(0.6, 0.76)}) * 100%) 0 0)` }}>
              {DEMO.attacker.slice(0, 36)}…
            </span>
          </p>
          <p className="text-sm text-[#4e7a5a]" style={{ opacity: r(0.74, 0.8) }}>
            Valid Stellar address
          </p>
          <p className="text-sm font-semibold">Amount</p>
          <p className="rounded-lg border border-[#e8c88e] bg-white px-4 py-3 font-mono text-lg">12,400.00 USDC</p>
        </div>
      </div>

      {/* The guide cheque, now made out to the pasted address. The 3D cheque takes over from this spot. */}
      <div
        className="absolute bottom-[6vh] right-[5vw] w-[24rem] rotate-[-5deg] text-ink"
        style={{ opacity: r(0.8, 0.88), transform: `translateX(calc((1 - ${r(0.8, 0.9)}) * 40vw)) rotate(-5deg)` }}
      >
        <Cheque state="unknown" payee={DEMO.attacker} />
      </div>

      {/* Subtitles, one per step. */}
      <div className="absolute inset-x-0 top-[9vh] flex justify-center">
        {CAPTIONS.map(([a, b, text], i) => (
          <div
            key={i}
            className="absolute max-w-4xl rounded-lg bg-[#0b1026]/90 px-6 py-3 text-center text-xl text-ink"
            style={{ opacity: between(a, b) }}
          >
            {text}
          </div>
        ))}
      </div>
      <p className="absolute bottom-1 left-[6vw] text-[11px] text-[#7a6a50]" style={{ opacity: r(0.85, 0.95) }}>
        $3.05B lost to business email compromise in 2025, across 24,768 complaints. Source:{" "}
        <a className="underline" href="https://www.ic3.gov/AnnualReport/Reports" target="_blank" rel="noreferrer">
          FBI IC3
        </a>
      </p>
    </section>
  );
}
