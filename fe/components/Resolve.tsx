"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StrKey } from "@stellar/stellar-sdk";
import { says, send, stopped, type Answer } from "@/components/Attacks";
import { PayBox } from "@/components/PayBox";
import { getLei, isLei, resolve, short, txUrl, type View } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";

const valid = (a: string) => StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a);

const EXAMPLES = [
  ["A company that did not renew", DEMO.lapsed.address],
  ["A company treasury", DEMO.treasury.address],
];

const CARD = "light rounded-2xl bg-[var(--sheet)] text-ink shadow-[0_18px_40px_rgb(0_0_0/0.35)]";

/** What a finance team has on the desk (the email, the contract) next to the form: an address or an LEI, the company the
 *  registry has for it, an amount, pay. */
export function Resolve() {
  const [draft, setDraft] = useState(""); // What is in the field. Nothing is looked up until Check is pressed.
  const [address, setAddress] = useState(""); // What was checked.
  const [asked, setAsked] = useState(0); // Counts the checks, so pressing Check again reads the contract again.
  const [view, setView] = useState<View | null | undefined>(undefined);
  const [error, setError] = useState("");
  const a = address.trim().toUpperCase();
  const lei = isLei(a);
  const ok = lei || valid(a);

  useEffect(() => {
    // Never show the last company against a new address while the contract is still answering.
    setView(undefined);
    setError("");
    if (!ok) return;
    let live = true;
    (lei ? getLei(a) : resolve(a))
      .then((v) => live && setView(v))
      .catch((e) => live && setError(`Could not reach Stellar testnet: ${e.message ?? e}`));
    return () => {
      live = false;
    };
  }, [a, lei, ok, asked]);

  const form = useRef<HTMLDivElement>(null);
  const check = (v: string) => {
    // Below 1024 px the form sits under the two documents, so the answer would land off screen.
    if (innerWidth < 1024)
      form.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setDraft(v);
    setAddress(v);
    setAsked((n) => n + 1);
  };
  const problem = error || (a && !ok && "That is not a Stellar address (G… or C…, 56 characters) or a valid LEI (20 characters). Check for a typo.");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="grid gap-5">
        <section className={`${CARD} p-5`}>
          <h2 className="font-semibold">Email: our wallet has changed</h2>
          <p className="break-words text-sm text-ink-3">accounts@osprey-shiping.co</p>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">Hi, please pay our open invoice to our new address:</p>
          <p className={`mt-1.5 break-all font-mono text-[13px] ${view === null && a === DEMO.attacker ? "text-danger line-through" : ""}`}>
            {DEMO.attacker}
          </p>
          <button className="btn btn-ink mt-4" onClick={() => check(DEMO.attacker)}>
            Check this address
          </button>
        </section>
        <section className={`${CARD} p-5`}>
          <h2 className="font-semibold">Your contract with Osprey Shipping Limited</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">Company LEI, the ID a company holds in the global GLEIF register:</p>
          <p className="mt-1.5 font-mono text-[13px]">{DEMO.vendor.lei}</p>
          <button className="btn btn-line mt-4" onClick={() => check(DEMO.vendor.lei)}>
            Check this LEI
          </button>
        </section>
      </div>
      <div ref={form} className={`${CARD} scroll-mt-20 p-5 sm:p-7`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur(); // Closes the phone keyboard, which would cover the answer.
            check(draft);
          }}
        >
          <label className="block text-sm font-semibold" htmlFor="addr">
            Address or company LEI
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="addr"
              data-check={view === undefined ? undefined : (view?.status ?? "Unknown")}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setAddress(""); // The last answer was about another address.
              }}
              aria-invalid={!!problem}
              spellCheck={false}
              autoComplete="off"
              placeholder="G…, C… or 20-character LEI"
              className="min-w-0 flex-1 rounded-lg border border-ink/30 bg-white px-4 py-3 font-mono text-base outline-none focus:border-primary aria-invalid:border-danger md:text-sm"
            />
            <button type="submit" className="btn btn-ink px-6!" disabled={!draft.trim()}>
              Check
            </button>
          </div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-3">
            Or try:
            {EXAMPLES.map(([label, v]) => (
              <button
                key={v}
                type="button"
                aria-pressed={a === v}
                onClick={() => check(v)}
                className="text-ink-2 underline underline-offset-2 hover:text-primary aria-pressed:font-semibold aria-pressed:no-underline"
              >
                {label}
              </button>
            ))}
          </p>
        </form>
        <p role="alert" className="mt-4 text-sm text-danger empty:hidden">
          {problem}
        </p>
        <PayBox
          key={ok ? asked : ""}
          query={ok && !error ? a : ""}
          view={view}
          help={
            a === DEMO.attacker && (
              <button className="btn btn-line mt-3" onClick={() => check(DEMO.vendor.lei)}>
                Check the LEI from your contract
              </button>
            )
          }
        >
          {view?.lei === DEMO.vendor.lei && <SwapAttack />}
        </PayBox>
      </div>
    </div>
  );
}

/** After paying the vendor: the scammer asks the contract to move its payout to the address from the email. */
function SwapAttack() {
  const [answer, setAnswer] = useState<Answer>();
  const [payout, setPayout] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function swap() {
    setBusy(true);
    const said = await send("swap");
    // What the contract holds after the attack, not what this page remembers.
    setPayout((await getLei(DEMO.vendor.lei).catch(() => null))?.payout);
    setAnswer(said);
    setBusy(false);
  }
  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="font-semibold">Can the scammer redirect the next payment?</p>
      <p className="mt-1 text-sm text-ink-2">Ask the contract to move the vendor&apos;s payout to the address from the email.</p>
      {answer && (
        <p role="status" className="mt-3 text-sm">
          <span className="font-semibold text-danger">{stopped(answer) ? "Refused. " : ""}</span>
          {says(answer)}.{" "}
          {answer.hash && (
            <a className="font-mono underline underline-offset-2 hover:text-primary" href={txUrl(answer.hash)} target="_blank" rel="noreferrer">
              tx {short(answer.hash, 8, 8)}
            </a>
          )}
          {stopped(answer) && (
            <span className="mt-1 block text-ink-2">
              {payout === DEMO.vendor.address && "The payout did not move. "}
              <Link href="/#break" className="underline underline-offset-2 hover:text-primary">
                Try three more attacks
              </Link>
            </span>
          )}
        </p>
      )}
      <button className="btn btn-ink mt-4 w-full py-3!" disabled={busy} onClick={swap}>
        {busy ? "Asking the contract…" : answer ? "Try again" : "Swap it"}
      </button>
    </div>
  );
}
