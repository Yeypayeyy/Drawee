"use client";
import { useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { CHAPTERS, SEG } from "@/lib/world";

const NAMES = ["The promise", "The attack", "Resolve", "Rules that hold", "For agents", "Try to break it", "Limits"];
const SKIP_TO = 5; // "Try to break it"

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The landing as one scroll story: a sticky stage with the Three.js world behind and the chapters' HTML on top.
 * Scroll is native (Lenis only smooths it). Each chapter holds while it is readable, then the camera moves on.
 * Reduced motion, no WebGL: the chapters are plain stacked posters with their own images.
 */
export function Story({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"poster" | "3d">("poster");
  const [active, setActive] = useState(0);
  const lenis = useLenis();

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let world: Awaited<ReturnType<typeof import("@/lib/world").startWorld>> = null;
    let frame = 0;
    let stopped = false;
    import("@/lib/world").then(({ startWorld }) => {
      if (stopped || !stage.current) return;
      world = startWorld(stage.current, () => setMode("poster"));
      if (!world) return;
      setMode("3d");
      const chapters = Array.from(stage.current.querySelectorAll<HTMLElement>(".chapter"));
      let shown = -1;
      const tick = () => {
        const s = Math.max(0, (scrollY - root.current!.offsetTop) / innerHeight);
        world!.scroll(s);
        chapters.forEach((el, i) => {
          const d = s - i * SEG;
          // Text leaves as the camera starts moving and arrives once it has landed.
          const a = d < 0 ? smooth(d, -0.35, -0.12) : 1 - smooth(d, 0.35, 0.6);
          el.style.opacity = String(a);
          el.style.transform = `translate3d(0, ${-d * 80}px, 0)`;
          el.style.visibility = a < 0.01 ? "hidden" : "visible";
          el.inert = a < 0.5;
        });
        const now = Math.round(s / SEG);
        if (now !== shown) setActive((shown = now));
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      world?.stop();
    };
  }, []);

  const go = (i: number) => {
    const top = (root.current?.offsetTop ?? 0) + i * SEG * innerHeight;
    if (lenis) lenis.scrollTo(top, { duration: 1.6 });
    else scrollTo({ top, behavior: "smooth" });
  };

  // Nav links like /#break land on their chapter, which in 3D mode is an overlay, not a scroll position.
  useEffect(() => {
    if (mode !== "3d") return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/#"], a[href^="#"]');
      const id = a?.getAttribute("href")!.split("#")[1];
      const chapters = Array.from(stage.current?.querySelectorAll(".chapter") ?? []);
      const i = chapters.findIndex((c) => c.id === id);
      if (i < 0) return;
      e.preventDefault();
      go(i);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  return (
    <div
      ref={root}
      className="story"
      data-mode={mode}
      style={mode === "3d" ? { height: `${((CHAPTERS - 1) * SEG + 1) * 100}lvh` } : undefined}
    >
      <div ref={stage} className="stage">
        {children}
        {mode === "3d" && (
          <>
            <ol className="absolute right-8 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-1">
              {NAMES.map((c, i) => (
                <li key={c}>
                  <button aria-label={c} title={c} onClick={() => go(i)} className="group block py-1.5">
                    <span
                      className={`block h-px transition-all group-hover:w-6 group-hover:bg-ink ${i === active ? "w-6 bg-ink" : "w-3 bg-ink-3"}`}
                    />
                  </button>
                </li>
              ))}
            </ol>
            {active < SKIP_TO && (
              <button onClick={() => go(SKIP_TO)} className="absolute bottom-6 left-16 z-40 text-sm text-ink-2 hover:text-ink">
                ↓ Skip the story
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
