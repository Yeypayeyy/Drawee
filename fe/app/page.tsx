import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Reveal } from "@/components/Reveal";
import { Attacks } from "@/components/Attacks";
import { Footer } from "@/components/Footer";
import { HowItWorks } from "@/components/HowItWorks";
import { LampButton } from "@/components/LampButton";
import { Limits } from "@/components/Limits";
import { Rules } from "@/components/Rules";
import { Story } from "@/components/Story";
import { CONTRACT_ID, contractUrl, short } from "@/lib/drawee";

const Section = ({ children }: { children: React.ReactNode }) => (
  <section className="chapter relative flex min-h-screen items-center overflow-hidden pt-16">
    <div className="poster-only poster-frame">
      <div>
        <Image src="/story/hero-hd.webp" alt="" fill priority sizes="100vw" quality={90} />
        <Image src="/story/hero-white-2.webp" alt="" fill sizes="100vw" quality={90} className="white-only" />
        <LampButton style={{ left: "40.7%", top: "46.5%", width: "15.9%", height: "43.5%" }} />
      </div>
    </div>
    {/* The lamp button lies under this full-width box, so only the text itself takes clicks. */}
    <div className="pointer-events-none relative w-full px-16 py-10 *:pointer-events-auto">{children}</div>
  </section>
);

export default function Home() {
  return (
    <>
      <Nav />
      <Story>
        {/* The promise */}
        <Section>
          <div className="relative max-w-[calc(36*var(--fit))]">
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
        <div className="relative px-5 pb-16 pt-[calc(7*var(--fit))] md:px-16">
          <div className="mb-8 max-w-[max(26rem,33*var(--fit))]">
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
      <section id="limits" className="relative min-h-screen overflow-hidden bg-[#111727]">
        <Image src="/story/desk-end-off.webp" alt="" fill sizes="100vw" quality={90} className="object-cover object-bottom" />
        <Reveal className="pointer-events-none absolute inset-0">
          <Image src="/story/desk-end.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on object-cover object-bottom" />
          <Image src="/story/desk-end-white.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on white-only object-cover object-bottom" />
        </Reveal>
        <div className="relative px-5 pb-[calc(8*var(--fit))] pt-[calc(7*var(--fit))] md:px-16">
          <h2 className="font-display text-5xl leading-[1.02] tracking-tight md:text-7xl">What it does not do.</h2>
          <Reveal>
            <Limits />
          </Reveal>
        </div>
      </section>
      <Footer lamp />
    </>
  );
}
