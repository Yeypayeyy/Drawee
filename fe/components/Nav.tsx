"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { REPO_URL } from "@/lib/drawee";

/** The logo: a pen nib shaped like a D. */
export const MARK = "M10 10H42C66 10 80 34 96 47.5H60.6A11 11 0 1 0 60.6 52.5H96C80 66 66 90 42 90H10Z";

const LINKS = [
  ["How it works", "/#how"],
  ["Try to break it", "/#break"],
];

/** The bar gets its background once the page's [data-nav-end] element scrolls away. */
export function Nav() {
  const [pastHero, setPastHero] = useState(false);
  const inApp = usePathname() === "/app";
  useEffect(() => {
    const heroEnd = document.querySelector("[data-nav-end]");
    if (!heroEnd) return;
    const io = new IntersectionObserver(([entry]) => setPastHero(!entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(heroEnd);
    return () => io.disconnect();
  }, []);
  return (
    <header className={`site-nav fixed inset-x-0 top-0 z-50 ${pastHero ? "past-hero" : ""}`}>
      <div className="nav-pill" aria-hidden="true" />
      <nav className="relative flex h-16 items-center justify-between px-7 md:px-16">
        <Link href="/" className="flex items-center gap-2 font-display text-xl">
          <svg viewBox="10 10 86 80" className="h-6 w-auto" fill="currentColor" aria-hidden="true">
            <path d={MARK} />
          </svg>
          Drawee
        </Link>
        <div className="hidden gap-8 text-sm text-ink-2 lg:flex">
          {LINKS.map(([label, href]) => (
            <Link key={label} href={href} className="decoration-2 underline-offset-8 hover:text-ink hover:underline">
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-5 text-sm">
          <a href={REPO_URL} className={`text-ink-2 decoration-2 underline-offset-8 hover:text-ink hover:underline ${inApp ? "" : "hidden sm:block"}`}>
            GitHub
          </a>
          {!inApp && (
            <Link href="/app" className="btn btn-light">
              Open the app
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
