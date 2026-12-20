// Reads GLEIF (public API, no key) and turns a record into the `Record` the registry stores.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const dataFile = (lei: string) => new URL(`./data/gleif/${lei}.json`, import.meta.url);

/** The raw API response bytes: the hash on-chain is computed from exactly these bytes. */
export async function fetchGleif(lei: string): Promise<Buffer> {
  const r = await fetch(`https://api.gleif.org/api/v1/lei-records/${lei}`);
  if (!r.ok) throw new Error(`GLEIF ${r.status} for ${lei}`);
  return Buffer.from(await r.arrayBuffer());
}

/** The committed copy if there is one, else a fresh fetch that is saved as is. */
export async function snapshot(lei: string): Promise<Buffer> {
  if (existsSync(dataFile(lei))) return readFileSync(dataFile(lei));
  const bytes = await fetchGleif(lei);
  writeFileSync(dataFile(lei), bytes);
  return bytes;
}

export type Record = {
  legal_name: string;
  registered_as: string;
  reg_status: string;
  next_renewal: bigint;
  source_hash: Buffer;
};

/** Accepts both the full API response and the bare `data` object (the older files in data/gleif). */
export function toRecord(bytes: Buffer): Record {
  const j = JSON.parse(bytes.toString("utf8"));
  const a = (j.data ?? j).attributes;
  return {
    legal_name: a.entity.legalName.name,
    registered_as: a.entity.registeredAs ?? "",
    reg_status: a.registration.status,
    next_renewal: BigInt(Math.floor(Date.parse(a.registration.nextRenewalDate) / 1000)),
    source_hash: createHash("sha256").update(bytes).digest(),
  };
}

/** Same GLEIF facts, ignoring the hash (the API response carries a daily publish date). */
export const sameFacts = (a: Omit<Record, "source_hash">, b: Omit<Record, "source_hash">) =>
  a.legal_name === b.legal_name &&
  a.registered_as === b.registered_as &&
  a.reg_status === b.reg_status &&
  a.next_renewal === b.next_renewal;
