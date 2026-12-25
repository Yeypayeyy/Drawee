"use client";
import { openingDone } from "@/lib/opening";
import { Fragment, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { DEMO } from "@/lib/demo";
import { short } from "@/lib/drawee";
import { steps } from "@/lib/story/steps";
import { AgentsScene, progress } from "@/components/Agents";
import { Reveal } from "@/components/Reveal";
import type { Lock } from "@/lib/story/lock";

// "Rules that hold", pinned while scroll plays it (the hellonear.xyz pattern): text left, a 3D two-key lock on the
// right (lib/story/lock.ts) with an email-only change request, refused. Then the picture opens to the full screen,
// the cards pan along, and the next two moments appear inside it: a signed change waits in public, then it is
// cancelled. Last, the picture fades into the next section: the same harbour at night.
const { r, between } = steps(0);
const open = r(0.14, 0.36); // the picture grows from the right panel to the full screen
const pan = r(0.14, 0.5); // and the cards move along with the view

const POINTS: [string, string][] = [
  [
    "⊘",
    "Both addresses sign the change: the current payout and the new one. An email alone moves nothing.",
  ],
  [
    "◷",
    "Then a public wait: 72 hours in production, 5 minutes on this testnet. Payments keep going to the old address.",
  ],
  [
    "✕",
    "Did not ask for this? The owner or the verifier cancels it with one transaction.",
  ],
];

/** Below lg only the lock is pinned (data-pin), and the harbour lights up as it scrolls in. [scroll, p]: one card
 *  shows at a time, so this holds on each card and hurries between them. It stops at 0.85: the last card leaves with
 *  the page instead of fading. */
const PACE = [[0, 0], [0.22, 0.17], [0.34, 0.46], [0.42, 0.53], [0.66, 0.6], [0.76, 0.7], [1, 0.85]];
function pace(t: number) {
  const i = Math.max(1, PACE.findIndex(([x]) => t <= x));
  const [[x0, y0], [x1, y1]] = [PACE[i - 1], PACE[i]];
  return y0 + ((t - x0) / (x1 - x0)) * (y1 - y0);
}
function stackedProgress(el: HTMLElement) {
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const pin = el.querySelector("[data-pin]")!.getBoundingClientRect();
  const harbour = el.querySelector("[data-agents]")!.getBoundingClientRect();
  return {
    p: pace(clamp(-pin.top / (pin.height - innerHeight))),
    q: clamp((innerHeight * 0.9 - harbour.top) / (innerHeight * 0.9)),
    out: 0,
  };
}

/** 72 hours, counting down from when the page opened. */
function Countdown() {
  const [left, setLeft] = useState(72 * 3600 - 108);
  useEffect(() => {
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <>{`${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`}</>
  );
}

/** Each card: a frosted rim over the picture around a near solid card, for reading. */
const FRAME =
  "rounded-[1.75rem] bg-white/20 p-2 lg:p-3 shadow-[0_30px_70px_-30px_rgb(90_52_12/0.45)] ring-1 ring-white/50 backdrop-blur-md";

const Glass = ({
  title,
  children,
  style,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) => (
  <div className={`${FRAME} ${className}`} style={style}>
    <div className="h-full rounded-2xl bg-[#f4f3f0]/95 px-5 py-5 text-ink lg:px-8 lg:py-9">
      <p className="text-base text-ink-2">{title}</p>
      {children}
    </div>
  </div>
);

const Signer = ({
  who,
  address,
  signed,
}: {
  who: string;
  address: string;
  signed: boolean;
}) => (
  <div className="flex items-center justify-between border-t border-[#1e2656]/10 py-2.5">
    <div>
      <p className="text-sm">{who}</p>
      <p className="font-mono text-xs text-ink-3">{short(address)}</p>
    </div>
    <p className={`text-sm font-semibold ${signed ? "" : "text-danger"}`}>
      {signed ? "✓ Signed" : "✕ Not signed"}
    </p>
  </div>
);

export function Rules() {
  const ref = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const p = useRef(0);
  useEffect(() => {
    const el = ref.current!;
    const on = () => {
      // Chapter 3 plays on --p, then chapter 4 (Agents) on --q, in the same pinned screen.
      const stacked = innerWidth < 1024;
      const { p: rules, q, out } = stacked ? stackedProgress(el) : progress(el);
      p.current = rules;
      // Each of these restyles the whole section, so only when it changes.
      for (const [k, v] of [["--p", rules], ["--q", q], ["--out", out]] as const)
        if (el.style.getPropertyValue(k) !== String(v)) el.style.setProperty(k, String(v));
      // The section is light: the fixed header turns dark ink while it sits under it (Story.tsx does the same
      // for "How it works" while the story is on screen).
      const box = el.getBoundingClientRect();
      if (box.top < innerHeight / 2 && box.bottom > 0)
        document.documentElement.toggleAttribute(
          "data-light",
          // Stacked, "How it works" right above is light too, so only the dark harbour below matters.
          stacked
            ? el.querySelector("[data-agents]")!.getBoundingClientRect().top > 32
            : box.top <= 32 && p.current < 0.92,
        );
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
    };
  }, []);

  // The 3D lock only draws while it is on screen. Building it takes a moment, so desktops do that right after the
  // opening, under the still hero; phones when the section comes near.
  useEffect(() => {
    let lock: Lock | null = null;
    let near = false;
    let loading = false;
    let dead = false;
    const load = async () => {
      if (loading || dead) return;
      loading = true;
      const { startLock } = await import("@/lib/story/lock");
      if (dead) return;
      lock = startLock(stage.current!, () => p.current);
      lock?.run(near);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        near = e.isIntersecting;
        if (near) load();
        lock?.run(near);
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(ref.current!);
    if (matchMedia("(min-width: 64rem) and (prefers-reduced-motion: no-preference)").matches) openingDone().then(load);
    return () => {
      dead = true;
      io.disconnect();
      lock?.stop();
    };
  }, []);

  return (
    <section
      id="rules"
      ref={ref}
      className="light relative bg-[var(--sand)] text-ink lg:bg-[var(--page)] lg:h-[850vh]"
    >
      {/* Below lg the claim scrolls by, then the lock pins on its own and its cards swap in place. */}
      <div className="lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden">
        {/* Left: the claim. Leaves to the left as the picture opens. */}
        <div
          className="max-lg:transform-none! max-lg:px-5 max-lg:pb-10 max-lg:pt-20 max-lg:[--p:0] md:max-lg:px-16 lg:absolute lg:left-16 lg:top-1/2 lg:max-w-[max(31rem,36*var(--fit))] lg:max-xl:max-w-[24rem] lg:pt-16"
          style={{
            transform: `translate(calc(${open} * -30vw), -50%)`,
            opacity: `calc(1 - ${r(0.14, 0.26)})`,
          }}
        >
          <Reveal>
            <h2 className="font-display text-7xl leading-[1.02] tracking-tight">
              <span className="sr-only">An address cannot change quietly.</span>
              <span aria-hidden="true">
                {/* The spaces stay between the masks: inside an inline-block they would collapse. */}
                {"An address cannot change quietly.".split(" ").map((word, i) => (
                  <Fragment key={word}>
                    <span className="word-mask">
                      <span className="word" style={{ "--i": i } as React.CSSProperties}>{word}</span>
                    </span>{" "}
                  </Fragment>
                ))}
              </span>
            </h2>
          </Reveal>
          <p className="mt-6 text-lg text-ink-2">
            Someone writes that {DEMO.vendor.name} has a new payout address. On
            Drawee, that is not enough to move a single payment. The same rules
            hold for any company with an LEI: a factory, an agency, a software
            vendor.
          </p>
          <Reveal>
          <ul className="mt-[calc(2.5*var(--fit))] space-y-[calc(1.25*var(--fit))]">
            {POINTS.map(([icon, text], i) => (
              <li key={icon} className="rise flex items-start gap-4" style={{ "--i": i + 2 } as React.CSSProperties}>
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-lg shadow-sm"
                  aria-hidden
                >
                  {icon}
                </span>
                <span className="pt-2">{text}</span>
              </li>
            ))}
          </ul>
          </Reveal>
        </div>

        {/* Right: the 3D lock. Clipped to a panel at first, then the full screen. */}
        <div
          data-pin
          className="max-lg:h-[380svh] max-lg:[clip-path:none]! lg:absolute lg:inset-0"
          style={{
            clipPath: `inset(calc(12vh * (1 - ${open})) 0 calc(8vh * (1 - ${open})) calc(46vw * (1 - ${open})) round calc(2rem * (1 - ${open})) 0 0 calc(2rem * (1 - ${open})))`,
          }}
        >
          <div className="pin lg:contents">
          <div ref={stage} className="absolute inset-0 bg-[var(--sand)]">
            {/* The paper scene sits on a white floor: multiply turns that white into the dune orange, the toys keep their colours. */}
            <Image
              src="/story/paper-harbour.webp"
              alt=""
              fill
              unoptimized
              className="warm-only object-cover mix-blend-multiply brightness-[1.09]"
            />
            <Image
              src="/story/paper-harbour-white.webp"
              alt=""
              fill
              unoptimized
              className="white-only object-cover mix-blend-multiply"
            />
          </div>
          {/* The cards: a layer wider than the screen that pans left as the picture opens. */}
          <div
            className="absolute inset-0 max-lg:mx-auto max-lg:max-w-lg max-lg:transform-none! lg:right-auto lg:left-0 lg:w-[130vw]"
            style={{ transform: `translateX(calc(${pan} * -30vw))` }}
          >
            {/* First moment: an email alone. */}
            <Glass
              title="Payout change request"
              className="absolute max-lg:inset-x-5 max-lg:bottom-6 lg:left-[47vw] lg:top-[30vh] lg:w-[max(22.5rem,25.5*var(--fit))]"
              style={{ opacity: `calc(1 - ${r(0.18, 0.28)})` }}
            >
              <p className="mt-1 font-display text-[min(6vw,1.5rem)] leading-tight lg:text-2xl">
                {DEMO.vendor.name}
              </p>
              <p className="mt-2 font-mono text-sm text-ink-2">
                {short(DEMO.vendor.address)} → {short(DEMO.attacker)}
              </p>
              <div className="mt-3">
                <Signer
                  who="Current address"
                  address={DEMO.vendor.address}
                  signed={false}
                />
                <Signer who="New address" address={DEMO.attacker} signed />
              </div>
              <p className="mt-4">
                <span className="font-semibold text-danger">
                  Refused by the contract.
                </span>{" "}
                <span className="text-sm text-ink-2">Nothing changes.</span>
              </p>
            </Glass>

            {/* Inside the opened picture: the next two moments, side by side under one headline. */}
            <div
              className="absolute max-lg:inset-x-5 max-lg:bottom-6 lg:left-[67vw] lg:top-[16vh]"
              style={{ opacity: between(0.42, 0.9) }}
            >
              <h3 className="font-display text-[min(6.4vw,2rem)] leading-tight lg:text-6xl">
                Even a signed change waits.
              </h3>
              <p className="mt-3 text-xl text-ink-2 max-lg:hidden">
                With both signatures, the new address still gets nothing until the wait is over.
              </p>
              <div className="mt-4 grid items-stretch gap-6 *:max-lg:col-start-1 *:max-lg:row-start-1 lg:mt-10 lg:flex">
                <Glass
                  title="Both addresses signed"
                  className="max-lg:[--swap:1] lg:w-[max(20rem,25*var(--fit))]"
                  style={{
                    // On phones the next card takes this one's place (--swap is 1 there).
                    opacity: `calc(${r(0.48, 0.52)} * (1 - var(--swap, 0) * ${r(0.6, 0.64)}))`,
                    transform: `translateY(calc((1 - ${r(0.48, 0.56)}) * 2rem))`,
                  }}
                >
                  <p className="mt-4 text-lg text-ink-2">Takes over in</p>
                  <p className="mt-1 font-display text-6xl leading-none tabular-nums text-ink">
                    <Countdown />
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-ink-2">
                    Until then, every payment still goes to{" "}
                    <span className="whitespace-nowrap">
                      {short(DEMO.vendor.address)}
                    </span>
                    .
                  </p>
                </Glass>
                <Glass
                  title="Spotted in the wait"
                  className="lg:w-[max(20rem,25*var(--fit))]"
                  style={{
                    opacity: r(0.62, 0.66),
                    transform: `translateY(calc((1 - ${r(0.62, 0.7)}) * 2rem))`,
                  }}
                >
                  <p className="mt-4 font-display text-6xl leading-none text-danger">
                    Cancelled.
                  </p>
                  <p className="mt-4 text-base leading-relaxed text-ink-2">
                    The owner or the verifier cancels it with one transaction.
                    The payout stays{" "}
                    <span className="whitespace-nowrap">
                      {short(DEMO.vendor.address)}
                    </span>
                    .
                  </p>
                </Glass>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* Chapter 3 fades to black, and chapter 4 plays out of the black in the same pinned screen. */}
        <div
          className="pointer-events-none absolute inset-0 bg-paper max-lg:hidden"
          style={{ opacity: r(0.9, 1) }}
        />
        <AgentsScene />
        {/* The harbour dims while the bench slides over it. */}
        <div className="pointer-events-none absolute inset-0 bg-paper max-lg:hidden" style={{ opacity: "calc(var(--out, 0) * 0.7)" }} />
      </div>
    </section>
  );
}
