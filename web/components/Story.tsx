"use client";
import { useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { LAND, LENGTH, LOAD_LIMIT_MS, NAMES, SKIP_TO, stepOf, textAlpha } from "@/lib/story/config";
import type { World } from "@/lib/story/world";

type Mode = "poster" | "loading" | "3d";

/**
 * The landing as one scroll story. The server sends the poster version (chapters stacked, one still each).
 * When the browser is idle the Three.js world loads behind it; once ready, the chapters become overlays on a
 * sticky stage and scroll drives the camera. Scroll stays native (Lenis only smooths the wheel).
 * Stays poster: reduced motion, data saver, no WebGL, slow load, low frame rate, or the reader is already past
 * chapter 1. Test switches: ?mode=3d|poster, ?bab=N (chapter, 1-7).
 */
export function Story({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const world = useRef<World | null>(null);
  const [mode, setMode] = useState<Mode>("poster");
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  lenisRef.current = lenis;

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const forced = q.get("mode");
    if (forced === "poster") return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (forced !== "3d" && (matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData)) return;

    let state: "loading" | "live" | "dead" = "loading";
    let frame = 0;
    const fail = (why: string) => {
      if (state === "dead") return;
      if (process.env.NODE_ENV === "development") console.info("[story] poster:", why);
      // Keep the reader on the same chapter when falling back halfway.
      const at = state === "live" ? stage.current?.querySelectorAll<HTMLElement>(".chapter")[currentChapter()] : null;
      state = "dead";
      cancelAnimationFrame(frame);
      world.current?.stop();
      world.current = null;
      setMode("poster");
      if (at) requestAnimationFrame(() => at.scrollIntoView({ behavior: "instant" as ScrollBehavior }));
    };
    const currentChapter = () => {
      const s = (scrollY - (root.current?.offsetTop ?? 0)) / innerHeight;
      return LAND.reduce((best, l, i) => (Math.abs(l - s) < Math.abs(LAND[best] - s) ? i : best), 0);
    };
    const limit = setTimeout(() => state === "loading" && fail("load limit"), forced === "3d" ? 45000 : LOAD_LIMIT_MS);

    const begin = () =>
      import("@/lib/story/world").then(({ startWorld }) => {
        if (state !== "loading" || !stage.current) return;
        setMode("loading");
        world.current = startWorld(stage.current, {
          fail,
          ready() {
            if (state !== "loading") return;
            const first = stage.current?.querySelector<HTMLElement>(".chapter");
            if (forced !== "3d" && first && scrollY > first.offsetHeight / 2) return fail("reader already past chapter 1");
            state = "live";
            clearTimeout(limit);
            setMode("3d");
            const bab = Number(q.get("bab"));
            if (bab >= 1 && bab <= LAND.length)
              setTimeout(() => {
                // After React has given the story its full height. Lenis keeps its own target, so a plain
                // scrollTo would be pulled back.
                lenisRef.current?.resize();
                const top = (root.current?.offsetTop ?? 0) + LAND[bab - 1] * innerHeight;
                if (lenisRef.current) lenisRef.current.scrollTo(top, { immediate: true, force: true });
                else scrollTo({ top, behavior: "instant" });
              }, 100);
            tick();
          },
        });
      }, fail);

    const chapters = () => Array.from(stage.current?.querySelectorAll<HTMLElement>(".chapter") ?? []);
    let shown = -1;
    const tick = () => {
      const s = Math.max(0, (scrollY - root.current!.offsetTop) / innerHeight);
      world.current?.scroll(s);
      chapters().forEach((el, i) => {
        const a = textAlpha(i, s);
        el.style.opacity = String(a);
        el.style.transform = `translate3d(0, ${(1 - a) * (s < LAND[i] ? 24 : -24)}px, 0)`;
        el.style.visibility = a < 0.01 ? "hidden" : "visible";
        el.inert = a < 0.5;
        el.style.setProperty("--p", String(stepOf(i, s)));
      });
      const now = currentChapter();
      if (now !== shown) setActive((shown = now));
      // Chapters 2 and 3 are inside the light laptop screen: the fixed header switches to dark ink there.
      document.documentElement.toggleAttribute("data-light", s > LAND[1] - 0.2 && s < LAND[2] + 1.1);
      frame = requestAnimationFrame(tick);
    };

    const idle = "requestIdleCallback" in window;
    const wait = idle ? requestIdleCallback(begin, { timeout: 1500 }) : window.setTimeout(begin, 300);
    return () => {
      if (idle) cancelIdleCallback(wait as number);
      else clearTimeout(wait);
      clearTimeout(limit);
      state = "dead";
      cancelAnimationFrame(frame);
      world.current?.stop();
    };
  }, []);

  useEffect(() => world.current?.pause(paused), [paused]);

  const go = (i: number) => {
    const top = (root.current?.offsetTop ?? 0) + LAND[i] * innerHeight;
    if (lenis) lenis.scrollTo(top, { duration: 2 });
    else scrollTo({ top, behavior: "smooth" });
  };

  // In 3D the chapters are overlays, so nav links like /#break go to the chapter's landing position.
  useEffect(() => {
    if (mode !== "3d") return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/#"], a[href^="#"]');
      const id = a?.getAttribute("href")?.split("#")[1];
      const i = Array.from(stage.current?.querySelectorAll(".chapter") ?? []).findIndex((c) => c.id === id);
      if (!id || i < 0) return;
      e.preventDefault();
      go(i);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  });

  return (
    <div ref={root} className="story" data-mode={mode} style={mode === "3d" ? { height: `${LENGTH * 100}lvh` } : undefined}>
      <div ref={stage} className="stage">
        {children}
        {mode === "3d" && (
          <>
            <nav aria-label="Story chapters" className="story-ui absolute right-8 top-1/2 z-40 -translate-y-1/2">
              <ol className="flex flex-col items-end gap-1">
                {NAMES.map((c, i) => (
                  <li key={c}>
                    <button
                      onClick={() => go(i)}
                      aria-current={i === active ? "step" : undefined}
                      className="group flex items-center gap-3 py-1.5 text-xs text-ink-2"
                    >
                      <span className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{c}</span>
                      <span className={`block h-px transition-all group-hover:w-8 group-hover:bg-ink ${i === active ? "w-8 bg-ink" : "w-4 bg-ink-3"}`} />
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="story-ui absolute bottom-6 inset-x-16 z-40 flex justify-between text-sm text-ink-2">
              {active < SKIP_TO ? (
                <button onClick={() => go(SKIP_TO)} className="hover:text-ink">
                  ↓ Skip the story
                </button>
              ) : (
                <span />
              )}
              {active < LAND.length - 1 && (
                <button
                  onClick={() => setPaused((p) => !p)}
                  aria-pressed={paused}
                  className="grid size-9 place-items-center rounded-full border border-line hover:border-ink hover:text-ink"
                  aria-label={paused ? "Play the motion" : "Pause the motion"}
                >
                  {paused ? "▶" : "❚❚"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
