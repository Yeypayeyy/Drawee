"use client";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { getLei } from "@/lib/drawee";
import { findCompanies, type Company } from "@/lib/gleif";

const country = (code: string) => {
  try {
    return new Intl.DisplayNames("en", { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

/** Companies in the LEI register with this name. Picking one checks its LEI, so nobody has to know the LEI first. */
export function CompanySearch({ name, onPick }: { name: string; onPick: (lei: string) => void }) {
  const [found, setFound] = useState<{ total: number; companies: Company[] }>();
  const [failed, setFailed] = useState(false);
  const [bound, setBound] = useState<Record<string, boolean>>({}); // Has an address in the Drawee registry. Missing: not known yet.

  useEffect(() => {
    const stop = new AbortController();
    findCompanies(name, stop.signal)
      .then(async ({ total, companies }) => {
        const known: Record<string, boolean> = {};
        const asked = companies.map(({ lei }) =>
          getLei(lei)
            .then((v) => void (known[lei] = !!v))
            .catch(() => {}), // Only a hint. Picking the company asks the contract again.
        );
        // Companies you can pay come first. Sorted before they show, so no row moves under a finger; a slow testnet does not hold them up.
        await Promise.race([Promise.all(asked), new Promise((r) => setTimeout(r, 3000))]);
        if (stop.signal.aborted) return;
        setBound({ ...known });
        setFound({ total, companies: companies.toSorted((a, b) => +!!known[b.lei] - +!!known[a.lei]).slice(0, 5) });
      })
      .catch(() => !stop.signal.aborted && setFailed(true));
    return () => stop.abort();
  }, [name]);

  return (
    <div role="status" className="mt-5 rounded-[1.25rem] bg-(--grey) p-4 sm:p-5">
      {failed ? (
        <p className="text-danger">Could not reach the GLEIF register. Press Check to try again.</p>
      ) : !found ? (
        <p className="text-ink-2">Searching the GLEIF register…</p>
      ) : !found.companies.length ? (
        <>
          <p className="text-[1.25rem] font-semibold leading-snug tracking-tight">No company with this name has an LEI</p>
          <p className="mt-2 text-ink-2">
            That does not mean it is fake: many real companies have no LEI. Try the full legal name from your contract, not the brand. If it is
            still not here, confirm the address with the company another way.
          </p>
        </>
      ) : (
        <>
          <p className="text-[1.25rem] font-semibold leading-snug tracking-tight">Which company is it?</p>
          <p className="mt-2 text-ink-2">Names can look alike, so compare the country and registration number with your contract.</p>
          <ul className="mt-3 grid gap-2">
            {found.companies.map((c) => (
              <li key={c.lei}>
                <button
                  type="button"
                  onClick={() => onPick(c.lei)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-left transition-colors [@media(hover:hover)]:hover:bg-(--tint)"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">{c.name}</span>
                    <span className="block break-words text-sm text-ink-2">
                      {country(c.country)}
                      {c.number && `, no. ${c.number}`}
                    </span>
                    <span className="block text-sm text-ink-3">
                      {c.current ? "LEI active" : "LEI not renewed"}
                      {c.lei in bound && (bound[c.lei] ? ", has an address in Drawee" : ", no address in Drawee yet")}
                    </span>
                  </span>
                  <Icon name="chevron-down" className="size-5 -rotate-90 text-ink-3" />
                </button>
              </li>
            ))}
          </ul>
          {found.total > found.companies.length && (
            <p className="mt-3 text-sm text-ink-3">
              Showing {found.companies.length} of {found.total.toLocaleString("en")}. Type more of the name to narrow it down.
            </p>
          )}
        </>
      )}
    </div>
  );
}
