"use client";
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
  "rounded-[1.75rem] bg-white/20 p-3 shadow-[0_30px_70px_-30px_rgb(90_52_12/0.45)] ring-1 ring-white/50 backdrop-blur-md";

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
    <div className="h-full rounded-2xl bg-[#f4f3f0]/95 px-8 py-9 text-ink">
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
      const { p: rules, q } = progress(el);
      p.current = rules;
      el.style.setProperty("--p", String(rules));
      el.style.setProperty("--q", String(q));
      // The section is light: the fixed header turns dark ink while it sits under it (Story.tsx does the same
      // for "How it works" while the story is on screen).
      const box = el.getBoundingClientRect();
      if (box.top < innerHeight / 2 && box.bottom > 0)
        document.documentElement.toggleAttribute(
          "data-light",
          box.top <= 32 && p.current < 0.92,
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

  // The 3D lock loads when the section comes near and only draws while it is on screen.
  useEffect(() => {
    let lock: Lock | null = null;
    let dead = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !lock)
          import("@/lib/story/lock").then(({ startLock }) => {
            if (dead || lock) return;
            lock = startLock(stage.current!, () => p.current);
            lock?.run(true);
          });
        else lock?.run(e.isIntersecting);
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(ref.current!);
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
      className="light relative h-[800vh] bg-[var(--page)] text-ink"
    >
      <div className="sticky top-0 h-screen overflow-hidden">
        {/* Left: the claim. Leaves to the left as the picture opens. */}
        <div
          className="absolute left-16 top-1/2 max-w-[max(31rem,36*var(--fit))] pt-16"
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
          className="absolute inset-0"
          style={{
            clipPath: `inset(calc(12vh * (1 - ${open})) 0 calc(8vh * (1 - ${open})) calc(46vw * (1 - ${open})) round calc(2rem * (1 - ${open})) 0 0 calc(2rem * (1 - ${open})))`,
          }}
        >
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
            className="absolute inset-y-0 left-0 w-[130vw]"
            style={{ transform: `translateX(calc(${pan} * -30vw))` }}
          >
            {/* First moment: an email alone. */}
            <Glass
              title="Payout change request"
              className="absolute left-[47vw] top-[30vh] w-[max(22.5rem,25.5*var(--fit))]"
              style={{ opacity: `calc(1 - ${r(0.18, 0.28)})` }}
            >
              <p className="mt-1 font-display text-2xl leading-tight">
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
              className="absolute left-[67vw] top-[16vh]"
              style={{ opacity: between(0.42, 0.9) }}
            >
              <h3 className="font-display text-6xl leading-tight">
                Even a signed change waits.
              </h3>
              <p className="mt-3 text-xl text-ink-2">
                A stolen key can sign. It still cannot be paid tomorrow.
              </p>
              <div className="mt-10 flex items-stretch gap-6">
                <Glass
                  title="Both addresses signed"
                  className="w-[max(20rem,25*var(--fit))]"
                  style={{
                    opacity: r(0.48, 0.52),
                    transform: `translateY(calc((1 - ${r(0.48, 0.56)}) * 2rem))`,
                  }}
                >
                  <p className="mt-4 text-lg text-ink-2">Takes over in</p>
                  <p className="mt-1 font-display text-6xl leading-none tabular-nums text-[#4f63e6]">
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
                  className="w-[max(20rem,25*var(--fit))]"
                  style={{
                    opacity: r(0.62, 0.66),
                    transform: `translateY(calc((1 - ${r(0.62, 0.7)}) * 2rem))`,
                  }}
                >
                  <p className="mt-4 font-display text-6xl leading-none">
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

        {/* Chapter 3 fades to black, and chapter 4 plays out of the black in the same pinned screen. */}
        <div
          className="pointer-events-none absolute inset-0 bg-paper"
          style={{ opacity: r(0.9, 1) }}
        />
        <AgentsScene />
      </div>
    </section>
  );
}
