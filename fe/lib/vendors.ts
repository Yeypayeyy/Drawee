import { StrKey } from "@stellar/stellar-sdk";
import { isLei, short, type View } from "./drawee.ts";

export type Row = { vendor: string; lei: string; address: string };
export type Verdict = { tone: "accent" | "warn" | "danger"; label: string; note: string; legalName?: string };

/** One line of a CSV, or of cells copied from a spreadsheet. Quotes may hold the separator: "Smith, Inc.". */
// ponytail: no line breaks inside quotes; use a CSV parser if a real list needs them.
function cells(line: string): string[] {
  const sep = ["\t", ";", ","].find((s) => line.replace(/"[^"]*"/g, "").includes(s)) ?? ",";
  const out = [""];
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (c === sep && !quoted) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

/** Finds the LEI and the address by their shape, so the columns may come in any order and other columns do no harm. */
export function parseVendors(text: string): Row[] {
  const rows = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => /[^\s,;]/.test(l))
    .map((line) => {
      const all = cells(line);
      // Too short or mistyped still counts: it must be reported, not skipped.
      const codes = all.filter((c) => /^(?=.*\d)[0-9A-Z]{15,}$/i.test(c));
      return {
        // A row number or an amount is not a name, and an IBAN is not an LEI, when there is something better on the line.
        vendor: all.find((c) => /\p{L}/u.test(c) && !codes.includes(c)) ?? all.find((c) => c && !codes.includes(c)) ?? "",
        lei: (codes.find((c) => isLei(c.toUpperCase())) ?? codes.find((c) => c.length < 40))?.toUpperCase() ?? "",
        address: codes.find((c) => c.length >= 40)?.toUpperCase() ?? "",
      };
    });
  const [first] = rows;
  const header = first && !first.lei && !first.address && /\b(lei|address|wallet)\b/i.test(text.split(/\r?\n/, 1)[0]);
  return header ? rows.slice(1) : rows;
}

const FORMS = new Set("LIMITED LTD PT TBK INC LLC LLP PLC GMBH AG SA SAS SRL BV NV AB AS OY CORP CORPORATION CO COMPANY THE AND".split(" "));
const words = (name: string) => (name.toUpperCase().replace(/[.'’]/g, "").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !FORMS.has(w));
/** Every word of the listed name is in the registered one. "Osprey Shipping" fits OSPREY SHIPPING LIMITED. */
const sameName = (listed: string, legal: string) => {
  const has = new Set(words(legal));
  return words(listed).every((w) => has.has(w));
};

type Lookup = (key: string) => Promise<View | null>;

/** Does the registry agree with this line? Only a line whose LEI, address and name all fit is a match. */
export async function checkVendor({ vendor, lei, address }: Row, getLei: Lookup, resolve: Lookup): Promise<Verdict> {
  if (!lei && !address) return { tone: "danger", label: "Nothing to check", note: "This line has no LEI and no Stellar address." };
  if (lei && !isLei(lei)) return { tone: "danger", label: "Invalid LEI", note: `${lei} is not a valid LEI. Check for a typo.` };
  if (address && !StrKey.isValidEd25519PublicKey(address) && !StrKey.isValidContract(address))
    return { tone: "danger", label: "Invalid address", note: `${short(address, 6, 6)} is not a valid Stellar address. Check for a typo.` };

  const v = lei ? await getLei(lei) : await resolve(address);
  if (!v) {
    const other = lei && address ? await resolve(address) : null;
    return other
      ? { tone: "danger", label: "Different company", note: `The address is registered to ${other.legalName}, LEI ${other.lei}.` }
      : { tone: "danger", label: "Not registered", note: `No ${lei ? "address is registered for this LEI" : "company is registered for this address"}. Not proof of fraud: confirm it another way.` };
  }
  const { legalName } = v;
  if (address && v.payout !== address)
    return {
      tone: "danger",
      label: "Different address",
      note: `Your list says ${short(address, 6, 6)}. The registry says ${short(v.payout, 6, 6)}${v.pendingPayout === address ? ", with a move to yours still waiting" : ""}.`,
      legalName,
    };
  if (v.status === "Frozen") return { tone: "danger", label: "Frozen", note: "A second address claimed this LEI. Payments are refused for now.", legalName };
  if (!words(vendor).length) return { tone: "warn", label: "No name in your list", note: `Registered as ${legalName}. Make sure this is the company you mean.`, legalName };
  if (!sameName(vendor, legalName)) return { tone: "warn", label: "Different name", note: "Make sure this is the company you mean.", legalName };
  if (v.status === "Lapsed") return { tone: "warn", label: "Not renewed", note: "Its GLEIF record lapsed. Payment through Drawee is paused.", legalName };
  if (!lei) return { tone: "warn", label: "No LEI in your list", note: `This address is registered to LEI ${v.lei}. Compare it with your contract.`, legalName };
  if (!address) return { tone: "warn", label: "No address in your list", note: `The registered address is ${short(v.payout, 6, 6)}.`, legalName };
  return { tone: "accent", label: "Match", note: "", legalName };
}
