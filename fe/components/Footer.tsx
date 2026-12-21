import Link from "next/link";
import { LightSwitch } from "@/components/LampButton";
import { CONTRACT_ID, DEPLOY_TX, FIRST_BIND_TX, REPO_URL, contractUrl, short, txUrl } from "@/lib/drawee";

const GROUPS: [string, [string, string][]][] = [
  [
    "Drawee",
    [
      ["How it works", "/#how"],
      ["Try to break it", "/#break"],
      ["What it does not do", "/#limits"],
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

const link = "underline-offset-4 hover:text-white hover:underline";

/** Under the desk: the front edge of the desk (the bottom of desk-end.webp) is the top edge of the footer.
 *  `lamp` adds the light switch, for pages the lamp lights. */
export function Footer({ lamp = false }: { lamp?: boolean }) {
  return (
    <footer className="relative bg-[#111727] px-5 pb-8 pt-16 text-[var(--cream)] md:px-16">
      <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-24">
        <div>
          <p className="max-w-lg font-display text-5xl leading-[1.05] tracking-tight">Check the company, not the address.</p>
          <Link href="/app" className="btn btn-light mt-8 inline-block">
            Check an address
          </Link>
        </div>
        <nav aria-label="Footer" className="grid gap-10 sm:grid-cols-3 sm:gap-16">
          {GROUPS.map(([title, links]) => (
            <div key={title}>
              <p className="font-semibold">{title}</p>
              <ul className="mt-4 space-y-3 text-sm text-ink-2">
                {links.map(([text, href]) => (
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
      <div className="mt-16 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-white/12 pt-6 text-sm text-ink-3">
        <p>Demo on Stellar testnet. The addresses belong to the Drawee team, not to the companies named.</p>
        {lamp && <LightSwitch />}
      </div>
    </footer>
  );
}
