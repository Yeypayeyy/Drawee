"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MARK } from "@/components/Nav";

const STRIPS = 24;
const CLOSE_MS = 450; // the strips of data-state="close" in globals.css

/**
 * The opening screen, and the change between pages. The opening is CSS only, so it plays before React is up and
 * always ends by itself. A link to another page closes the strips, loads the page behind them, then opens them.
 * Off with reduced motion.
 */
export function Curtain() {
  const [state, setState] = useState<"intro" | "close" | "open">("intro");
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    clearTimeout(giveUp.current);
    setState((s) => (s === "close" ? "open" : s));
  }, [path]);

  useEffect(() => {
    // Capture phase: next/link leaves a click alone once its default is prevented.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target || a.origin !== location.origin || a.pathname === location.pathname) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      e.preventDefault();
      const to = a.pathname + a.search + a.hash;
      setState("close");
      setTimeout(() => router.push(to), CLOSE_MS);
      // Never leave the reader behind a closed curtain if the page does not come.
      giveUp.current = setTimeout(() => setState("open"), 8000);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return (
    <div className="curtain" data-state={state} aria-hidden="true">
      {Array.from({ length: STRIPS }, (_, i) => (
        <span key={i} className="strip" style={{ "--d": Math.abs(i - (STRIPS - 1) / 2) } as React.CSSProperties} />
      ))}
      <div className="curtain-logo">
        <span className="curtain-mark">
          <svg viewBox="10 10 86 80" fill="currentColor">
            <path d={MARK} />
          </svg>
          <i />
        </span>
        <span className="curtain-word">
          {Array.from("Drawee", (c, i) => (
            <b key={i} style={{ "--i": i } as React.CSSProperties}>
              {c}
            </b>
          ))}
        </span>
      </div>
    </div>
  );
}
