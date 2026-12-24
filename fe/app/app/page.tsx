import { Guilloche } from "@/components/Guilloche";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";
import { Reveal } from "@/components/Reveal";

export default function App() {
  return (
    <div className="relative overflow-x-clip bg-[#1b2345]">
      <Guilloche />
      <Nav />
      <main className="relative mx-auto overflow-x-clip min-h-screen max-w-[78rem] px-5 pb-32 pt-24 md:px-16 md:pt-28">
        {/* The header gets its bar just before the headline slides under it. */}
        <div data-nav-end aria-hidden className="absolute top-20 size-px" />
        <Reveal>
          <h1 className="rise text-balance font-display text-5xl leading-[1.05] tracking-tight">
            Check before you pay.
          </h1>
          <p className="rise mb-8 mt-3 max-w-xl text-ink-2" style={{ "--i": 1 } as React.CSSProperties}>
            See which company is behind a payout address, then pay it by its LEI, whatever the amount.
          </p>
        </Reveal>
        <Resolve />
      </main>
      <Footer />
    </div>
  );
}
