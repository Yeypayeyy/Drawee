"use client";
import { useState } from "react";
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
    <div className="grid grid-cols-[1fr_1fr_260px] items-start gap-4">
      {TILES.map((t) => {
        const a = answers[t.action];
        const bad = a && (a.refused || a.result === "Frozen");
        return (
          <div
            key={t.action}
            className={`rounded-lg sheet-in border p-6 ${bad ? "border-danger" : "border-transparent"}`}
          >
            <h3 className="font-display text-2xl">{t.title}</h3>
            <p className="mt-2 text-sm text-ink-2">{t.body}</p>
            {a && (
              <div className="mt-4 rounded-md bg-black/25 p-3 font-mono text-xs">
                <p className="text-ink-3">&gt; {t.call}</p>
                <p className={bad ? "text-danger" : "text-warn"}>&gt; {verdict(a)}</p>
                {a.hash && (
                  <a className="text-primary underline" href={txUrl(a.hash)} target="_blank" rel="noreferrer">
                    &gt; tx {short(a.hash, 8, 6)} {a.onChain ? `(${a.onChain.toLowerCase()} on-chain)` : ""}
                  </a>
                )}
              </div>
            )}
            <button className="btn btn-dark mt-5" disabled={!!busy} onClick={() => run(t.action)}>
              {busy === t.action ? "Calling the contract…" : a ? "Try again" : "Try it"}
            </button>
          </div>
        );
      })}
      <Receipt last={last} />
    </div>
  );
}

function Receipt({ last }: { last?: Answer }) {
  const row = (label: string, hash?: string, text?: string) => (
    <div className="mt-2">
      <p className="text-[10px] text-slate-500">{label}</p>
      {hash ? (
        <a className="underline decoration-slate-400 hover:text-black" href={txUrl(hash)} target="_blank" rel="noreferrer">
          {short(hash, 8, 8)}
        </a>
      ) : (
        <p>{text}</p>
      )}
    </div>
  );
  return (
    <div className="col-start-3 row-span-2 row-start-1 rotate-2 bg-[#eef0fa] p-5 font-mono text-xs text-[#0b0f24] shadow-2xl">
      <p className="border-b border-slate-300 pb-2 font-medium">DRAWEE · TESTNET RECEIPT</p>
      {row("Contract deployed", DEPLOY_TX)}
      {row("First LEI bound", FIRST_BIND_TX)}
      {last ? row("Your attempt", last.hash, verdict(last)) : row("Your attempt", undefined, "press Try it")}
      <p className="mt-3 border-t border-slate-300 pt-2 text-[10px] text-slate-500">open any hash on stellar.expert</p>
    </div>
  );
}
