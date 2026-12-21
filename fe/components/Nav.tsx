"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { REPO_URL } from "@/lib/drawee";

const LINKS = [
  ["How it works", "/#how"],
  ["Try to break it", "/#break"],
  ["Proof", "/#break"],
  ["Limits", "/#limits"],
];

/** The bar gets its background once the page's [data-nav-end] element scrolls away. */
export function Nav() {
  const [pastHero, setPastHero] = useState(false);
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
        <Link href="/" className="font-display text-xl">
          Drawee
        </Link>
        <div className="hidden gap-8 text-sm text-ink-2 md:flex">
          {LINKS.map(([label, href]) => (
            <Link key={label} href={href} className="hover:text-ink">
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-5 text-sm">
          <a href={REPO_URL} className="hidden text-ink-2 hover:text-ink sm:block">
            GitHub
          </a>
          <Link href="/app" className="btn btn-light">
            Open the app
          </Link>
        </div>
      </nav>
    </header>
  );
}
