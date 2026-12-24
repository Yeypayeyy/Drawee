"use client";
import { useEffect, useRef, useState } from "react";
import {
  DUNES,
  EMAIL,
  FLAP,
  SCREEN_ASPECT,
  SCREEN_BOX,
  dune,
} from "@/lib/story/config";
import { resolve, short } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";
import { steps } from "@/lib/story/steps";

// "How it works": inside the laptop screen, four steps played by scroll. Story.tsx sets --p (0..1) on the
// chapter; without it (poster version) the page shows the Drawee step, the one that explains the product.
// Everything sits in a box with the laptop glass's aspect ratio (SCREEN_BOX, between header and captions), measured in
// % and cqw of that box: the 3D glass (world.ts) draws step 1 from the same numbers, so the hand-over matches.
const { r, between } = steps(0.69);
const at = ([left, top, width, height]: readonly number[]) => ({
  left: `${left}%`,
  top: `${top}%`,
  width: `${width}%`,
  height: `${height}%`,
});

// Step edges: email 0, wallet .25, Drawee .5, pay .75.
const toWallet = r(0.18, 0.3);
const toDrawee = r(0.44, 0.56);
const toPay = r(0.7, 0.8);

const STEPS: [string, number, number][] = [
  ["Email", 0, 0.24],
  ["Wallet", 0.24, 0.49],
  ["Drawee", 0.49, 0.74],
  ["Pay", 0.74, 1.1],
];
const CAPTIONS = [
  "The vendor's payout wallet has changed. Or so the email says.",
  "The wallet checks the format, not the owner.",
  "Drawee asks who is behind the address.",
  "The USDC goes to the company. Any company with an LEI works.",
];

/** Paper torn on both short ends. */
const TORN =
  "polygon(0 0, 100% 0, 99% 25%, 100% 50%, 99% 75%, 100% 100%, 0 100%, 1% 75%, 0 50%, 1% 25%)";
const shadow = "0 0.4cqw 1.4cqw rgb(58 34 8 / 0.3)";

const Strip = ({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <p
    className={`bg-white px-[1.2cqw] py-[0.7cqw] font-mono text-[1.19cqw] text-[#1e2656] max-lg:break-all ${className}`}
    style={{
      clipPath: TORN,
      filter: "drop-shadow(0 0.2cqw 0.4cqw rgb(58 34 8 / 0.3))",
    }}
  >
    {children}
  </p>
);

function Wallet({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="h-full rounded-[1.2cqw] bg-[#2a3270] p-[2.4cqw] text-[#e9ecff]"
      style={{ boxShadow: shadow }}
    >
      <p className="font-display text-[3.0cqw] leading-none">Send USDC</p>
      <p className="mt-[1.4cqw] text-[1.19cqw] text-[#c3c9ef]">Recipient</p>
      {children}
    </div>
  );
}

const Amount = () => (
  <p className="mt-[1.1cqw] flex items-baseline justify-between gap-x-4 max-lg:flex-wrap rounded-[0.5cqw] bg-[var(--cream)] px-[1.4cqw] py-[1cqw] text-[#1e2656]">
    <span className="font-display text-[2.75cqw] leading-none">
      12,400.00 USDC
    </span>
    <span className="font-mono text-[1.12cqw] text-[#5a6090]">
      INV-2026-0438
    </span>
  </p>
);

// Phones: tying ~40 styles to every scroll frame stutters, so scroll only picks a stop ([from, value of --p]) and CSS
// (.how-step in globals.css) plays the way there. Each stop is a point where its step is fully written out.
const STOPS = [[0, 0.12], [0.24, 0.43], [0.47, 0.625], [0.62, 0.69], [0.76, 1]];

/** Below lg every step is one phone-wide card in the same spot; scroll swaps them (the ruler is .screen-box). */
const CARD = "max-lg:left-0! max-lg:top-0! max-lg:h-auto! max-lg:w-full!";

export function HowItWorks() {
  const [vendor, setVendor] = useState<{ name: string; lei: string } | null>(
    null,
  );
  useEffect(() => {
    resolve(DEMO.vendor.address)
      .then((v) => v && setVendor({ name: v.legalName, lei: v.lei }))
      .catch(() => {});
  }, []);
  // Below lg there is no 3D stage to set --p: the section pins its own screen and scroll steps through it.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const narrow = matchMedia("(max-width: 63.99rem)");
    let mine = 0;
    const on = () => {
      if (narrow.matches) {
        const done = -el.getBoundingClientRect().top / (el.offsetHeight - innerHeight);
        const p = STOPS.findLast(([from]) => done >= from)?.[1] ?? STOPS[0][1];
        if (p !== mine) el.style.setProperty("--p", String((mine = p)));
      } else if (mine) {
        el.style.removeProperty("--p");
        mine = 0;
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
  const name = vendor?.name ?? DEMO.vendor.name;
  const lei = vendor?.lei ?? "…";
  const [el, et, ew, eh] = EMAIL.envelope;

  return (
    <section
      id="how"
      ref={ref}
      data-keep
      className="how-step chapter light relative max-lg:h-[480svh] lg:h-screen lg:overflow-hidden text-[#1e2656]"
      style={
        {
          "--screen-w": `min(100vw - ${2 * SCREEN_BOX.side}px, (100lvh - ${SCREEN_BOX.top + SCREEN_BOX.bottom}px) * ${SCREEN_ASPECT})`,
        } as React.CSSProperties
      }
      aria-label="How it works"
    >
      <div className="pin lg:contents">
      {/* Dunes across the page (poster); in 3D the page around the screen is the room, and the dunes sit in the screen. */}
      <svg
        className="poster-only absolute inset-0 size-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden
      >
        {DUNES.map(([top, fill]) => (
          <path
            key={top}
            style={{ fill }}
            d={`M0 100 ${Array.from({ length: 101 }, (_, x) => `L${x} ${dune(x, top).toFixed(2)}`).join(" ")} L100 100Z`}
          />
        ))}
      </svg>

      <div
        data-screen
        className="screen-box origin-top-left"
        style={{ "--top": `${SCREEN_BOX.top}px`, "--aspect": SCREEN_ASPECT } as React.CSSProperties}
      >
       <div className="contents max-lg:absolute max-lg:top-[4.75rem] max-lg:block max-lg:w-[var(--col)]">
        <svg
          className="three-only absolute inset-0 size-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {DUNES.map(([top, fill]) => (
            <path
              key={top}
              style={{ fill }}
              d={`M0 100 ${Array.from({ length: 101 }, (_, x) => `L${x} ${dune(x, top).toFixed(2)}`).join(" ")} L100 100Z`}
            />
          ))}
        </svg>
        {/* Step 1: the email, in its envelope, with the invoice beside it. It slides away left. */}
        <div
          className="absolute inset-0"
          style={{
            transform: `translateX(calc(${toWallet} * -40cqw))`,
            opacity: `calc(1 - ${toDrawee})`,
          }}
        >
          <div
            className="absolute bg-[#2a3270] max-lg:hidden"
            style={{ ...at(EMAIL.envelope), opacity: `calc(1 - ${toWallet})` }}
          />
          <div
            className={`absolute bg-[var(--sheet)] px-[2.4cqw] py-[2.2cqw] ${CARD}`}
            style={{ ...at(EMAIL.letter), boxShadow: shadow }}
          >
            <p className="font-display text-[2.75cqw] leading-tight">
              {DEMO.vendor.name}
            </p>
            <p className="font-mono text-[1.19cqw] text-[#6a6a8a]">
              &lt;accounts@osprey-shiping.co&gt;
            </p>
            <hr className="my-[1.2cqw] border-[#e8dcc4]" />
            <p className="text-[1.5cqw] font-semibold">
              Updated wallet for INV-2026-0438
            </p>
            <p className="mt-[0.8cqw] text-[1.38cqw] leading-snug text-[var(--body-ink)]">
              Hi, our payout wallet has changed. Please pay INV-2026-0438
              (12,400.00 USDC) to our new address:
            </p>
            <div className="relative mt-[1cqw]">
              <p className="absolute inset-0 rounded-[0.3cqw] border border-dashed border-[var(--soft-ink)] bg-[var(--sand-2)]" />
              <Strip className="relative">
                <span style={{ opacity: `calc(1 - ${r(0.2, 0.26)})` }}>
                  {DEMO.attacker}
                </span>
              </Strip>
            </div>
            <p className="mt-[1cqw] text-[1.31cqw] text-[#5a6090]">
              Thanks, Finance team
            </p>
          </div>
          <div
            className="absolute bg-[#1e2656] max-lg:hidden"
            style={{
              ...at(EMAIL.envelope),
              clipPath: `polygon(0 0, 50% ${FLAP}%, 100% 0, 100% 100%, 0 100%)`,
              opacity: `calc(1 - ${toWallet})`,
            }}
          >
            <div
              className="absolute grid place-items-center bg-[#f2b45a] text-[3.0cqw]"
              style={{
                left: "78%",
                top: "62%",
                width: "9%",
                height: "30%",
                outline: "0.2cqw dashed var(--cream)",
                outlineOffset: "-0.5cqw",
              }}
            >
              ⛵
            </div>
          </div>
          <div
            className="absolute bg-[var(--sheet)] p-[1.8cqw] max-lg:hidden"
            style={{
              ...at(EMAIL.invoice),
              boxShadow: shadow,
              opacity: `calc(1 - ${toWallet})`,
            }}
          >
            <p className="font-display text-[2.38cqw] leading-none">Invoice</p>
            <p className="mt-[0.8cqw] font-mono text-[1.12cqw] text-[#5a6090]">
              INV-2026-0438
            </p>
            <p className="mt-[0.6cqw] text-[1.19cqw] leading-snug">
              Sea freight, Rotterdam to Felixstowe
            </p>
            <p className="mt-[1cqw] font-display text-[2.25cqw] leading-none">
              12,400.00 USDC
            </p>
          </div>
        </div>

        {/* Step 2: copied into the wallet. In step 3 it moves aside for Drawee. */}
        <svg
          className="pointer-events-none absolute inset-0 size-full max-lg:hidden"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
          style={{ opacity: between(0.3, 0.47) }}
        >
          <path
            d="M28.5 36 C 38 36, 42 27, 52.4 27"
            fill="none"
            stroke="#3a4380"
            strokeWidth="2"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          className={`absolute ${CARD}`}
          style={{
            ...at([50, 10, 42, 56]),
            transform: `translateX(calc((1 - ${toWallet}) * 60cqw - ${toDrawee} * 60cqw))`,
            opacity: `min(${r(0.18, 0.22)}, calc(1 - ${toPay}))`,
          }}
        >
          <Wallet>
            <div className="mt-[0.5cqw] rounded-[0.6cqw] bg-[#141a3a] p-[0.5cqw]">
              <Strip>
                <span
                  className="block overflow-hidden whitespace-nowrap"
                  style={{
                    clipPath: `inset(0 calc((1 - ${r(0.3, 0.38)}) * 100%) 0 0)`,
                  }}
                >
                  {DEMO.attacker}
                </span>
              </Strip>
            </div>
            <p
              className="mt-[1cqw] inline-block rounded-[0.3cqw] bg-[#3d7a55] px-[1cqw] py-[0.5cqw] text-[1.25cqw] font-semibold text-white"
              style={{ opacity: r(0.38, 0.42) }}
            >
              ✓ Valid Stellar address
            </p>
            <Amount />
            <p className="mt-[1.1cqw] rounded-[0.5cqw] bg-[#f2b45a] py-[1.1cqw] text-center text-[1.44cqw] font-semibold text-[#1e2656]">
              Send 12,400 USDC
            </p>
          </Wallet>
        </div>

        {/* Step 3: Drawee reads the binding. */}
        <div
          className={`absolute overflow-hidden rounded-[0.6cqw] bg-[var(--sheet)] ${CARD}`}
          style={{
            ...at([34, 7, 58, 76]),
            boxShadow: shadow,
            transform: `translateY(calc((1 - ${toDrawee}) * 130cqh + ${toPay} * 130cqh))`,
            opacity: `calc(1 - ${toPay})`,
          }}
        >
          <p className="flex items-baseline gap-[1.2cqw] bg-[#1e2656] px-[2.4cqw] py-[1.3cqw] text-[#e9ecff]">
            <span className="font-display text-[2.38cqw] leading-none">
              Drawee
            </span>
            <span className="text-[1.25cqw] text-[#c3c9ef]">
              Who is behind this address?
            </span>
          </p>
          <div className="px-[2.4cqw] py-[2cqw]">
            <div className="flex items-start justify-between gap-[2cqw] max-lg:flex-col">
              <div className="min-w-0 max-lg:w-full">
                <p className="text-[1.19cqw] text-[#5a6090]">
                  Pasted from the email
                </p>
                <Strip className="mt-[0.5cqw] truncate">{DEMO.attacker}</Strip>
              </div>
              <p
                className="shrink-0 rounded-[0.3cqw] border-[0.18cqw] max-lg:hidden border-[#b8321f] px-[0.9cqw] py-[0.4cqw] text-[1.31cqw] font-bold tracking-wide text-[#b8321f]"
                style={{
                  opacity: r(0.56, 0.58),
                  transform: `scale(calc(1.6 - 0.6 * ${r(0.56, 0.6)}))`,
                }}
              >
                NOT REGISTERED
              </p>
            </div>
            <div
              className="mt-[1.2cqw] flex items-center gap-[1.2cqw] rounded-[0.4cqw] bg-[#f6dcd4] px-[1.6cqw] py-[1.1cqw]"
              style={{ opacity: r(0.58, 0.62) }}
            >
              <span className="text-[2.25cqw] text-[#b8321f]">⊗</span>
              <div>
                <p className="font-display text-[2.12cqw] leading-tight text-[#9a2a18]">
                  Not registered to any company
                </p>
                <p className="text-[1.25cqw] text-[var(--body-ink)]">
                  No LEI and no verifier signature.
                </p>
              </div>
            </div>
            <hr className="my-[1.6cqw] border-[#e8dcc4] max-lg:my-[1.2cqw]" />
            <div
              className="flex items-center gap-[3cqw] max-lg:flex-col max-lg:items-stretch"
              style={{ opacity: r(0.63, 0.67) }}
            >
              <div className="max-lg:hidden">
                <p className="text-[1.19cqw] text-[#5a6090]">
                  Its bound address
                </p>
                <Strip className="mt-[0.5cqw]">
                  {short(DEMO.vendor.address)}
                </Strip>
              </div>
              <div
                className="flex-1 rounded-[0.4cqw] bg-[#3d7a55] px-[2cqw] py-[1.6cqw] text-white"
                style={{ boxShadow: shadow }}
              >
                <p className="font-display text-[2.38cqw] leading-tight">
                  {name}
                </p>
                <p className="mt-[0.4cqw] font-mono text-[1.12cqw] text-[#d6ecdc]">
                  LEI {lei}
                </p>
                <p className="mt-[0.9cqw] inline-block rounded-[0.3cqw] bg-[#2c5e40] px-[1cqw] py-[0.45cqw] text-[1.25cqw] font-semibold">
                  ✓ Bound via GLEIF
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Step 4: the wallet pays the bound address; the pasted one is torn up. */}
        <div
          className={`absolute ${CARD}`}
          style={{
            ...at([30, 10, 40, 56]),
            opacity: toPay,
            transform: `translateY(calc((1 - ${toPay}) * 6cqh))`,
          }}
        >
          <Wallet>
            <div className="mt-[0.5cqw] flex items-center gap-[1.4cqw] max-lg:flex-wrap rounded-[0.6cqw] bg-[#141a3a] p-[0.5cqw] pr-[1.4cqw]">
              <Strip className="flex-1 max-lg:flex-none">{short(DEMO.vendor.address)}</Strip>
              <span className="text-[1.31cqw] font-semibold">✓ {name}</span>
            </div>
            <p className="mt-[1cqw] inline-block rounded-[0.3cqw] bg-[#3d7a55] px-[1cqw] py-[0.5cqw] text-[1.25cqw] font-semibold text-white">
              Bound to LEI {lei}
            </p>
            <Amount />
            <p className="mt-[1.1cqw] rounded-[0.5cqw] bg-[#3d7a55] py-[1.1cqw] text-center text-[1.44cqw] font-semibold text-white">
              ✓ Sent to the bound address
            </p>
          </Wallet>
        </div>
        <div
          className="absolute max-lg:hidden"
          style={{
            left: "4%",
            top: "58%",
            width: "26%",
            opacity: r(0.8, 0.84),
          }}
        >
          <p className="inline-block rounded-[0.3cqw] bg-[#c4402a] px-[1cqw] py-[0.5cqw] text-[1.25cqw] font-semibold text-white">
            ⊘ Blocked: not registered
          </p>
          <Strip className="mt-[1cqw] w-[85%] text-[#8a8aa0]">
            {DEMO.attacker.slice(0, 19)}
          </Strip>
          <Strip className="ml-[30%] mt-[1.4cqw] w-[70%] text-[#8a8aa0]">
            {DEMO.attacker.slice(-16)}
          </Strip>
        </div>
        <div
          className="absolute bg-[var(--sheet)] p-[1.8cqw] max-lg:hidden"
          style={{
            left: "74%",
            top: "17%",
            width: "18%",
            boxShadow: shadow,
            opacity: r(0.86, 0.9),
            transform: `translateY(calc((1 - ${r(0.86, 0.92)}) * -4cqh))`,
          }}
        >
          <p className="font-display text-[2.5cqw] leading-none text-[#3d7a55]">
            Paid
          </p>
          <p className="mt-[0.8cqw] font-mono text-[1.12cqw] text-[#5a6090]">
            INV-2026-0438
          </p>
          <p className="mt-[0.6cqw] font-display text-[2.0cqw] leading-none">
            12,400.00 USDC
          </p>
          <p className="mt-[0.6cqw] text-[1.19cqw] leading-snug">To {name}</p>
        </div>
       </div>
      </div>

      {/* One line per step, and where we are. */}
      <div
        className="screen-caps absolute inset-x-5 bottom-5 md:inset-x-16 lg:bottom-12"
        style={{ opacity: "var(--a, 1)" }}
      >
        <div className="relative h-14 lg:h-8">
          {CAPTIONS.map((c, i) => (
            <p
              key={c}
              className="absolute inset-0 flex items-end font-display text-[min(5.1vw,1.25rem)] leading-tight lg:block lg:text-2xl"
              style={{ opacity: between(STEPS[i][1] + 0.02, STEPS[i][2]) }}
            >
              {c}
            </p>
          ))}
          <a href="#rules" className="three-only absolute right-0 top-1 font-sans text-sm underline-offset-4 hover:underline">
            Skip the story
          </a>
        </div>
        <ol className="mt-3 grid grid-cols-4 gap-3 text-sm">
          {STEPS.map(([label, a, b]) => (
            <li key={label}>
              <span className="block h-[3px] bg-[var(--cap-track,#d9c39a)]">
                <span
                  className="block h-full origin-left bg-[var(--cap-ink,#1e2656)]"
                  style={{ transform: `scaleX(${r(a - 0.02, a + 0.04)})` }}
                />
              </span>
              <span className="relative mt-2 block">
                <span
                  className="text-[var(--cap-dim,var(--soft-ink))]"
                  style={{ opacity: `calc(1 - ${between(a + 0.02, b)})` }}
                >
                  {label}
                </span>
                <span
                  className="absolute left-0 top-0 font-semibold"
                  style={{ opacity: between(a + 0.02, b) }}
                >
                  {label}
                </span>
                <span
                  className="ml-2 text-[var(--cap-ok,#3d7a55)]"
                  style={{ opacity: r(b, b + 0.02) }}
                  aria-hidden
                >
                  ✓
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      </div>
    </section>
  );
}
