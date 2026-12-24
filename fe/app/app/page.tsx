import Image from "next/image";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";
import { Reveal } from "@/components/Reveal";

export default function App() {
  return (
    <>
      {/* The desk from the landing's last scene. It stays put; the page and the footer move over it. */}
      <div aria-hidden className="fixed inset-0 bg-[#111727]">
        <Image src="/story/desk-end.webp" alt="" fill priority sizes="100vw" quality={90} className="object-cover object-right-bottom" />
        <Image src="/story/desk-end-white.webp" alt="" fill sizes="100vw" quality={90} className="white-only object-cover object-right-bottom" />
        <div className="absolute inset-0 bg-[#0b0f24]/55 lg:bg-[#0b0f24]/20" />
      </div>
      <Nav />
      <main className="relative mx-auto min-h-screen max-w-[78rem] px-5 pb-24 pt-24 md:px-16 md:pt-28">
        <Reveal>
          <h1 data-nav-end className="rise text-balance font-display text-5xl leading-[1.05] tracking-tight">
            Check before you pay.
          </h1>
          <p className="rise mb-8 mt-3 max-w-xl text-ink-2" style={{ "--i": 1 } as React.CSSProperties}>
            See which company is behind a payout address, for a $5 subscription or a $50,000 invoice. Then pay by its LEI: the
            contract sends to the bound address, never to a string from an email.
          </p>
        </Reveal>
        <Resolve />
      </main>
      <Footer />
    </>
  );
}
