import { Faq } from "@/components/Faq";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";
import { VendorList } from "@/components/VendorList";
import { REPO_URL } from "@/lib/drawee";

export default function App() {
  return (
    <div className="app">
      <Nav />
      <main className="relative mx-auto min-h-screen max-w-[70rem] px-4 pb-24 pt-24 sm:px-5 lg:pt-28">
        {/* The header gets its bar just before the headline slides under it. */}
        <div data-nav-end aria-hidden className="absolute top-20 size-px" />
        <h1 className="text-[2.125rem] font-semibold leading-[1.1] tracking-[-0.035em] lg:text-[2.75rem]">Check who you are paying</h1>
        <p className="mt-2 text-ink-2">An email asks you to pay your vendor at a new address. Live testnet demo, no wallet needed.</p>
        <p className="mb-8 mt-2 max-w-[56rem] text-sm text-ink-3">
          Sample data: the demo addresses are ours, not the companies&apos;. Here our verifier matched each company to its public GLEIF
          record. In production, that is the job of a party that confirms who may act for the company.{" "}
          <a className="whitespace-nowrap underline underline-offset-2 hover:text-primary" href={`${REPO_URL}#faq`} target="_blank" rel="noreferrer">
            Who checks this?
          </a>
        </p>
        <Resolve />
        <VendorList />
        <section id="faq" className="mt-4 scroll-mt-20 rounded-3xl bg-white p-5 sm:rounded-[1.75rem] sm:p-6 lg:mt-5">
          <h2 className="mb-2 text-[1.25rem] font-semibold leading-snug tracking-tight">New to LEI and GLEIF?</h2>
          <Faq />
        </section>
      </main>
      <Footer />
    </div>
  );
}
