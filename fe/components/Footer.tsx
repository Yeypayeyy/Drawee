"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LightSwitch } from "@/components/LampButton";
import { Reveal } from "@/components/Reveal";
import { CONTRACT_ID, DEPLOY_TX, FIRST_BIND_TX, REPO_URL, contractUrl, short, txUrl } from "@/lib/drawee";
import { MARK } from "@/lib/mark";

const GROUPS: [string, [string, string][]][] = [
  [
    "Drawee",
    [
      ["How it works", "/#how"],
      ["Try to break it", "/#break"],
      ["Check an address", "/app"],
    ],
  ],
  [
    "Check it on Stellar",
    [
      [`Registry contract ${short(CONTRACT_ID, 4, 4)}`, contractUrl],
      ["Contract deployed", txUrl(DEPLOY_TX)],
      ["First company bound", txUrl(FIRST_BIND_TX)],
    ],
  ],
  [
    "Read more",
    [
      ["Source code", REPO_URL],
      ["README", `${REPO_URL}#readme`],
      ["GLEIF, the LEI register", "https://search.gleif.org"],
    ],
  ],
];

const link = "inline-block py-1 underline-offset-4 hover:underline";

/** A dark sheet over the end of the page, signed with the name at full width; our nib is its D.
 *  `lamp` adds the light switch, for pages the lamp lights. */
export function Footer({ lamp = false }: { lamp?: boolean }) {
  const path = usePathname();
  return (
    <footer className="relative z-10 -mt-10 overflow-hidden rounded-t-[2.5rem] bg-[#0b0f24] px-5 pb-7 pt-14 text-white md:px-16 lg:pt-20">
      <div className="flex flex-wrap items-start justify-between gap-x-16 gap-y-12">
        <div>
          <p className="max-w-sm text-balance font-display text-3xl leading-tight">Know who you are paying before you pay.</p>
          <Link href={path === "/app" ? "/#how" : "/app"} className="btn btn-light mt-7 inline-block px-6! py-3! text-base!">
            {path === "/app" ? "See how it works" : "Check an address"}
          </Link>
        </div>
        <nav aria-label="Footer" className="grid gap-10 max-sm:w-full max-sm:grid-cols-2 sm:grid-cols-3 sm:gap-14">
          {GROUPS.map(([title, links]) => (
            <div key={title}>
              <p className="text-sm text-white/70">{title}</p>
              <ul className="mt-3 space-y-1.5">
                {links
                  .filter(([, href]) => href !== path)
                  .map(([text, href]) => (
                    <li key={text}>
                      {href.startsWith("/") ? (
                        <Link href={href} className={link}>
                          {text}
                        </Link>
                      ) : (
                        <a href={href} target="_blank" rel="noreferrer" className={link}>
                          {text}
                        </a>
                      )}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <Reveal>
        <div aria-hidden="true" className="wordmark mt-14 lg:mt-20">
          <span className="word-mask">
            <svg className="word" viewBox="10 10 86 80" fill="currentColor">
              <path d={MARK} />
            </svg>
          </span>
          {Array.from("rawee", (c, i) => (
            <span key={i} className="word-mask">
              <span className="word" style={{ "--i": 2 * i + 2 } as React.CSSProperties}>
                {c}
              </span>
            </span>
          ))}
        </div>
      </Reveal>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-white/12 pt-5 text-sm text-white/70">
        <p>Demo on Stellar testnet. The addresses belong to the Drawee team, not to the companies named.</p>
        {lamp && <LightSwitch />}
      </div>
    </footer>
  );
}
