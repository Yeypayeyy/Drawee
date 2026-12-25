"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { getLei, resolve } from "@/lib/drawee";
import { DEMO } from "@/lib/demo";
import { checkVendor, parseVendors, type Row, type Verdict } from "@/lib/vendors";

// The first line is the vendor from the email, after somebody saved the scammer's address.
const SAMPLE = `Vendor,LEI,Address
${DEMO.vendor.name},${DEMO.vendor.lei},${DEMO.attacker}
${DEMO.treasury.name},984500D3BAB6EC508B98,${DEMO.treasury.address}
${DEMO.pending.name},926900B3A5F7650E3741,${DEMO.pending.address}
${DEMO.lapsed.name},648810HE41ESD87U4P30,${DEMO.lapsed.address}
Ubisecure Oy,529900T8BM49AURSDO55,`;

const MAX = 200; // Each line is one read from a public Stellar server.
// A match is the normal case, so only the others get a colour.
const TONE = { accent: "text-ink-2", warn: "text-warn", danger: "text-danger" };
type Line = Row & { verdict?: Verdict };

/** A vendor list from a spreadsheet, each line compared with the registry. Reads only. */
export function VendorList() {
  const [text, setText] = useState(SAMPLE);
  const [lines, setLines] = useState<Line[]>([]);
  const [problem, setProblem] = useState("");
  const run = useRef(0);

  const edit = (next: string) => {
    run.current++; // The answers were about the old list, and so are those still on their way.
    setText(next);
    setLines([]);
    setProblem("");
  };

  async function check() {
    const rows: Line[] = parseVendors(text);
    if (!rows.length || rows.length > MAX) {
      setLines([]);
      return setProblem(rows.length ? `${rows.length} lines. Check up to ${MAX} at a time.` : "The list is empty.");
    }
    const mine = ++run.current;
    setProblem("");
    setLines(rows);
    const queue = rows.entries();
    const worker = async () => {
      for (const [i, row] of queue) {
        const verdict = await checkVendor(row, getLei, resolve).catch(
          (): Verdict => ({ tone: "warn", label: "Not checked", note: "Could not reach Stellar testnet. Check the list again." }),
        );
        if (mine !== run.current) return;
        setLines((all) => all.map((l, k) => (k === i ? { ...l, verdict } : l)));
      }
    };
    await Promise.all(Array.from({ length: 5 }, worker));
  }

  const done = lines.filter((l) => l.verdict).length;
  const matches = lines.filter((l) => l.verdict?.label === "Match").length;
  const busy = done < lines.length;

  return (
    <details className="group mt-4 rounded-3xl bg-white p-5 sm:rounded-[1.75rem] sm:p-6 lg:mt-5">
      <summary className="flex list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-(--grey)">
            <Icon name="list-checks" />
          </span>
          <h2 className="text-[1.25rem] font-semibold leading-snug tracking-tight">Check a whole vendor list</h2>
        </span>
        <span className="btn btn-line group-open:hidden max-sm:w-full">Check a list</span>
        <span className="btn btn-line hidden group-open:block max-sm:w-full">Close</span>
      </summary>
      <label htmlFor="list" className="mt-5 block text-ink-2">
        One vendor per line: name, LEI, Stellar address. This is a sample. Paste your own from a spreadsheet, or open a CSV file.
      </label>
      <textarea
        id="list"
        value={text}
        onChange={(e) => edit(e.target.value)}
        rows={7}
        wrap="off"
        spellCheck={false}
        className="mt-3 block w-full resize-y rounded-2xl border border-(--field) bg-white px-4 py-3.5 font-mono text-base leading-relaxed outline-none focus:border-primary md:text-sm"
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn btn-ink" disabled={busy || !text.trim()} onClick={check}>
          {busy ? `Checking ${done + 1} of ${lines.length}…` : "Check the list"}
        </button>
        <label className="btn btn-line focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
          Open a CSV file
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const input = e.target;
              const file = input.files?.[0];
              if (file) edit(await file.text());
              input.value = ""; // The same file, saved again, must open again.
            }}
          />
        </label>
        <p className="text-sm text-ink-3">The file stays in your browser. Only LEIs and addresses are looked up on Stellar.</p>
      </div>
      <p role="status" className="mt-6 text-[1.25rem] font-semibold tracking-tight empty:hidden">
        {problem || (lines.length > 0 && !busy && `${matches} of ${lines.length} match the registry.`)}
      </p>
      {lines.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-[1.25rem] bg-(--grey) px-4 py-1 sm:px-5">
          {lines.map(({ vendor, verdict, lei, address }, i) => (
            <li key={i} className="grid min-h-18 grid-cols-[minmax(0,1fr)] content-center gap-x-6 gap-y-1 py-3 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div>
                <p className="break-words font-semibold">{vendor || lei || address}</p>
                {verdict?.label === "Different name" && <p className="break-words text-sm text-ink-2">Registered as {verdict.legalName}</p>}
              </div>
              <div>
                {verdict ? (
                  <>
                    <p className={`text-sm font-semibold ${TONE[verdict.tone]}`}>{verdict.label}</p>
                    <p className="break-words text-sm text-ink-2 empty:hidden">{verdict.note}</p>
                  </>
                ) : (
                  <p className="text-sm text-ink-3">Checking…</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
