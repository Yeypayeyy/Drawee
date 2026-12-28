"use client";
import { useEffect, useRef } from "react";
import Image from "next/image";
import { DEMO } from "@/lib/demo";
import { short } from "@/lib/drawee";
import { steps } from "@/lib/story/steps";

// Chapter 4, "Agents", played inside the pinned Rules section after chapter 3 is done, all by scroll: the screen
// goes black, the night harbour appears with its lights off, the text and the warm screen arrive as the lights come on, the agent's pay(LEI) call types itself, the crane sets its container down as the
// payment lands, and the contract's two refusals follow.
// Its progress is --q, set by Rules on the section.

/** Chapter 3 takes this many screens of scroll; chapter 4 takes the rest of the section. */
export const RULES_SCREENS = 3.2;

/** Progress of chapter 3 (p) and chapter 4 (q), both 0..1, for the pinned section `el`. */
export function progress(el: HTMLElement) {
  const done = scrollY - el.offsetTop;
  const first = RULES_SCREENS * innerHeight;
  // The last screen of scroll belongs to the bench sliding over (--out).
  const rest = el.offsetHeight - 2 * innerHeight - first;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { p: clamp(done / first), q: clamp((done - first) / rest), out: clamp((done - first - rest) / innerHeight) };
}

const { r } = steps(0, "--q");
const LIGHT = r(0.16, 0.42);

const CODE = `registry.pay(
  agent,
  "648800H9FY4X3GLNAR55",   // ${DEMO.vendor.name}
  124_000_000_000,         // 12,400 USDC
  sha256("INV-2026-118")
)`;
/** On phones the notes sit above their line instead of beside it. */
const CODE_NARROW = CODE.replace(/^( *)(\S+) +(\/\/ .*)$/gm, "$1$3\n$1$2");

const RESULTS: [string, string, number][] = [
  [`→ Paid to the bound address ${short(DEMO.vendor.address)}`, "text-[#2f7a4f]", 0.68],
  ["→ Error #5 Frozen: a second claim is open", "text-[#b8321f]", 0.75],
  ["→ Error #6 Lapsed: GLEIF says not renewed", "text-[#a8620a]", 0.82],
];

const appear = (a: number) => ({
  opacity: r(a, a + 0.05),
  transform: `translateY(calc((1 - ${r(a, a + 0.07)}) * 1rem))`,
});

export function AgentsScene() {
  const ref = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLPreElement>(null);
  useEffect(() => {
    const section = ref.current!.closest("section")!;
    const on = () => {
      // The call types itself between 0.44 and 0.6 of chapter 4.
      const text = innerWidth < 1024 ? CODE_NARROW : CODE;
      const n = innerWidth < 1024 ? text.length : Math.round(CODE.length * Math.min(1, Math.max(0, (progress(section).q - 0.44) / 0.16)));
      if (code.current && code.current.dataset.n !== String(n)) {
        code.current.dataset.n = String(n);
        code.current.textContent = text.slice(0, n);
      }
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
    };
  }, []);

  return (
    <div ref={ref} data-agents className="pointer-events-none max-lg:relative max-lg:overflow-hidden max-lg:bg-paper lg:absolute lg:inset-0">
      {/* The harbour appears out of the black, dark, and grows bright as you scroll, along with the text. This box
          has the picture's own shape and covers the screen, so the load can be placed on it in percent. */}
      <div className="absolute aspect-[1184/604] max-lg:right-0 max-lg:top-0 max-lg:w-[200vw] lg:left-1/2 lg:top-1/2 lg:w-[max(100vw,calc(100vh*1184/604))] lg:-translate-x-1/2 lg:-translate-y-1/2">
        <Image src="/story/agents-quay-off-hd.webp" alt="" fill sizes="100vw" quality={90} style={{ opacity: r(0.02, 0.14) }} />
        <Image
          src="/story/agents-quay-hd.webp"
          alt="A paper-cut container harbour at night, a crane lowering a container"
          fill
          sizes="100vw"
          quality={90}
          style={{ opacity: LIGHT }}
        />
        <Image src="/story/agents-quay-white-hd.webp" alt="" fill sizes="100vw" quality={90} className="white-only" style={{ opacity: LIGHT }} />
        {/* The crane's load. It comes down onto the stack as the payment lands, and the two refusals after it move
            nothing. The box starts at the tip of the crane and clips the cable there. */}
        <div className="absolute left-[60.39%] top-[18.38%] h-[50%] w-[13.51%] overflow-hidden">
          {["agents-load", "agents-load-white"].map((name, i) => (
            <Image
              key={name}
              src={`/story/${name}.webp`}
              alt=""
              width={480}
              height={672}
              unoptimized
              className={`${i ? "white-only" : "warm-only"} absolute left-0 w-full max-w-none will-change-transform`}
              style={{
                top: `${(-61 / 302) * 100}%`,
                opacity: r(0.02, 0.14),
                filter: `brightness(calc(0.32 + 0.68 * ${LIGHT}))`,
                transform: `translateY(calc(${(-38 / 224) * 100}% + ${(74 / 224) * 100}% * ${r(0.56, 0.68)}))`,
              }}
            />
          ))}
        </div>
      </div>

      <div className="relative text-[#f2f4ff] max-lg:px-5 max-lg:pb-20 max-lg:pt-[110vw] max-lg:[--q:1] md:max-lg:px-16 lg:absolute lg:left-16 lg:top-1/2 lg:w-[max(32rem,38*var(--fit))] lg:-translate-y-1/2 lg:pt-10">
        <h2 className="font-display text-7xl leading-[1.02] tracking-tight" style={appear(0.18)}>
          Agents pay the company, not a string.
        </h2>
        <p className="mt-5 text-lg text-[#c3c9ef]" style={appear(0.26)}>
          An AI agent that pays for services or invoices should never copy an address out of an email. With Drawee it pays by LEI, and
          the contract finds the bound address itself.
        </p>
        <div
          className="mt-[calc(2*var(--fit))] rounded-2xl bg-[var(--cream)] p-5 font-mono text-xs lg:p-7 lg:text-sm text-[#0b1026] shadow-[0_0_60px_var(--glow)]"
          style={appear(0.34)}
        >
          {/* Full height from the start, so the panel does not grow while the call types. */}
          <div className="grid">
            <pre aria-hidden className="invisible col-start-1 row-start-1 max-lg:hidden">
              {CODE}
            </pre>
            <pre ref={code} className="col-start-1 row-start-1 max-lg:whitespace-pre-wrap" aria-label={CODE} />
          </div>
          <div className="mt-5 space-y-1.5 border-t border-[var(--seam)] pt-5">
            {RESULTS.map(([t, c, a]) => (
              <p key={t} className={c} style={appear(a)}>
                {t}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
