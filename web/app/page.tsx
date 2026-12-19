import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";
import { Attacks } from "@/components/Attacks";
import { Story } from "@/components/Story";
import { CONTRACT_ID, REPO_URL, contractUrl, short } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";

type Tone = "teal" | "sage" | "ink" | "plum";
const Section = ({ id, bg, tone, end, children }: { id?: string; bg?: string; tone?: Tone; end?: React.ReactNode; children: React.ReactNode }) => (
  <section id={id} className={`chapter flex min-h-screen items-center overflow-hidden pt-16 ${tone ? `tone-${tone}` : ""}`}>
    {bg && <Image src={bg} alt="" fill priority={bg.includes("hero")} sizes="100vw" className="poster-only object-cover object-right" />}
    <div className="relative w-full px-16 py-10">{tone ? <div className="sheet w-[62%] p-12">{children}</div> : children}</div>
    {end}
  </section>
);

const H = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <h2 className={`font-display text-7xl leading-[1.02] tracking-tight ${className}`}>{children}</h2>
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

        {/* The attack */}
        <Section>
          <H>
            An address is
            <br />
            just a string.
          </H>
          <p className="mt-12 text-sm text-ink-3">The address your vendor gave you</p>
          <p className="font-mono text-5xl text-primary">{DEMO.vendor.address.slice(0, 24)}…</p>
          <p className="mt-6 text-sm text-ink-3">The address in this morning&apos;s email</p>
          <p className="font-mono text-5xl">
            {DEMO.attacker.slice(0, 2)}
            <span className="text-danger">{DEMO.attacker.slice(2, 24)}…</span>
          </p>
          <div className="mt-12 grid grid-cols-2 gap-16">
            <p className="text-ink-2">Nothing on the ledger says whose either one is. The payment goes out, and it cannot be pulled back.</p>
            <div>
              <p className="font-display text-6xl">$3.05B</p>
              <p className="mt-2 text-sm text-ink-2">
                lost to business email compromise in 2025, across 24,768 complaints. Source:{" "}
                <a className="underline" href="https://www.ic3.gov/AnnualReport/Reports" target="_blank" rel="noreferrer">
                  FBI IC3
                </a>
                .
              </p>
            </div>
          </div>
          <div className="absolute right-24 top-16 -rotate-3 rounded-lg border border-line bg-card px-5 py-3 text-sm shadow-xl">
            <p className="font-semibold">Finance · {DEMO.vendor.name}</p>
            <p className="text-ink-2">Updated wallet for INV-2026-0438. Please pay the new address.</p>
          </div>
        </Section>

        {/* Resolve: live */}
        <Section id="resolve">
          <div className="rounded-3xl border border-line p-12">
            <H className="text-5xl">
              Paste the address.
              <br />
              See the company.
            </H>
            <p className="mb-10 mt-4 max-w-md text-ink-2">
              Drawee reads the binding on Stellar. The facts come from GLEIF, the global index of legal entities, and the
              verifier signs them with a hash anyone can recheck.
            </p>
            <Resolve />
          </div>
        </Section>

        {/* Rules that hold */}
        <Section bg="/story/harbour-night.webp" tone="teal">
          <p className="text-ink-2">
            Someone asked to move {DEMO.vendor.name}&apos;s payout to {short(DEMO.attacker)}. It takes over in
          </p>
          <div className="mt-4 flex items-center gap-3 font-display text-[7rem] leading-none text-warn">
            {["71", "58", "12"].map((pair, i) => (
              <div key={pair} className="flex items-center gap-3">
                {i > 0 && <span className="text-5xl text-ink-3">:</span>}
                {[...pair].map((d, j) => (
                  <span key={j} className="grid h-28 w-20 place-items-center rounded-lg sheet-in">
                    {d}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <H className="mt-12 text-6xl">An address cannot change quietly.</H>
          <div className="mt-8 grid grid-cols-3 gap-8 rounded-lg sheet-in p-6 text-sm">
            <div>
              <p className="font-semibold">Both addresses sign</p>
              <p className="mt-2 text-ink-2">The current payout and the new one, in one transaction. A change from an email alone fails.</p>
            </div>
            <div>
              <p className="font-semibold">Then a public wait</p>
              <p className="mt-2 text-ink-2">
                72 hours in production, 5 minutes on this testnet deploy. Until it ends, every payment still goes to the old
                address.
              </p>
            </div>
            <div>
              <p className="font-semibold">Did not ask for this?</p>
              <p className="mt-2 text-ink-2">The owner or the verifier cancels it with one transaction.</p>
            </div>
          </div>
        </Section>

        {/* For agents */}
        <Section bg="/story/control-room.webp" tone="sage">
          <H className="text-6xl">Agents pay the company, not a string.</H>
          <p className="mt-4 max-w-2xl text-ink-2">
            An AI agent that pays invoices should never copy an address out of an email. With Drawee it pays by LEI, and the
            contract finds the bound address itself.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-10 rounded-lg sheet-in p-8 font-mono text-sm">
            <pre className="text-ink-2">
              {`registry.pay(
    agent,
    `}
              <span className="text-accent">&quot;LEI of the vendor&quot;</span>
              {`,
    124_000_000_000   // 12,400 USDC, 7 decimals
)`}
            </pre>
            <div className="space-y-2">
              <p className="text-accent">→ Paid to the bound address</p>
              <p className="text-danger">→ Error #5 Frozen, a second claim is open</p>
              <p className="text-warn">→ Error #6 Lapsed, GLEIF says not renewed</p>
            </div>
          </div>
        </Section>

        {/* Try to break it: live */}
        <Section id="break" bg="/story/test-bench.webp" tone="ink">
          <div className="mb-10 max-w-xl">
            <H>
              Don&apos;t trust us.
              <br />
              Try to break it.
            </H>
            <p className="mt-6 text-ink-2">
              Each tile calls the live contract on Stellar testnet from a shared demo key. No wallet needed. You see exactly what
              the contract answered.
            </p>
          </div>
          <Attacks />
        </Section>

        {/* Limits */}
        <Section id="limits" bg="/story/harbour-dusk.webp" tone="plum" end={<Footer />}>
          <H>What it does not do.</H>
          <dl className="mt-8 divide-y divide-white/10">
            {LIMITS.map(([t, d]) => (
              <div key={t} className="py-4">
                <dt className="font-semibold">{t}</dt>
                <dd className="mt-1 text-sm text-ink-2">{d}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-xs text-ink-2">
            Demo bindings on testnet. The addresses belong to the Drawee team, not to the companies named.
          </p>
          <div className="mt-8 flex gap-3">
            <Link href="/app" className="btn btn-light">
              Open the app
            </Link>
            <a href={`${REPO_URL}#readme`} className="btn btn-dark">
              Read the README
            </a>
          </div>
        </Section>
      </Story>
    </>
  );
}

function Footer() {
  return (
    <footer className="absolute inset-x-0 bottom-0 flex items-center justify-between px-16 py-6 text-sm text-ink-2">
            <span className="font-display text-lg text-ink">Drawee</span>
            <span className="font-mono text-xs text-ink-3">registry {short(CONTRACT_ID, 6, 4)} · Stellar testnet</span>
            <span className="flex gap-6">
              <a href={REPO_URL} className="hover:text-ink">GitHub</a>
              <a href="https://www.gleif.org/en/lei-data/gleif-api" className="hover:text-ink">GLEIF data</a>
            </span>
          </footer>
  );
}
