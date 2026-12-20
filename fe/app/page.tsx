import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Reveal } from "@/components/Reveal";
import { Attacks } from "@/components/Attacks";
import { HowItWorks } from "@/components/HowItWorks";
import { Rules } from "@/components/Rules";
import { Story } from "@/components/Story";
import { CONTRACT_ID, REPO_URL, contractUrl, short } from "@/lib/drawee";

const Section = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
  <section className="chapter relative flex min-h-screen items-center overflow-hidden pt-16">
    <Image src={bg} alt="" fill priority sizes="100vw" className="poster-only object-cover object-right" />
    <div className="relative w-full px-16 py-10">{children}</div>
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
        <Section bg="/story/hero.webp">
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
      <section id="break" className="light relative min-h-screen overflow-hidden bg-[#f3dfb4] text-ink">
        <Image src="/story/bench-day.webp" alt="" fill sizes="100vw" className="object-cover object-right" />
        <div className="relative px-16 pb-20 pt-32">
          <div className="mb-10 max-w-xl">
            <h2 className="font-display text-7xl leading-[1.02] tracking-tight">Don&apos;t trust us. Try to break it.</h2>
            <p className="mt-5 text-lg text-ink-2">
              Each tile calls the live contract on Stellar testnet from a shared demo key. No wallet needed. You see
              exactly what the contract answered.
            </p>
          </div>
          <Reveal>
            <Attacks />
          </Reveal>
        </div>
      </section>

      {/* Limits: back at the desk from the opening, at night. */}
      <section id="limits" className="relative h-screen min-h-[52rem] overflow-hidden bg-paper">
        <Image src="/story/desk-night-off.webp" alt="" fill sizes="100vw" className="object-cover object-bottom" />
        <Reveal className="lamp-reveal pointer-events-none absolute inset-0">
          <Image src="/story/desk-night.webp" alt="" fill sizes="100vw" className="lamp-on object-cover object-bottom" />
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
    <footer className="absolute inset-x-0 bottom-0 flex items-center justify-between px-16 py-6 text-sm text-[#fff4dc]">
      <span className="font-display text-xl">Drawee</span>
      <a href={contractUrl} target="_blank" rel="noreferrer" className="font-mono text-xs text-[#f3dfb4] hover:text-white">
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
