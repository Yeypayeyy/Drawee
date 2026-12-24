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
import { DEMO } from "@/lib/demo";
import { EMAIL, FLAP } from "@/lib/story/config";
import { CONTRACT_ID, contractUrl, short } from "@/lib/drawee";

/** The still's laptop screen, showing the email that "How it works" opens with (the 3D glass draws the real one). */
const box = ([left, top, width, height]: readonly number[]) => ({ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` });
const MailOnScreen = () => (
  <div
    aria-hidden
    className="absolute overflow-hidden bg-[var(--cream)] text-[#1e2656]"
    style={{ left: "63.6%", top: "51.1%", width: "19.9%", height: "19.5%", containerType: "size" }}
  >
    <div className="absolute inset-x-0 bottom-0 h-1/4 bg-[var(--sand)]" />
    <div className="absolute bg-[#2a3270]" style={box(EMAIL.envelope)} />
    <div className="absolute bg-[var(--sheet)] p-[3cqw] shadow-md" style={box(EMAIL.letter)}>
      <p className="whitespace-nowrap font-display text-[4cqw] leading-none">{DEMO.vendor.name}</p>
      <p className="mt-[2cqw] whitespace-nowrap text-[2.6cqw] font-semibold leading-none">Updated wallet</p>
      <div className="mt-[2.5cqw] h-[1cqw] bg-[var(--sand-3)]" />
      <div className="mt-[1.5cqw] h-[1cqw] w-2/3 bg-[var(--sand-3)]" />
    </div>
    <div
      className="absolute bg-[#1e2656]"
      style={{ ...box(EMAIL.envelope), clipPath: `polygon(0 0, 50% ${FLAP}%, 100% 0, 100% 100%, 0 100%)` }}
    />
  </div>
);

const Section = ({ children }: { children: React.ReactNode }) => (
  <section className="chapter relative flex min-h-screen items-center overflow-hidden pt-16 max-lg:min-h-svh max-lg:items-start max-lg:bg-[#161c2b]!">
    <div className="poster-only poster-frame">
      <div>
        <Image src="/story/hero-hd.webp" alt="" fill priority sizes="100vw" quality={90} />
        <Image src="/story/hero-white-2.webp" alt="" fill sizes="100vw" quality={90} className="white-only" />
        <MailOnScreen />
        <LampButton style={{ left: "40.7%", top: "46.5%", width: "15.9%", height: "43.5%" }} />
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
          <div className="relative max-w-xl lg:max-w-[calc(36*var(--fit))]">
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
            <a href={contractUrl} target="_blank" rel="noreferrer" className="mt-6 inline-block font-mono text-xs text-ink-3 hover:text-ink max-lg:text-ink-2">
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
        {/* Below lg the desk is a band under the cheque, fading up into the wall. */}
        <div className="absolute inset-0 max-lg:top-auto max-lg:h-[80vw] max-lg:[mask:linear-gradient(#0000,#000_45%)] [&_img]:max-lg:object-right-bottom">
          <Image src="/story/desk-end-off.webp" alt="" fill sizes="100vw" quality={90} className="object-cover object-bottom" />
          <Reveal className="pointer-events-none absolute inset-0">
            <Image src="/story/desk-end.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on object-cover object-bottom" />
            <Image src="/story/desk-end-white.webp" alt="" fill sizes="100vw" quality={90} className="lamp-on white-only object-cover object-bottom" />
          </Reveal>
        </div>
        <div className="relative px-5 pb-[66vw] pt-20 md:px-16 lg:pb-[calc(8*var(--fit))] lg:pt-[calc(7*var(--fit))]">
          <h2 className="font-display text-balance text-5xl leading-[1.02] tracking-tight md:text-7xl">What it does not do.</h2>
          <Reveal>
            <Limits />
          </Reveal>
        </div>
      </section>
      <Footer lamp />
    </>
  );
}
