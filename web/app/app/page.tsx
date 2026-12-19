import { Nav } from "@/components/Nav";
import { Resolve } from "@/components/Resolve";

export default function App() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-6xl px-10 pb-24 pt-32">
        <h1 className="font-display text-5xl">Check before you pay.</h1>
        <p className="mb-10 mt-3 max-w-xl text-ink-2">
          Paste the payout address from the invoice. If a company is bound to it and verified, pay by its LEI: the contract
          sends to the bound address, never to a string from an email.
        </p>
        <Resolve pay />
        <p className="mt-16 text-xs text-ink-3">
          Stellar testnet. Demo bindings: the addresses belong to the Drawee team, not to the companies named.
        </p>
      </main>
    </>
  );
}
