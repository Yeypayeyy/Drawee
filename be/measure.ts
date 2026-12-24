// How many addresses that receive USDC on Stellar mainnet say who they are?
//
//   npm run measure     read-only, no key, about a minute
//
// Takes USDC transfers from 8 windows over the last week, 20 hours apart so they fall at different times of day, then looks up every distinct receiving account's
// `home_domain` (the only identity field an account has) and whether that domain's stellar.toml lists the account back.
import { Asset, Keypair, Networks, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";

const server = new rpc.Server(process.env.MAINNET_RPC_URL ?? "https://mainnet.sorobanrpc.com");
const USDC = new Asset("USDC", "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN").contractId(Networks.PUBLIC);
const WINDOWS = 8;
const GAP_LEDGERS = 14_400; // 20 hours; the RPC keeps about 7 days of events
const PER_WINDOW = Number(process.argv[2] ?? 1000); // transfers read per window

const { sequence: latest } = await server.getLatestLedger();
const topic = xdr.ScVal.scvSymbol("transfer").toXDR("base64");
const windows = await Promise.all(
  Array.from({ length: WINDOWS }, async (_, i) => {
    const startLedger = latest - 1_000 - i * GAP_LEDGERS;
    const { events } = await server.getEvents({
      startLedger,
      filters: [{ type: "contract", contractIds: [USDC], topics: [[topic, "*", "*", "**"]] }],
      limit: PER_WINDOW,
    });
    return events;
  }),
);

const to = new Set(windows.flat().map((e) => String(scValToNative(e.topic[2]))));
const accounts = [...to].filter((a) => a.startsWith("G"));
const contracts = [...to].filter((a) => a.startsWith("C"));

const domains = new Map<string, string>();
let found = 0;
const batches = Array.from({ length: Math.ceil(accounts.length / 200) }, (_, i) => accounts.slice(i * 200, i * 200 + 200));
await Promise.all(
  batches.map(async (b) => {
    const keys = b.map((a) => xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(a).xdrAccountId() })));
    const owner = new Map(keys.map((k, i) => [k.toXDR("base64"), b[i]]));
    for (const { key, val } of (await server.getLedgerEntries(...keys)).entries) {
      if (val.type !== "account") continue;
      found++;
      const d = Buffer.from(val.account.homeDomain.bytes).toString("utf8");
      if (d) domains.set(owner.get(key.toXDR("base64"))!, d);
    }
  }),
);

const tomls = new Map(
  await Promise.all(
    [...new Set(domains.values())].map(async (d) => {
      const text = await fetch(`https://${d}/.well-known/stellar.toml`, { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.text() : ""), () => "");
      return [d, text] as const;
    }),
  ),
);
const listed = [...domains].filter(([a, d]) => tomls.get(d)!.includes(a));
const pct = (n: number) => `${((100 * n) / found).toFixed(1)}%`;
const count: Record<string, number> = {};
for (const d of domains.values()) count[d] = (count[d] ?? 0) + 1;

for (const w of windows) console.log(`${w[0]?.ledgerClosedAt} to ${w.at(-1)?.ledgerClosedAt}  ${w.length} transfers`);
console.log(`\nDistinct receivers: ${to.size} (${accounts.length} accounts, ${contracts.length} contracts, which cannot have a home domain, ${to.size - accounts.length - contracts.length} other)`);
console.log(`Accounts read:                       ${found}`);
console.log(`  with a home_domain:                ${domains.size} (${pct(domains.size)})`);
console.log(`  listed back by that domain's toml: ${listed.length} (${pct(listed.length)})`);
console.log("Domains:", Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([d, n]) => `${d} ${n}`).join(", "));
