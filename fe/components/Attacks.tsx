"use client";
import { useEffect, useState } from "react";
import { DEPLOY_TX, FIRST_BIND_TX, short, txUrl } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";

type Answer = { hash?: string; refused?: string; result?: string; error?: string; onChain?: string };

const TILES = [
  {
    action: "swap",
    title: "Swap the payout address",
    body: `Ask to move ${DEMO.vendor.name}'s payout to the attacker key, without the owner's signature.`,
    call: `request_change(${DEMO.vendor.name}, ${short(DEMO.attacker)})`,
  },
  {
    action: "claim",
    title: "Claim the LEI a second time",
    body: "A new address claims an LEI that is already bound, with a real verifier signature. The registry freezes it instead of overwriting.",
    call: `register(LEI, ${short(DEMO.attacker)})`,
  },
  {
    action: "finalize",
    title: "Skip the waiting period",
    body: `${DEMO.pending.name} has a payout change pending. Make it take effect now, before its public delay ends.`,
    call: `finalize_change(${DEMO.pending.name})`,
  },
  {
    action: "lapsed",
    title: "Pay a company that did not renew",
    body: `${DEMO.lapsed.name}: its GLEIF record lapsed, so the contract will not pay it.`,
    call: "pay(payer, LEI, 0.0000001)",
  },
] as const;

const verdict = (a: Answer) =>
  a.error ? a.error : a.refused ? `Refused · ${a.refused}` : a.result === "Frozen" ? "LEI frozen · not overwritten" : `Accepted · ${a.result ?? ""}`;

export function Attacks() {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState("");
  const last = Object.values(answers).at(-1);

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

  async function run(action: string) {
    setBusy(action);
    try {
      const r = await fetch("/api/demo", { method: "POST", body: JSON.stringify({ action }) });
      const a = (await r.json()) as Answer;
      setAnswers((s) => ({ ...s, [action]: a }));
    } catch (e) {
      setAnswers((s) => ({ ...s, [action]: { error: String(e) } }));
    }
    setBusy("");
  }

  return (
    <>
      <div className="grid w-[54rem] grid-cols-2 items-start gap-5">
        {TILES.map((t, i) => {
          const a = answers[t.action];
          const bad = a && (a.refused || a.result === "Frozen");
          return (
            <div
              key={t.action}
              className="rise rounded-3xl bg-white/20 p-2 ring-1 ring-white/50 backdrop-blur-md"
              style={{ "--i": i } as React.CSSProperties}
            >
              {/* Keyed by the answer, so a refusal shakes the card each time it comes back. */}
              <div
                key={a?.hash ?? a?.error ?? "idle"}
                className={`rounded-[1.1rem] border bg-[#f4f3f0]/95 p-6 ${bad ? "shake border-danger" : "border-transparent"}`}
              >
                <h3 className="font-display text-2xl leading-tight">{t.title}</h3>
                <p className="mt-2 text-sm text-ink-2">{t.body}</p>
                {a && (
                  <div className="mt-4 rounded-lg bg-[#0b1026]/5 p-3 font-mono text-xs">
                    <p className="text-ink-3">&gt; {t.call}</p>
                    <p className={bad ? "text-danger" : "text-warn"}>&gt; {verdict(a)}</p>
                    {a.hash && (
                      <a className="text-primary underline" href={txUrl(a.hash)} target="_blank" rel="noreferrer">
                        &gt; tx {short(a.hash, 8, 6)} {a.onChain ? `(${a.onChain.toLowerCase()} on-chain)` : ""}
                      </a>
                    )}
                  </div>
                )}
                <button className="btn btn-ink mt-5" disabled={!!busy} onClick={() => run(t.action)}>
                  {busy === t.action ? "Calling the contract…" : a ? "Try again" : "Try it"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <Receipt last={last} />
    </>
  );
}

/** A paper receipt lying among the tools on the bench. Each new attempt prints as a fresh line. */
function Receipt({ last }: { last?: Answer }) {
  const row = (label: string, hash?: string, text?: string) => (
    <div className="mt-3">
      <p className="text-[10px] text-ink-3">{label}</p>
      {hash && (
        <a className="underline decoration-ink-3 hover:text-primary" href={txUrl(hash)} target="_blank" rel="noreferrer">
          {short(hash, 8, 8)}
        </a>
      )}
      {text && <p className={last?.refused || last?.result === "Frozen" ? "text-danger" : ""}>{text}</p>}
    </div>
  );
  return (
    <div className="drop absolute right-[13vw] top-[17vh] w-[17rem] -rotate-3 bg-[var(--sheet)] p-6 font-mono text-xs text-[#0b1026] shadow-[0_14px_30px_rgb(90_52_12/0.25)]">
      <p className="border-b border-[#0b1026]/20 pb-2 text-[13px] font-semibold">Drawee testnet receipt</p>
      {row("Contract deployed", DEPLOY_TX)}
      {row("First LEI bound", FIRST_BIND_TX)}
      <div key={last?.hash ?? last?.error ?? "idle"} className={last ? "print" : ""}>
        {last ? row("Your attempt", last.hash, verdict(last)) : row("Your attempt", undefined, "press Try it")}
      </div>
      <p className="mt-4 border-t border-[#0b1026]/20 pt-2 text-[10px] text-ink-3">Open any hash on stellar.expert</p>
    </div>
  );
}
