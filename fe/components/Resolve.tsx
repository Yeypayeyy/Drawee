"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { StrKey } from "@stellar/stellar-sdk";
import { says, send, stopped, type Answer } from "@/components/Attacks";
import { CompanySearch } from "@/components/CompanySearch";
import { Icon } from "@/components/Icon";
import { PayBox, TxLink } from "@/components/PayBox";
import { getLei, isLei, resolve, short, type View } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";
import { isName } from "@/lib/gleif";

const valid = (a: string) => StrKey.isValidEd25519PublicKey(a) || StrKey.isValidContract(a);

const EXAMPLES = [
  ["A company that did not renew", DEMO.lapsed.address],
  ["A company treasury", DEMO.treasury.address],
];

const CARD = "rounded-3xl bg-white p-5 sm:rounded-[1.75rem] sm:p-6";

/** The top of a document on the desk: what it is, and whose. */
const Head = ({ icon, title, from }: { icon: "mail" | "file-text"; title: string; from: string }) => (
  <div className="flex items-center gap-3">
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-(--grey)">
      <Icon name={icon} />
    </span>
    <div className="min-w-0">
      <h2 className="text-[1.25rem] font-semibold leading-snug tracking-tight">{title}</h2>
      <p className="break-words text-sm text-ink-3">{from}</p>
    </div>
  </div>
);
const CODE = "mt-4 break-all rounded-2xl bg-(--grey) px-4 py-3.5 font-mono text-sm leading-relaxed";

/** What a finance team has on the desk (the email, the contract) next to the form: an address or an LEI, the company the
 *  registry has for it, an amount, pay. */
export function Resolve() {
  const [draft, setDraft] = useState(""); // What is in the field. Typing looks nothing up until Check is pressed.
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

  // Where the company in the contract is really paid, read from the registry, to compare with the address from the email.
  const [registered, setRegistered] = useState<string>();
  useEffect(() => {
    getLei(DEMO.vendor.lei).then((v) => setRegistered(v?.payout), () => {});
  }, []);

  const form = useRef<HTMLDivElement>(null);
  const waiting = !!draft.trim() && !address; // Something is in the field, and Check has not been pressed for it.
  const check = (v: string) => {
    setAddress(v);
    setView(undefined); // The last answer was about another address.
    setAsked((n) => n + 1);
  };
  /** Puts an address or LEI in the field and checks it. */
  const use = (v: string) => {
    setDraft(v);
    check(v);
    // Below 1024 px the form sits under the two documents, off screen.
    if (innerWidth < 1024)
      form.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const name = !ok && isName(address);
  const problem = error || (a && !ok && !name && "That is not a Stellar address (G… or C…, 56 characters) or a valid LEI (20 characters). Check for a typo.");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,43fr)_minmax(0,63fr)] lg:gap-5">
      <div className="grid content-start gap-4 lg:gap-5">
        <section className={CARD}>
          <Head icon="mail" title="Our wallet has changed" from="accounts@osprey-shiping.co" />
          <p className="mt-4 text-ink-2">Hi, please pay our open invoice to our new address:</p>
          <p className={`${CODE} ${view === null && a === DEMO.attacker ? "text-danger" : ""}`}>
            {DEMO.attacker}
          </p>
          {/* One dark button at a time: it is always the next step. */}
          <button className={`btn mt-4 w-full ${asked || draft ? "btn-line" : "btn-ink"}`} onClick={() => use(DEMO.attacker)}>
            Use this address
          </button>
        </section>
        <section className={CARD}>
          <Head icon="file-text" title="Your contract" from={DEMO.vendor.name} />
          <p className="mt-4 text-ink-2">
            Company LEI, its ID in the global GLEIF register (
            <a className="underline underline-offset-2 hover:text-primary" href="#faq">
              what is that?
            </a>
            ):
          </p>
          <p className={CODE}>{DEMO.vendor.lei}</p>
          <button className="btn btn-line mt-4 w-full" onClick={() => use(DEMO.vendor.lei)}>
            Use this LEI
          </button>
        </section>
      </div>
      <div ref={form} className={`${CARD} flex scroll-mt-20 flex-col`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur(); // Closes the phone keyboard, which would cover the answer.
            check(draft);
          }}
        >
          <label className="block font-semibold" htmlFor="addr">
            Address, LEI or company name
          </label>
          {/* On narrow phones Check drops below, so a whole LEI stays readable in the field. */}
          <div className="mt-2.5 flex flex-wrap gap-2.5">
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
              placeholder="G…, C…, LEI or name"
              className="h-12 min-w-56 flex-[99] rounded-2xl border border-(--field) bg-white px-3 font-mono sm:px-4 text-base outline-none focus:border-primary aria-invalid:border-danger md:text-sm"
            />
            <button type="submit" className={`btn grow max-sm:px-4! ${waiting ? "btn-ink" : "btn-line"}`} disabled={!draft.trim()}>
              Check
            </button>
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-ink-3">
            Or try
            {EXAMPLES.map(([label, v]) => (
              <button
                key={v}
                type="button"
                aria-pressed={draft === v}
                onClick={() => use(v)}
                className="rounded-xl bg-(--tint) px-3.5 py-2 font-semibold text-ink transition-colors [@media(hover:hover)]:hover:bg-(--tint-2)"
              >
                {label}
              </button>
            ))}
          </p>
        </form>
        <p role="alert" className="mt-4 text-danger empty:hidden">
          {problem}
        </p>
        {name ? (
          <CompanySearch key={asked} name={address} onPick={use} />
        ) : (
          <PayBox
            key={ok ? asked : ""}
            query={ok && !error ? a : ""}
            view={view}
            help={
              a === DEMO.attacker && (
                <>
                  {registered && registered !== a && (
                    <p className="mt-2 font-semibold">
                      It is not the address of {DEMO.vendor.name}, the company in your contract. That one is registered at {short(registered, 6, 6)}.
                    </p>
                  )}
                  <button className="btn btn-ink mt-4 max-sm:w-full max-sm:px-2!" onClick={() => use(DEMO.vendor.lei)}>
                    Use the LEI from your contract
                  </button>
                </>
              )
            }
          >
            {view?.lei === DEMO.vendor.lei && <SwapAttack />}
          </PayBox>
        )}
      </div>
    </div>
  );
}

/** After paying the vendor, or when the demo account could not pay: the scammer asks the contract to move its payout to the address from the email. */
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
  const refused = answer && stopped(answer);
  return (
    <div className="inset mt-5 rounded-[1.25rem] bg-(--grey) p-4 sm:p-5">
      <p className="font-semibold">Can the scammer redirect the next payment?</p>
      {answer ? (
        <div role="status" className="mt-3">
          {refused ? (
            <p className="flex items-center gap-3 text-[1.25rem] font-semibold leading-snug tracking-tight text-danger">
              <Icon name="shield-x" className="size-6.5" />
              Refused: {answer.refused}
            </p>
          ) : (
            <p className="text-danger">{says(answer)}</p>
          )}
          {refused && payout === DEMO.vendor.address && <p className="mt-2.5 text-ink-2">The next payment still goes to {short(payout, 6, 6)}.</p>}
          {answer.hash && <TxLink hash={answer.hash} className="mt-2" />}
        </div>
      ) : (
        <p className="mt-2.5 text-ink-2">Ask the contract to move the vendor&apos;s payout to the address from the email.</p>
      )}
      <div className="mt-4 grid gap-2.5 sm:auto-cols-fr sm:grid-flow-col">
        {refused && (
          <Link href="/#break" className="btn btn-ink">
            Try three more attacks
          </Link>
        )}
        <button className={`btn ${refused ? "btn-line" : "btn-ink"}`} disabled={busy} onClick={swap}>
          {busy ? "Asking the contract…" : answer ? "Swap it again" : "Swap the address"}
        </button>
      </div>
    </div>
  );
}
