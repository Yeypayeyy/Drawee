"use client";
import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const CHAPTERS = ["The promise", "The attack", "Resolve", "Rules that hold", "For agents", "Try to break it", "Limits"];
const SKIP_TO = 5; // "Try to break it"

/**
 * Pins the landing and moves through the chapters with native scroll (no wheel hijacking).
 * Each chapter holds at a readable point, then the next one slides over it. Scrolling up plays it back.
 * Reduced motion: no pin, the chapters are plain stacked sections (see .story in globals.css).
 */
export function Story({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const go = useRef<(i: number) => void>(() => {});

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const chapters = gsap.utils.toArray<HTMLElement>(".chapter", root.current);
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut", duration: 1 },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: `+=${chapters.length * 120}%`,
            pin: true,
            scrub: 0.6,
            snap: { snapTo: "labelsDirectional", duration: { min: 0.2, max: 0.6 }, delay: 0.15 },
            onUpdate: (st) => {
              const t = st.progress * tl.duration();
              setActive(CHAPTERS.findLastIndex((_, i) => tl.labels[`c${i}`] - 0.5 <= t));
            },
          },
        });
        gsap.set(chapters.slice(1), { yPercent: 100 });
        chapters.forEach((ch, i) => {
          if (i > 0) {
            tl.to(chapters[i - 1], { yPercent: -12, scale: 0.92, filter: "brightness(0.35)" }).to(ch, { yPercent: 0 }, "<");
          }
          tl.addLabel(`c${i}`).to({}, { duration: 0.6 }); // hold
        });
        go.current = (i) => {
          const st = tl.scrollTrigger!;
          window.scrollTo({ top: st.labelToScroll(`c${i}`), behavior: "smooth" });
        };
        // Nav links like /#break land on their chapter instead of a pinned, off-screen element.
        const onClick = (e: MouseEvent) => {
          const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/#"], a[href^="#"]');
          const el = a && root.current?.querySelector(`#${a.href.split("#")[1]}`);
          if (!el) return;
          e.preventDefault();
          go.current(chapters.indexOf(el as HTMLElement));
        };
        document.addEventListener("click", onClick);
        return () => document.removeEventListener("click", onClick);
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="story">
      {children}
      <div className="story-ui pointer-events-none absolute inset-0 z-40">
        <ol className="pointer-events-auto absolute right-8 top-1/2 flex -translate-y-1/2 flex-col gap-3">
          {CHAPTERS.map((c, i) => (
            <li key={c}>
              <button
                aria-label={c}
                title={c}
                onClick={() => go.current(i)}
                className="group block py-1.5"
              >
                <span
                  className={`block h-px transition-all group-hover:w-6 group-hover:bg-ink ${i === active ? "w-6 bg-ink" : "w-3 bg-ink-3"}`}
                />
              </button>
            </li>
          ))}
        </ol>
        {active < SKIP_TO && (
          <button
            onClick={() => go.current(SKIP_TO)}
            className="pointer-events-auto absolute bottom-6 left-10 text-sm text-ink-2 hover:text-ink"
          >
            ↓ Skip the story
          </button>
        )}
      </div>
    </div>
  );
}
