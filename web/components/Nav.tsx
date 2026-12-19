import Link from "next/link";
import { REPO_URL } from "@/lib/drawee";

const LINKS = [
  ["How it works", "/#resolve"],
  ["Try to break it", "/#break"],
  ["Proof", "/#break"],
  ["Limits", "/#limits"],
];

export function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 bg-paper/70 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-10">
        <Link href="/" className="font-display text-xl">
          Drawee
        </Link>
        <div className="flex gap-8 text-sm text-ink-2">
          {LINKS.map(([label, href]) => (
            <Link key={label} href={href} className="hover:text-ink">
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-5 text-sm">
          <a href={REPO_URL} className="text-ink-2 hover:text-ink">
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
