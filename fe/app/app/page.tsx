import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";

export default function App() {
  return (
    <div className="bg-[#1b2345]">
      <Nav />
      <main className="relative mx-auto min-h-screen max-w-5xl px-5 pb-24 pt-24">
        {/* The header gets its bar just before the headline slides under it. */}
        <div data-nav-end aria-hidden className="absolute top-20 size-px" />
        <h1 className="font-display text-4xl leading-tight tracking-tight">Check before you pay.</h1>
        <p className="mb-7 mt-2 text-ink-2">An email asks you to pay your vendor at a new address. See who is really behind it.</p>
        <Resolve />
      </main>
      <Footer />
    </div>
  );
}
