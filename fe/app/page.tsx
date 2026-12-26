import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Reveal } from "@/components/Reveal";
import { Attacks } from "@/components/Attacks";
import { Faq } from "@/components/Faq";
import { Footer } from "@/components/Footer";
import { HowItWorks } from "@/components/HowItWorks";
import { LampButton } from "@/components/LampButton";
import { Rules } from "@/components/Rules";
import { Story } from "@/components/Story";
import { CONTRACT_ID, contractUrl, short } from "@/lib/drawee";

/** The poster is a still of the 3D desk (lib/story/world.ts) at rest, screen included. */
const Section = ({ children }: { children: React.ReactNode }) => (
  <section className="chapter relative flex min-h-screen items-center overflow-hidden pt-16 max-lg:min-h-svh max-lg:items-start max-lg:bg-[#161c2b]!">
    <div className="poster-only poster-frame">
      <div>
        <Image src="/story/hero-desk.webp" alt="" fill priority sizes="100vw" quality={90} />
        <Image src="/story/hero-desk-white.webp" alt="" fill sizes="100vw" quality={90} className="white-only" />
        <LampButton style={{ left: "46.2%", top: "53.1%", width: "13.8%", height: "36.9%" }} />
      </div>
    </div>
    {/* The lamp button lies under this full-width box, so only the text itself takes clicks. */}
    <div className="pointer-events-none relative w-full px-5 pb-[62vw] pt-8 md:px-16 lg:py-10 *:pointer-events-auto">{children}</div>
  </section>
);

export default function Home() {
  return (
    <>
      <Nav />
      <Story>
        {/* The promise */}
        <Section>
          <div className="relative max-w-xl lg:max-w-[calc(36*var(--fit))] lg:[@media(max-aspect-ratio:3/2)]:max-w-[22rem]">
            <h1 className="font-display text-7xl leading-[1.02] tracking-tight">Check the company, not the address.</h1>
            <p className="mt-6 text-lg text-ink-2">
              Drawee binds a Stellar payout address to a registered company, using its LEI from GLEIF. Before you pay a
              company any amount of USDC, you see who is behind the address, and nobody can swap it quietly.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app" className="btn btn-light">
                Try it on testnet
              </Link>
              <Link href="#break" className="btn btn-dark">
                Skip to the proof
              </Link>
            </div>
            <a href={contractUrl} target="_blank" rel="noreferrer" className="mt-6 inline-block font-mono text-xs text-ink-3 underline-offset-4 hover:text-ink hover:underline max-lg:text-ink-2">
              Live on Stellar testnet · registry {short(CONTRACT_ID, 6, 4)}
            </a>
          </div>
        </Section>

        <HowItWorks />
      </Story>

      <Rules />

      {/* Try to break it: live, on the bench in daylight. A torn sheet that slides over the pinned night harbour. */}
      <section id="break" className="light relative min-h-screen overflow-x-clip text-ink lg:-mt-[100vh]">
        <div aria-hidden className="torn-lip" />
        {/* Below xl the text needs the whole width: bare bench, no tools. */}
        <div className="torn absolute inset-x-0 -top-7 bottom-0 bg-[var(--sand)]">
          <Image src="/story/bench-day-hd.webp" alt="" fill sizes="100vw" quality={90} className="object-cover object-right max-xl:hidden" />
          <Image src="/story/bench-day-white-hd.webp" alt="" fill sizes="100vw" quality={90} className="white-only object-cover object-right max-xl:hidden!" />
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

      <section id="faq" className="light relative bg-[var(--sand)] px-5 pb-28 pt-16 text-ink md:px-16 lg:pb-32 lg:pt-20">
        <div className="grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <h2 className="max-w-md font-display text-5xl leading-[1.05] tracking-tight">New to LEI and GLEIF?</h2>
          <Faq />
        </div>
      </section>

      <Footer lamp />
    </>
  );
}
