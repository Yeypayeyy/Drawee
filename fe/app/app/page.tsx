import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";
import { VendorList } from "@/components/VendorList";

export default function App() {
  return (
    <div className="app">
      <Nav />
      <main className="relative mx-auto min-h-screen max-w-[70rem] px-4 pb-24 pt-24 sm:px-5 lg:pt-28">
        {/* The header gets its bar just before the headline slides under it. */}
        <div data-nav-end aria-hidden className="absolute top-20 size-px" />
        <h1 className="text-[2.125rem] font-semibold leading-[1.1] tracking-[-0.035em] lg:text-[2.75rem]">Check who you are paying</h1>
        <p className="mb-8 mt-2 text-ink-2">An email asks you to pay your vendor at a new address. Live testnet demo, no wallet needed.</p>
        <Resolve />
        <VendorList />
      </main>
      <Footer />
    </div>
  );
}
