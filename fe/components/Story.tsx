"use client";
import { useEffect, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import { CLOSE, LAND, LENGTH, LOAD_LIMIT_MS, smooth, stepOf, textAlpha } from "@/lib/story/config";
import { openingDone } from "@/lib/opening";
import { LampButton } from "@/components/LampButton";
import type { World } from "@/lib/story/world";

type Mode = "poster" | "loading" | "3d";

/**
 * The top of the landing as a scroll story: the hero, then "How it works" inside the laptop screen. The rest of
 * the page is plain sections after it. The server sends the poster version (chapters stacked, one still each).
 * When the browser is idle the Three.js world loads behind it; once ready, the chapters become overlays on a
 * sticky stage and scroll drives the camera. Scroll stays native (Lenis only smooths the wheel).
 * Stays poster: narrow screen, reduced motion, data saver, no WebGL, slow load, low frame rate, or the reader is already past
 * chapter 1. Test switches: ?mode=3d|poster, ?bab=N (chapter, 1-2).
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
    // Below lg the laptop screen would be too small to read: HowItWorks.tsx pins its own phone-sized version.
    const narrow = matchMedia("(max-width: 63.99rem)");
    if (narrow.matches) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (forced !== "3d" && (matchMedia("(prefers-reduced-motion: reduce)").matches || conn?.saveData)) return;

    let state: "loading" | "live" | "dead" = "loading";
    let frame = 0;
    const fail = (why: string) => {
      if (state === "dead") return;
      console.info("[story] poster:", why);
      // Keep the reader on the same chapter when falling back halfway.
      const at = state === "live" ? stage.current?.querySelectorAll<HTMLElement>(".chapter")[currentChapter()] : null;
      state = "dead";
      cancelAnimationFrame(frame);
      world.current?.stop();
      world.current = null;
      setMode("poster");
      if (at) requestAnimationFrame(() => at.scrollIntoView({ behavior: "instant" as ScrollBehavior }));
    };
    const onNarrow = () => narrow.matches && fail("narrow window");
    narrow.addEventListener("change", onNarrow);
    const currentChapter = () => {
      const s = (scrollY - (root.current?.offsetTop ?? 0)) / innerHeight;
      return LAND.reduce((best, l, i) => (Math.abs(l - s) < Math.abs(LAND[best] - s) ? i : best), 0);
    };
    let limit: ReturnType<typeof setTimeout>;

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
    let was = -1;
    const tick = () => {
      // Leaving the page empties the refs a moment before this effect is cleaned up.
      if (!root.current) return;
      const s = Math.max(0, (scrollY - root.current.offsetTop) / innerHeight);
      frame = requestAnimationFrame(tick);
      if (s === was) return; // Standing still: nothing here depends on time.
      was = s;
      world.current?.scroll(s);
      chapters().forEach((el, i) => {
        // The screen's captions leave as the laptop starts to shut.
        const a = el.dataset.keep !== undefined ? Math.min(textAlpha(i, s), 1 - smooth(s, CLOSE[0] - 0.1, CLOSE[0] + 0.1)) : textAlpha(i, s);
        // A chapter marked data-keep (How it works) is the laptop screen itself: it stays, only its text fades.
        el.style.setProperty("--a", String(a));
        el.inert = a < 0.5;
        if (el.dataset.keep !== undefined) return el.style.setProperty("--p", String(stepOf(i, s)));
        el.style.opacity = String(a);
        el.style.transform = `translate3d(0, ${(1 - a) * (s < LAND[i] ? 24 : -24)}px, 0)`;
        el.style.visibility = a < 0.01 ? "hidden" : "visible";
        el.style.setProperty("--p", String(stepOf(i, s)));
      });
      const now = currentChapter();
      if (now !== shown) setActive((shown = now));
      // The header sits over the dark room around the laptop: light ink.
      if (s < LENGTH - 1) document.documentElement.removeAttribute("data-light");
    };

    // Building the scene holds the page for a moment, so it waits for the opening screen (Opening.tsx) to finish.
    const idle = "requestIdleCallback" in window;
    let wait = 0;
    openingDone().then(() => {
      if (state !== "loading") return;
      limit = setTimeout(() => state === "loading" && fail("load limit"), forced === "3d" ? 45000 : LOAD_LIMIT_MS);
      wait = idle ? requestIdleCallback(begin, { timeout: 1500 }) : window.setTimeout(begin, 300);
    });
    return () => {
      if (idle) cancelIdleCallback(wait);
      else clearTimeout(wait);
      clearTimeout(limit);
      narrow.removeEventListener("change", onNarrow);
      state = "dead";
      cancelAnimationFrame(frame);
      world.current?.stop();
    };
  }, []);

  useEffect(() => world.current?.pause(paused), [paused]);

  // Poster version: the fixed header turns dark ink while a light chapter sits under it.
  useEffect(() => {
    if (mode !== "poster") return;
    const light = stage.current?.querySelector(".chapter.light");
    if (!light) return;
    const io = new IntersectionObserver(([e]) => {
      // Scrolled past it: the next section (Rules) sets the tone from here.
      if (!e.isIntersecting && e.boundingClientRect.top < 0) return;
      document.documentElement.toggleAttribute("data-light", e.isIntersecting);
    }, {
      rootMargin: "0px 0px -95% 0px",
    });
    io.observe(light);
    return () => io.disconnect();
  }, [mode]);

  /** One long, even glide. Locked: the wheel's leftover momentum would otherwise cancel it halfway. */
  const glide = (to: number | HTMLElement) => {
    if (lenis) lenis.scrollTo(to, { duration: 2, easing: (t) => smooth(t, 0, 1), lock: true, force: true });
    else if (typeof to === "number") scrollTo({ top: to });
    else to.scrollIntoView();
  };

  // Links within the page glide too. Next's own hash scroll fights Lenis, so this runs first (capture) and replaces it.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const id = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="/#"], a[href^="#"]')?.getAttribute("href")?.split("#")[1];
      const el = id && document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      history.pushState(null, "", `#${id}`);
      // In 3D the chapters are overlays: go to the chapter's landing position.
      const i = mode === "3d" ? Array.from(stage.current?.querySelectorAll(".chapter") ?? []).indexOf(el) : -1;
      glide(i < 0 ? el : (root.current?.offsetTop ?? 0) + LAND[i] * innerHeight);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  });

  const skip = () => {
    const next = root.current?.nextElementSibling as HTMLElement | null;
    if (next) glide(next);
  };

  return (
    <div ref={root} className="story" data-mode={mode} style={mode === "3d" ? { height: `${LENGTH * 100}lvh` } : undefined}>
      <div ref={stage} className="stage">
        {children}
        {/* Always in the page, so world.ts finds it when it starts; hidden outside 3D. */}
        <div className="three-only">
          <LampButton tracked />
        </div>
        {mode === "3d" && (
          <>
            <div className="story-ui absolute bottom-6 inset-x-16 z-40 flex justify-between text-sm text-ink-2">
              {/* From "How it works" on, the link sits in the caption bar (HowItWorks.tsx), clear of the step labels. */}
              {active === 0 && (
                <button onClick={skip} className="underline-offset-4 hover:text-ink hover:underline">
                  ↓ Skip the story
                </button>
              )}
              {active === 0 && (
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
      <div data-nav-end className="story-hero-end" aria-hidden="true" />
    </div>
  );
}
