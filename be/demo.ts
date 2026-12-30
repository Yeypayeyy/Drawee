// npm run demo: every rule of the registry, live on testnet, with a transaction hash for each step.
//
// Needs no keys and no setup: it funds fresh accounts with friendbot, deploys its own registry from the
// same wasm as the shared one (WASM_HASH), and issues a DEMO token in place of USDC so payments work
// without the Circle faucet. The GLEIF records are real, from data/gleif (fetched from api.gleif.org when missing).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  Asset, BASE_FEE, Keypair, Operation, TransactionBuilder, contract, type Transaction,
} from "@stellar/stellar-sdk";
import {
  PASSPHRASE, RPC_URL, TREASURY_WASM_HASH, WASM_HASH, built, clientFor, contractError, contractUrl, cosign, cosignTreasury, deployTreasury, invoiceHash, send,
  sendUnsigned, server, txUrl,
} from "./chain.ts";
import { snapshot, toRecord } from "./gleif.ts";

const VENDOR_LEI = "648800H9FY4X3GLNAR55"; // Osprey Shipping Limited, ISSUED
const SECOND_LEI = "926900DD8E2DBB318852"; // PT Gedung Konstruksi Indonesia, ISSUED
const OTHER_LEI = "926900B3A5F7650E3741"; // PT Perdana Lintas Samudra, ISSUED
const LAPSED_LEI = "21380038T6C2SS2YKQ90"; // Shakespeare Farms Limited, LAPSED since 1 Dec 2026
const ONE = 10_000_000n; // 1 token, 7 decimals

const proofs: [string, string][] = [];
let step = 0;
const ok = (what: string, hash?: string) => {
  console.log(`  ✓ ${++step}. ${what}${hash ? `\n       ${txUrl(hash)}` : ""}`);
  if (hash) proofs.push([what, hash]);
};
const refused = (what: string, why: string, hash?: string) => {
  console.log(`  ✗ ${++step}. ${what}: refused, ${why}${hash ? `\n       ${txUrl(hash)}` : " (simulation, nothing sent)"}`);
  if (hash) proofs.push([`${what} (refused)`, hash]);
};
/** Runs a call that must be refused and reports the contract error. Throws if it was accepted. */
async function mustRefuse(what: string, p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return refused(what, contractError(e));
  }
  throw new Error(`${what} was accepted, but the registry should refuse it`);
}

async function submit(tx: Transaction, ...signers: Keypair[]) {
  signers.forEach((k) => tx.sign(k));
  const r = await server.sendTransaction(tx);
  if (r.status === "ERROR") throw new Error(`rejected before ledger: ${r.errorResult?.result.type}`);
  const done = await server.pollTransaction(r.hash, { attempts: 30 });
  if (done.status !== "SUCCESS") throw new Error(`transaction ${r.hash} ${done.status}`);
  return r.hash;
}
const builder = async (source: Keypair) =>
  new TransactionBuilder(await server.getAccount(source.publicKey()), { fee: BASE_FEE, networkPassphrase: PASSPHRASE }).setTimeout(300);

/** Each wasm is installed on testnet once; a testnet reset wipes it, so upload the copy in be/wasm then. */
async function ensureWasm(funder: Keypair, name: "registry" | "treasury", hash: string) {
  try {
    await server.getContractWasmByHash(hash, "hex");
    return;
  } catch {}
  const wasm = readFileSync(new URL(`wasm/drawee_${name}.wasm`, import.meta.url));
  if (createHash("sha256").update(wasm).digest("hex") !== hash) throw new Error(`be/wasm/drawee_${name}.wasm differs from its hash in be/chain.ts`);
  const tx = await server.prepareTransaction((await builder(funder)).addOperation(Operation.uploadContractWasm({ wasm })).build());
  console.log(`  (${name} wasm uploaded: ${txUrl(await submit(tx, funder))})`);
}

console.log("\nDrawee demo on Stellar testnet\n✓ done   ✗ refused, as expected\n");

// 1. Accounts: one friendbot call, then the funder creates the rest and issues the DEMO token.
const funder = Keypair.random();
const fb = await fetch(`https://friendbot.stellar.org?addr=${funder.publicKey()}`);
// 400 = already funded: the key is new, so an earlier try whose answer was lost did it.
if (!fb.ok && fb.status !== 400) throw new Error(`friendbot ${fb.status}: try again in a minute`);
const [verifier, vendor, vendorNext, payer, attacker, second] = Array.from({ length: 6 }, () => Keypair.random());
const demo = new Asset("DEMO", funder.publicKey());
let b = await builder(funder);
for (const k of [verifier, vendor, vendorNext, payer, attacker, second])
  b = b.addOperation(Operation.createAccount({ destination: k.publicKey(), startingBalance: "100" }));
for (const k of [vendor, vendorNext, payer]) b = b.addOperation(Operation.changeTrust({ asset: demo, source: k.publicKey() }));
b = b.addOperation(Operation.payment({ destination: payer.publicKey(), asset: demo, amount: "100" }));
ok("Fresh accounts funded, payer holds 100 DEMO", await submit(b.build(), funder, vendor, vendorNext, payer));

const sac = await server.prepareTransaction((await builder(funder)).addOperation(Operation.createStellarAssetContract({ asset: demo })).build());
ok(`DEMO token contract ${demo.contractId(PASSPHRASE)}`, await submit(sac, funder));

// 2. Deploy the registry: verifier, token, 300 s change delay.
await ensureWasm(funder, "registry", WASM_HASH);
/** `address` is the verifier: an account, or a contract account (step 23). */
async function deployRegistry(address: string) {
  const tx = await contract.Client.deploy(
    { verifier: address, usdc: demo.contractId(PASSPHRASE), delay_secs: 300n },
    { wasmHash: WASM_HASH, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL, publicKey: verifier.publicKey(), ...contract.basicNodeSigner(verifier, PASSPHRASE) },
  );
  const sent = await tx.signAndSend();
  return { id: sent.result.options.contractId, hash: sent.sendTransactionResponse!.hash };
}
const { id, hash: deployHash } = await deployRegistry(verifier.publicKey());
ok(`Registry deployed ${id}\n       ${contractUrl(id)}`, deployHash);
const as = (k: Keypair) => clientFor(k, id);

// 3. Verifier binds the vendor's LEI from the real GLEIF record; vendor co-signs.
console.log("\nBind and pay");
const vendorRecord = toRecord(await snapshot(VENDOR_LEI));
const reg = await built((await as(verifier)).register({ lei: VENDOR_LEI, payout: vendor.publicKey(), record: vendorRecord }));
await cosign(reg, vendor);
let s = await send(reg);
ok(`register ${vendorRecord.legal_name} (${VENDOR_LEI}), source_hash ${vendorRecord.source_hash.toString("hex").slice(0, 12)}…: ${(s.result as { tag: string }).tag}`, s.hash);

const view = (await (await as(payer)).resolve({ address: vendor.publicKey() })).result as { record: { legal_name: string }; status: { tag: string } };
ok(`resolve(vendor address) → ${view.record.legal_name}, ${view.status.tag}`);

const invoice = invoiceHash("INV-2026-118");
s = await send(await built((await as(payer)).pay({ from: payer.publicKey(), lei: VENDOR_LEI, amount: ONE, invoice })));
ok(`pay(LEI, 1 DEMO, sha256("INV-2026-118") = ${Buffer.from(invoice).toString("hex").slice(0, 12)}…) → paid to ${s.result}`, s.hash);

// 4. Attacks.
console.log("\nTry to break it");
const fake = Keypair.random().publicKey();
const nobody = (await (await as(payer)).resolve({ address: fake })).result;
if (nobody) throw new Error("a random address resolved to an LEI");
refused(`resolve(address from a fake email ${fake.slice(0, 6)}…) → not verified`, "no LEI is bound to it, so a payer has no name to trust");

const otherRecord = toRecord(await snapshot(OTHER_LEI));
const selfBind = await (await as(attacker)).register({ lei: OTHER_LEI, payout: attacker.publicKey(), record: otherRecord });
const r1 = await sendUnsigned(selfBind, attacker);
refused("attacker registers an LEI to itself without the verifier", `verifier did not sign (${r1.status.toLowerCase()} on-chain)`, r1.hash);

const swap = await (await as(attacker)).request_change({ lei: VENDOR_LEI, new_payout: attacker.publicKey() });
const r2 = await sendUnsigned(swap, attacker);
refused("attacker moves the vendor's payout to itself", `owner did not sign (${r2.status.toLowerCase()} on-chain)`, r2.hash);

// 5. A genuine change waits in public, and money keeps going to the current address.
console.log("\nA real address change waits 300 s");
const change = await built((await as(vendor)).request_change({ lei: VENDOR_LEI, new_payout: vendorNext.publicKey() }));
await cosign(change, vendorNext);
s = await send(change);
ok(`request_change → new address pending until ${new Date(Number(s.result) * 1000).toISOString().slice(11, 19)} UTC`, s.hash);
await mustRefuse("finalize_change before the delay", built((await as(attacker)).finalize_change({ lei: VENDOR_LEI })));
s = await send(await built((await as(payer)).pay({ from: payer.publicKey(), lei: VENDOR_LEI, amount: ONE, invoice: undefined })));
if (s.result !== vendor.publicKey()) throw new Error("payment during the delay did not go to the current address");
ok("pay during the delay → still paid to the current address", s.hash);
s = await send(await built((await as(vendor)).cancel_change({ lei: VENDOR_LEI, by: vendor.publicKey() })));
ok("cancel_change by the current owner", s.hash);

// 6. A second claim freezes, never overwrites.
console.log("\nA second claim on a bound LEI");
const secondRecord = toRecord(await snapshot(SECOND_LEI));
const reg2 = await built((await as(verifier)).register({ lei: SECOND_LEI, payout: second.publicKey(), record: secondRecord }));
await cosign(reg2, second);
s = await send(reg2);
ok(`register ${secondRecord.legal_name} to its owner: ${(s.result as { tag: string }).tag}`, s.hash);
const claim = await built((await as(verifier)).register({ lei: SECOND_LEI, payout: attacker.publicKey(), record: secondRecord }));
await cosign(claim, attacker);
s = await send(claim);
if ((s.result as { tag: string }).tag !== "Frozen") throw new Error("a second claim did not freeze the LEI");
ok("second address claims it, even with the verifier's signature → LEI Frozen, not overwritten", s.hash);
await mustRefuse("pay a frozen LEI", built((await as(payer)).pay({ from: payer.publicKey(), lei: SECOND_LEI, amount: ONE, invoice: undefined })));
s = await send(await built((await as(verifier)).unfreeze({ lei: SECOND_LEI, keep: second.publicKey() })));
ok("verifier unfreezes it for the original owner", s.hash);

// 7. A company that did not renew with GLEIF cannot be bound.
console.log("\nA company that did not renew");
const lapsed = toRecord(await snapshot(LAPSED_LEI));
await mustRefuse(
  `register ${lapsed.legal_name}, GLEIF status ${lapsed.reg_status}`,
  built((await as(verifier)).register({ lei: LAPSED_LEI, payout: attacker.publicKey(), record: lapsed })),
);

// 8. The payout can be a contract account, which has no home domain field to say whose it is.
console.log("\nA company treasury that is a contract (C...) with two officers");
await ensureWasm(funder, "treasury", TREASURY_WASM_HASH);
const officers = [Keypair.random(), Keypair.random()];
const treasury = await deployTreasury(funder, officers);
ok(`Treasury deployed ${treasury.id}`, treasury.hash);
const bindTreasury = async () => built((await as(verifier)).register({ lei: OTHER_LEI, payout: treasury.id, record: otherRecord }));
/** One of two signatures is refused by the contract account itself, not by the registry. */
async function mustNeedBoth(what: string, why: string, p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    if (!/Error\(Auth, InvalidAction\)/.test(String(e))) throw e;
    return refused(what, why);
  }
  throw new Error(`${what} was accepted with one signature`);
}
await mustNeedBoth(
  "bind it with one officer's signature",
  "the treasury contract wants both officers",
  cosignTreasury(await bindTreasury(), treasury.id, officers.slice(0, 1)),
);
s = await send(await cosignTreasury(await bindTreasury(), treasury.id, officers));
ok(`bind it with both officers: ${otherRecord.legal_name} ${(s.result as { tag: string }).tag}`, s.hash);
s = await send(await built((await as(payer)).pay({ from: payer.publicKey(), lei: OTHER_LEI, amount: ONE, invoice: undefined })));
if (s.result !== treasury.id) throw new Error("payment did not reach the treasury");
ok("pay(LEI, 1 DEMO) → paid to the treasury contract", s.hash);

// 9. The verifier can be a contract account too, so one stolen verifier key cannot bind or freeze a company.
console.log("\nA second registry, whose verifier is two signers");
const signers = [Keypair.random(), Keypair.random()];
const quorum = await deployTreasury(funder, signers);
const strict = await deployRegistry(quorum.id);
ok(`Registry deployed ${strict.id}, verifier ${quorum.id}`, strict.hash);
// The vendor sends it, so its own signature is already there.
const bindStrict = async () =>
  built((await clientFor(vendor, strict.id)).register({ lei: VENDOR_LEI, payout: vendor.publicKey(), record: vendorRecord }));
await mustNeedBoth(
  "register with one verifier key",
  "the verifier contract wants both signers",
  cosignTreasury(await bindStrict(), quorum.id, signers.slice(0, 1)),
);
s = await send(await cosignTreasury(await bindStrict(), quorum.id, signers));
ok(`register with both: ${vendorRecord.legal_name} ${(s.result as { tag: string }).tag}`, s.hash);

console.log(`\nDone: ${step} steps, ${proofs.length} transactions. Registry ${id}\n`);
