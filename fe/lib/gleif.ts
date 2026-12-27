/** One company in GLEIF's public LEI register, as its name search returns it. */
export type Company = { lei: string; name: string; country: string; number: string; current: boolean };

type LeiRecord = {
  attributes: {
    lei: string;
    entity: { legalName: { name: string }; legalAddress: { country: string }; registeredAs: string | null };
    registration: { status: string };
  };
};

export const toCompany = ({ attributes: { lei, entity, registration } }: LeiRecord): Company => ({
  lei,
  name: entity.legalName.name,
  country: entity.legalAddress.country,
  number: entity.registeredAs ?? "",
  current: registration.status === "ISSUED",
});

/** Text that is not a mistyped address or LEI: those are one long run of letters and digits. */
export const isName = (s: string) => /[\p{L}\p{N}]{2}/u.test(s) && !/^(?=.*\d)[0-9A-Z]{15,}$/i.test(s.trim());

/** GLEIF reads a comma as "or", so "Gedung Konstruksi, PT" would match every PT. */
export const searchWords = (s: string) => s.replace(/[^\p{L}\p{N}&'’-]+/gu, " ").trim();

/** Asks GLEIF from the browser: public, free, no key. */
export async function findCompanies(name: string, signal?: AbortSignal): Promise<{ total: number; companies: Company[] }> {
  const query = new URLSearchParams({ "filter[entity.legalName]": searchWords(name), "page[size]": "20" });
  const r = await fetch(`https://api.gleif.org/api/v1/lei-records?${query}`, { signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const { meta, data } = (await r.json()) as { meta: { pagination: { total: number } }; data: LeiRecord[] };
  return { total: meta.pagination.total, companies: data.map(toCompany) };
}
