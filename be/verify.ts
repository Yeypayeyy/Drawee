// The verifier: reads GLEIF, signs off on the record, and keeps it current on-chain.
//
//   npm run verify -- check  <LEI>   record built from data/gleif/<LEI>.json vs what the chain holds
//   npm run verify -- evidence <LEI> <domain> [address]   does the company's own site name the address? (evidence.ts)
//   npm run verify -- bind   <LEI>   register <LEI> to the address of PAYOUT_SECRET (payout co-signs)
//   npm run verify -- bind-treasury <LEI>   deploy a two-officer treasury contract and register <LEI> to it
//   npm run verify -- refresh <LEI>  fetch GLEIF now; if the facts changed, save the file and call update_record
//
// bind and refresh need DRAWEE_VERIFIER_SECRET (and PAYOUT_SECRET for bind, OFFICER_1_SECRET and
// OFFICER_2_SECRET for bind-treasury) in be/.env; check and evidence need nothing. Contract: DRAWEE_CONTRACT or the shared one.
import { writeFileSync } from "node:fs";
import { contract } from "@stellar/stellar-sdk";
import { PASSPHRASE, RPC_URL, SHARED_CONTRACT, built, type Methods, clientFor, contractError, cosign, cosignTreasury, deployTreasury, secret, send, txUrl } from "./chain.ts";
import { checks, company, readSite } from "./evidence.ts";
import { dataFile, fetchGleif, sameFacts, snapshot, toRecord } from "./gleif.ts";

const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");

async function onChain(lei: string) {
  // Read-only: no key needed, so anyone can run `check`.
  const c = (await contract.Client.from({ contractId: SHARED_CONTRACT, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL })) as unknown as Methods;
  const v = (await c.get({ lei })).result as { status: { tag: string }; payout: string; record: Parameters<typeof sameFacts>[0] & { source_hash: Uint8Array } } | undefined;
  return v ?? null;
}

const [cmd, lei, domain, address] = process.argv.slice(2);
if (!cmd || !lei || (cmd === "evidence" && !domain)) {
  console.log("usage: npm run verify -- <check|bind|bind-treasury|refresh> <LEI>\n       npm run verify -- evidence <LEI> <domain> [address]");
  process.exit(1);
}

try {
  if (cmd === "check") {
    const r = toRecord(await snapshot(lei));
    const v = await onChain(lei);
    console.log("file :", r.legal_name, r.reg_status, new Date(Number(r.next_renewal) * 1000).toISOString().slice(0, 10), hex(r.source_hash));
    if (!v) console.log("chain: not bound");
    else {
      console.log("chain:", v.status.tag, v.payout, hex(v.record.source_hash));
      console.log(hex(v.record.source_hash) === hex(r.source_hash) ? "hash matches the committed file" : "HASH DIFFERS from the committed file");
    }
  } else if (cmd === "evidence") {
    const [gleif, site, payout] = await Promise.all([fetchGleif(lei), readSite(domain), address ?? onChain(lei).then((v) => v?.payout)]);
    const results = checks(company(gleif), site, payout);
    for (const [what, ok] of results) console.log(ok ? "yes" : "NO ", what);
    const all = results.every(([, ok]) => ok);
    console.log(all ? `${domain} speaks for ${lei} and names this address` : "not proven: do not bind on this evidence");
    if (!all) process.exitCode = 1;
  } else if (cmd === "bind") {
    const verifier = secret("DRAWEE_VERIFIER_SECRET");
    const payout = secret("PAYOUT_SECRET");
    const record = toRecord(await snapshot(lei));
    const tx = await built((await clientFor(verifier, SHARED_CONTRACT)).register({ lei, payout: payout.publicKey(), record }));
    await cosign(tx, payout);
    const s = await send(tx);
    console.log(`register ${lei} -> ${payout.publicKey()}: ${(s.result as { tag: string }).tag}\n${txUrl(s.hash)}`);
  } else if (cmd === "bind-treasury") {
    const verifier = secret("DRAWEE_VERIFIER_SECRET");
    const officers = [secret("OFFICER_1_SECRET"), secret("OFFICER_2_SECRET")];
    const record = toRecord(await snapshot(lei));
    const treasury = await deployTreasury(verifier, officers);
    console.log(`treasury ${treasury.id}\n${txUrl(treasury.hash)}`);
    const tx = await built((await clientFor(verifier, SHARED_CONTRACT)).register({ lei, payout: treasury.id, record }));
    const s = await send(await cosignTreasury(tx, treasury.id, officers));
    console.log(`register ${lei} -> ${treasury.id}: ${(s.result as { tag: string }).tag}\n${txUrl(s.hash)}`);
  } else if (cmd === "refresh") {
    const v = await onChain(lei);
    if (!v) throw new Error(`${lei} is not bound`);
    const bytes = await fetchGleif(lei);
    const r = toRecord(bytes);
    if (sameFacts(r, v.record)) {
      console.log(`${lei}: GLEIF unchanged (${r.reg_status}), nothing to do`);
    } else {
      writeFileSync(dataFile(lei), bytes);
      const tx = await built((await clientFor(secret("DRAWEE_VERIFIER_SECRET"), SHARED_CONTRACT)).update_record({ lei, record: r }));
      const s = await send(tx);
      console.log(`update_record ${lei}: ${v.record.reg_status} -> ${r.reg_status}, saved ${dataFile(lei).pathname}\n${txUrl(s.hash)}`);
    }
  } else throw new Error(`unknown command ${cmd}`);
} catch (e) {
  console.error("refused:", contractError(e));
  process.exit(1);
}
