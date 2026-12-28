import { contract, hash } from "@stellar/stellar-sdk";

export const CONTRACT_ID =
  process.env.NEXT_PUBLIC_DRAWEE_CONTRACT ?? "CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = "Test SDF Network ; September 2015";
export const USDC_DECIMALS = 7;
export const DEPLOY_TX = "a41dd29f61e26916eb0b50329f8e77aac186c5c162a2d9288d865df522f1064d";
export const FIRST_BIND_TX = "f0d867ab5a966823a80d83a26c0d16a30e5762736344de2db3d89f986aae6d92";

export const REPO_URL = "https://github.com/Yeypayeyy/Drawee";

export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const contractUrl = `https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`;
export const short = (s: string, a = 4, b = 4) => (s.length > a + b + 1 ? `${s.slice(0, a)}…${s.slice(-b)}` : s);

export type Status = "Verified" | "Lapsed" | "Frozen";
export type View = {
  lei: string;
  payout: string;
  status: Status;
  legalName: string;
  registeredAs: string;
  regStatus: string;
  nextRenewal: Date;
  sourceHash: string;
  pendingPayout: string | null;
  readyAt: Date | null;
};

/** Contract error codes, same order as `Error` in sc/contracts/registry/src/lib.rs. */
export const ERRORS: Record<number, string> = {
  1: "DelayTooShort",
  2: "NotBound",
  3: "AddressInUse",
  4: "NotIssued",
  5: "Frozen",
  6: "Lapsed",
  7: "NoPendingChange",
  8: "ChangeAlreadyPending",
  9: "DelayNotOver",
  10: "NotAllowed",
  11: "BadAmount",
  12: "BadLei",
  13: "NotFrozen",
};

/** Pulls "#5 Frozen" out of a simulation or submission error. */
export function contractError(e: unknown): string {
  const m = String((e as Error)?.message ?? e).match(/Error\(Contract, #(\d+)\)/);
  return m ? `#${m[1]} ${ERRORS[+m[1]] ?? "unknown"}` : String((e as Error)?.message ?? e).slice(0, 200);
}

/** `pay` itself only fails with these codes; any other code comes from the USDC token (no balance, no trustline). */
export function payError(e: unknown): string {
  if (/Account not found/.test(String(e)))
    return "this wallet is not active on testnet yet. Switch Varial (formerly Freighter) to Testnet, fund it with Friendbot, then add testnet USDC.";
  const m = String((e as Error)?.message ?? e).match(/Error\(Contract, #(\d+)\)/);
  return m && ![2, 5, 6, 11].includes(+m[1])
    ? `USDC token refused (#${m[1]}): the payer has no USDC balance or no trustline`
    : contractError(e);
}

let client: Promise<contract.Client> | undefined;
/** Read-only client: the spec is fetched from the deployed wasm, so no generated bindings to keep in sync. */
export const registry = () =>
  (client ??= contract.Client.from({ contractId: CONTRACT_ID, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL }).catch((e) => {
    client = undefined; // A dropped connection must not stick: the next lookup connects again.
    throw e;
  }));

type RawView = {
  lei: string;
  payout: string;
  status: { tag: Status };
  pending_payout?: string | null;
  ready_at: bigint;
  record: { legal_name: string; registered_as: string; reg_status: string; next_renewal: bigint; source_hash: Uint8Array };
};

const toView = (r: RawView | null | undefined): View | null =>
  r
    ? {
        lei: r.lei,
        payout: r.payout,
        status: r.status.tag,
        legalName: r.record.legal_name,
        registeredAs: r.record.registered_as,
        regStatus: r.record.reg_status,
        nextRenewal: new Date(Number(r.record.next_renewal) * 1000),
        sourceHash: Array.from(r.record.source_hash, (b) => b.toString(16).padStart(2, "0")).join(""),
        pendingPayout: r.pending_payout ?? null,
        readyAt: r.ready_at ? new Date(Number(r.ready_at) * 1000) : null,
      }
    : null;

// The client's methods are generated from the on-chain spec, so they are untyped here.
type Methods = Record<string, (args: object) => Promise<{ result: unknown }>>;

async function read(method: "resolve" | "get", args: object, tries = 3): Promise<View | null> {
  try {
    const c = (await registry()) as unknown as Methods;
    return toView((await c[method](args)).result as RawView | null);
  } catch (e) {
    if (tries <= 1) throw e;
    await new Promise((r) => setTimeout(r, 800));
    return read(method, args, tries - 1); // Read-only, so asking again is safe.
  }
}

export const resolve = (address: string) => read("resolve", { address });
export const getLei = (lei: string) => read("get", { lei });

/** 20 characters with valid ISO 17442 check digits (letters count as 10 to 35, mod 97). The contract does the same sum, but
 *  does not insist that the last two are digits; a real LEI always ends in two. */
export const isLei = (s: string) =>
  /^[0-9A-Z]{18}[0-9]{2}$/.test(s) && BigInt(s.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))) % 97n === 1n;

/** What `pay` publishes for an invoice number: its sha256, or nothing when the field is empty. */
export const invoiceHash = (number: string) => (number.trim() ? hash(number.trim()) : undefined);

/** Anything but a plain amount with at most 7 decimals is 0, which nothing accepts as a payment: "-0.5" must not become 0.5. */
export const toUnits = (usdc: string) => {
  if (!/^\d*\.?\d{0,7}$/.test(usdc.trim())) return 0n;
  const [i, f = ""] = usdc.trim().split(".");
  return BigInt(i || "0") * 10n ** BigInt(USDC_DECIMALS) + BigInt((f + "0".repeat(USDC_DECIMALS)).slice(0, USDC_DECIMALS));
};
