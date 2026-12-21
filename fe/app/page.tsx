import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Reveal } from "@/components/Reveal";
import { Attacks } from "@/components/Attacks";
import { HowItWorks } from "@/components/HowItWorks";
import { LampButton } from "@/components/LampButton";
import { Rules } from "@/components/Rules";
import { Story } from "@/components/Story";
import { CONTRACT_ID, REPO_URL, contractUrl, short } from "@/lib/drawee";

const Section = ({ children }: { children: React.ReactNode }) => (
  <section className="chapter relative flex min-h-screen items-center overflow-hidden pt-16">
    <div className="poster-only poster-frame">
      <div>
        <Image src="/story/hero-hd.webp" alt="" fill priority sizes="100vw" quality={90} />
        <Image src="/story/hero-white-hd.webp" alt="" fill sizes="100vw" quality={90} className="white-only" />
        <LampButton style={{ left: "40.7%", top: "46.5%", width: "15.9%", height: "43.5%" }} />
      </div>
    </div>
    {/* The lamp button lies under this full-width box, so only the text itself takes clicks. */}
    <div className="pointer-events-none relative w-full px-16 py-10 *:pointer-events-auto">{children}</div>
  </section>
);

const LIMITS = [
  ["Testnet only.", "Stellar testnet and Circle's test USDC. No real money moves."],
  ["One verifier key, for now.", "In production a GLEIF LOU or a vLEI holder signs, so the signer can prove they act for the company."],
  ["Not renewed is not fraud.", "A lapsed LEI often means a fee was not paid. Drawee stops automatic payment and asks you to check another way."],
  ["It checks the address, not the invoice.", "A real company can still send a wrong invoice."],
];

export default function Home() {
  return (
    <>
      <Nav />
      <Story>
        {/* The promise */}
        <Section>
          <div className="relative max-w-xl">
            <h1 className="font-display text-7xl leading-[1.02] tracking-tight">Check the company, not the address.</h1>
            <p className="mt-6 text-lg text-ink-2">
              Drawee binds a Stellar payout address to a registered company, using its LEI from GLEIF. Before you pay a vendor
              in USDC, you see who is behind the address, and nobody can swap it quietly.
            </p>
            <div className="mt-8 flex gap-3">
              <Link href="/app" className="btn btn-light">
                Try it on testnet
              </Link>
              <Link href="#break" className="btn btn-dark">
                Skip to the proof
              </Link>
            </div>
            <a href={contractUrl} target="_blank" rel="noreferrer" className="mt-6 inline-block font-mono text-xs text-ink-3 hover:text-ink">
              Live on Stellar testnet · registry {short(CONTRACT_ID, 6, 4)}
            </a>
          </div>
        </Section>

        <HowItWorks />
      </Story>

      <Rules />

      {/* Try to break it: live, on the bench in daylight. */}
      <section id="break" className="light relative min-h-screen overflow-hidden bg-[var(--sand)] text-ink">
        {/* Below xl the text needs the whole width: bare bench, no tools. */}
        <div className="absolute inset-0 max-xl:hidden">
          <Image src="/story/bench-day-hd.webp" alt="" fill sizes="100vw" quality={90} className="object-cover object-right" />
          <Image src="/story/bench-day-white-hd.webp" alt="" fill sizes="100vw" quality={90} className="white-only object-cover object-right" />
        </div>
        <div className="relative px-5 pb-16 pt-28 md:px-16">
          <div className="mb-8 max-w-[33rem]">
            <h2 className="font-display text-7xl leading-[1.02] tracking-tight">Don&apos;t trust us. Try to break it.</h2>
            <p className="mt-5 text-lg text-ink-2">
              Pick an attack. It runs against the live contract on Stellar testnet from a shared demo key, so you need no
              wallet, and you see exactly what the contract answered.
            </p>
          </div>
          <Reveal>
            <Attacks />
          </Reveal>
        </div>
      </section>

      {/* Limits: back at the desk from the opening, at night. */}
      <section id="limits" className="relative h-screen min-h-[52rem] overflow-hidden bg-paper">
        <Image src="/story/desk-night-off-hd.webp" alt="" fill sizes="100vw" quality={90} className="object-cover object-bottom" />
        <Reveal className="pointer-events-none absolute inset-0">
          <Image src="/story/desk-night-hd.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on object-cover object-bottom" />
          <Image src="/story/desk-night-white-hd.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on white-only object-cover object-bottom" />
        </Reveal>
        <div className="relative max-w-4xl px-16 pt-20">
          <h2 className="font-display text-7xl leading-[1.02] tracking-tight">What it does not do.</h2>
          <Reveal>
          <dl className="mt-5 max-w-2xl divide-y divide-white/10">
            {LIMITS.map(([t, d], i) => (
              <div key={t} className="rise py-2.5" style={{ "--i": i } as React.CSSProperties}>
                <dt className="font-semibold">{t}</dt>
                <dd className="mt-1 text-sm text-ink-2">{d}</dd>
              </div>
            ))}
          </dl>
          </Reveal>
          <p className="mt-4 text-xs text-ink-3">
            Demo bindings on testnet. The addresses belong to the Drawee team, not to the companies named.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/app" className="btn btn-light">
              Open the app
            </Link>
            <a href={`${REPO_URL}#readme`} className="btn btn-dark">
              Read the README
            </a>
          </div>
        </div>
        <Footer />
      </section>
    </>
  );
}

function Footer() {
  // Sits on the dark strip under the desk.
  return (
    <footer className="absolute inset-x-0 bottom-0 flex items-center justify-between px-16 py-6 text-sm text-[var(--cream)]">
      <span className="font-display text-xl">Drawee</span>
      <a href={contractUrl} target="_blank" rel="noreferrer" className="font-mono text-xs text-[var(--sand)] hover:text-white">
        registry {short(CONTRACT_ID, 6, 4)} · Stellar testnet
      </a>
      <span className="flex gap-6">
        <a href={REPO_URL} className="hover:text-white">
          GitHub
        </a>
        <a href="https://www.gleif.org/en/lei-data/gleif-api" className="hover:text-white">
          GLEIF data
        </a>
      </span>
    </footer>
  );
}
