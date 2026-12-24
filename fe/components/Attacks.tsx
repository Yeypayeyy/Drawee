"use client";
import { useCallback, useEffect, useState } from "react";
import { DEPLOY_TX, FIRST_BIND_TX, resolve, short, txUrl, type View } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";

// "Try to break it": four attacks on the left, and on the bench the registry's own record of the company under
// attack, read from the contract. Picking an attack writes it on the record in red. Running it sends it to the live
// contract; when the contract refuses, the red line is struck out, the stamp lands and the answer prints below.

type Answer = { hash?: string; refused?: string; result?: string; error?: string };
type Field = "payout" | "renewal";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const clock = (d: Date) => `${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`;
const attacker = short(DEMO.attacker, 6, 6);

const ATTACKS: {
  action: string;
  title: string;
  body: string;
  button: string;
  call: string;
  target: { name: string; address: string };
  field: Field;
  attempt: string;
}[] = [
  {
    action: "swap",
    title: "Swap the payout address",
    body: `Move ${DEMO.vendor.name}'s payout to the attacker's address, without the owner's signature.`,
    button: "Swap it",
    call: `request_change(lei, ${short(DEMO.attacker)})`,
    target: DEMO.vendor,
    field: "payout",
    attempt: `change to ${attacker}`,
  },
  {
    action: "claim",
    title: "Claim the LEI a second time",
    body: "Bind the attacker's address to a company that already has one, even with a real verifier signature.",
    button: "Claim it",
    call: `register(lei, ${short(DEMO.attacker)})`,
    target: DEMO.claimed,
    field: "payout",
    attempt: `replace with ${attacker}`,
  },
  {
    action: "finalize",
    title: "Skip the waiting period",
    body: `${DEMO.pending.name} has a signed address change waiting. Make it take effect before the public delay ends.`,
    button: "Skip the wait",
    call: "finalize_change(lei)",
    target: DEMO.pending,
    field: "payout",
    attempt: "use the new address now",
  },
  {
    action: "lapsed",
    title: "Pay a company that did not renew",
    body: `${DEMO.lapsed.name} let its GLEIF record lapse. Pay it anyway.`,
    button: "Pay it",
    call: "pay(payer, lei, 0.0000001)",
    target: DEMO.lapsed,
    field: "renewal",
    attempt: "pay it anyway",
  },
];

/** The registry stopped the attack. A refusal by the USDC token (empty demo balance) proves nothing, so it does not count. */
const stopped = (a?: Answer) => (a?.result === "Frozen" ? "Frozen" : a?.refused && !a.refused.startsWith("USDC token") ? "Refused" : null);

const says = (a: Answer) => {
  if (a.error) return a.error;
  if (a.result === "Frozen") return "LEI frozen. The bound address was not overwritten.";
  if (a.refused) return a.refused.startsWith("#") ? `Error ${a.refused}` : a.refused[0].toUpperCase() + a.refused.slice(1);
  return `Accepted: ${a.result ?? "no reason given"}`;
};

export function Attacks() {
  const [picked, setPicked] = useState(0);
  const [views, setViews] = useState<Record<string, View | null>>({});
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState("");

  const read = useCallback(
    (address: string) =>
      resolve(address)
        .then((v) => setViews((s) => ({ ...s, [address]: v })))
        .catch(() => {}), // The record keeps its placeholders; running an attack still reports its own errors.
    [],
  );
  useEffect(() => {
    ATTACKS.forEach((t) => read(t.target.address));
  }, [read]);

  // The bench is light: the fixed header turns dark ink while it sits over this section (Rules does the same).
  useEffect(() => {
    const on = () => {
      const b = document.getElementById("break")?.getBoundingClientRect();
      if (b && b.top < innerHeight && b.bottom > 0)
        document.documentElement.toggleAttribute("data-light", b.top <= 32 && b.bottom > 32);
    };
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  async function run(action: string, address: string) {
    setBusy(action);
    setAnswers(({ [action]: _, ...rest }) => rest);
    let a: Answer;
    try {
      const r = await fetch("/api/demo", { method: "POST", body: JSON.stringify({ action }) });
      a = await r.json();
    } catch (e) {
      a = { error: String(e) };
    }
    await read(address); // The stamp lands on what the contract holds after the attack.
    setAnswers((s) => ({ ...s, [action]: a }));
    setBusy("");
  }

  const attack = ATTACKS[picked];
  const view = views[attack.target.address];
  return (
    <div className="grid gap-14 xl:grid-cols-[max(26rem,33*var(--fit))_minmax(0,max(24rem,31*var(--fit)))] xl:gap-[5vw]">
      <div>
        <ul className="border-b border-ink/15">
          {ATTACKS.map((t, i) => {
            const open = i === picked;
            const v = views[t.target.address];
            // The lapse is a date on chain. Until it passes there is nothing to refuse, so say when instead.
            const early = t.action === "lapsed" && v && v.status !== "Lapsed" ? v.nextRenewal : null;
            const mark = stopped(answers[t.action]);
            return (
              <li key={t.action} className="rise border-t border-ink/15" style={{ "--i": i } as React.CSSProperties}>
                <h3>
                  <button
                    onClick={() => setPicked(i)}
                    aria-expanded={open}
                    aria-controls={`attack-${t.action}`}
                    className="flex w-full items-baseline justify-between gap-4 py-3.5 text-left font-display text-[max(1.35rem,1.65*var(--fit))] leading-tight transition-colors hover:text-primary"
                  >
                    {t.title}
                    {mark && <span className="font-sans text-sm font-semibold text-danger">{mark}</span>}
                  </button>
                </h3>
                <div id={`attack-${t.action}`} inert={!open} className="fold" data-open={open}>
                  <div className="overflow-hidden">
                    <p className="max-w-md text-ink-2">
                      {early
                        ? `${t.target.name} has not renewed its GLEIF record yet. It lapses on ${day(early)} at ${clock(early)}; from then the contract refuses to pay it.`
                        : t.body}
                    </p>
                    <button className="btn btn-ink mb-5 mt-4" disabled={!!busy || !!early} onClick={() => run(t.action, t.target.address)}>
                      {early ? `Opens ${day(early)}, ${clock(early)}` : busy === t.action ? "Asking the contract…" : answers[t.action] ? "Try again" : t.button}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 text-sm text-ink-2">
          Check it without us:{" "}
          <Tx hash={DEPLOY_TX}>contract deployed</Tx>, <Tx hash={FIRST_BIND_TX}>first company bound</Tx>.
        </p>
      </div>
      <Record key={attack.action} attack={attack} view={view} answer={answers[attack.action]} busy={busy === attack.action} />
    </div>
  );
}

const Tx = ({ hash, children }: { hash: string; children: React.ReactNode }) => (
  <a className="underline decoration-ink-3 underline-offset-2 hover:text-primary" href={txUrl(hash)} target="_blank" rel="noreferrer">
    {children}
  </a>
);

/** The company's record as the contract holds it, on paper, with the attack written on it. */
function Record({ attack, view, answer, busy }: { attack: (typeof ATTACKS)[number]; view?: View | null; answer?: Answer; busy: boolean }) {
  const mark = stopped(answer);
  const wait = "reading the contract…";
  const attempt = (f: Field) =>
    attack.field === f && (
      <p className={`mt-1 font-sans text-base font-semibold text-danger ${mark ? "struck" : ""}`}>
        <span>{attack.attempt}</span>
      </p>
    );
  return (
    <div className="drop self-start drop-shadow-[0_16px_22px_rgb(20_24_48/0.22)] xl:mt-[calc(-13*var(--fit))]">
      <div className="slip rotate-[1.2deg] bg-[var(--sheet)] px-9 pb-12 pt-8 text-[#0b1026]">
        <p className="text-sm text-ink-3">Drawee registry, read from Stellar testnet</p>
        <p className="mt-2 font-display text-[calc(2.1*var(--fit))] leading-tight">{attack.target.name}</p>

        <dl className="mt-5 text-sm [&_dt]:text-ink-3 [&>div]:border-t [&>div]:border-[#0b1026]/12 [&>div]:py-3">
          <div>
            <dt>Company number (LEI)</dt>
            <dd className="mt-0.5 font-mono text-base">{view?.lei ?? wait}</dd>
          </div>
          <div className="min-h-[6.6rem]">
            <dt>Pays to</dt>
            <dd className="mt-0.5 font-mono text-base">
              {short(attack.target.address, 10, 10)}
              {view?.pendingPayout && view.readyAt && (
                <span className="block font-sans text-sm text-ink-2">
                  {short(view.pendingPayout, 6, 6)} takes over at {clock(view.readyAt)}
                </span>
              )}
              {attempt("payout")}
            </dd>
          </div>
          <div className="flex gap-10">
            <div>
              <dt>GLEIF renewal due</dt>
              <dd className="mt-0.5 text-base">{view ? day(view.nextRenewal) : wait}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd className="mt-0.5 text-base">{view?.status ?? "…"}</dd>
            </div>
            {attempt("renewal")}
          </div>
        </dl>

        <div className="relative min-h-[8.5rem] border-t-2 border-dashed border-[#0b1026]/25 pt-4 font-mono text-[13px] leading-relaxed" aria-live="polite">
          <p className="text-ink-3">{attack.call}</p>
          {answer ? (
            <div className="print pr-36">
              <p className={mark ? "text-danger" : "text-warn"}>{says(answer)}</p>
              {answer.hash ? <Tx hash={answer.hash}>tx {short(answer.hash, 8, 6)}</Tx> : mark && <p className="text-ink-3">Stopped in simulation, so nothing was sent.</p>}
            </div>
          ) : (
            <p className="text-ink-2">{busy ? "Waiting for the contract…" : "Not sent yet."}</p>
          )}
          {mark && (
            <p className="stamp absolute right-0 top-5 -rotate-[8deg] rounded-md border-[3px] border-danger px-3 py-1 font-display text-2xl font-bold text-danger">
              {mark}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
