# Drawee

**Check the company, not the address.** Before you pay a company in USDC on Stellar, whether a $5 subscription or a $50,000
invoice, Drawee shows the verified legal company behind the address, and that address cannot be swapped quietly.

**Live app (testnet, no wallet or keys needed):** https://drawee-weld.vercel.app

**Try it in a minute**

1. Open [/app](https://drawee-weld.vercel.app/app) and click "The one from the email". The cheque is stamped "Not registered" and there is no pay button.
2. Click "The vendor's address". It names OSPREY SHIPPING LIMITED. Press "Pay from the demo account": 0.1 testnet USDC goes to the bound
   address, with a link to the transaction.
3. On the [home page](https://drawee-weld.vercel.app/#break), under "Try to break it", press "Swap it". The attacker's transaction fails on-chain because the owner did not sign.

The shared demo account is limited to about 5 payments an hour and 20 actions per 10 minutes per network; `npm run demo` has no limit.

A Stellar address is just a string. When a "we changed our wallet" email arrives (business email compromise), the payer has no way
to see who owns the new address. The FBI counted 24,768 such complaints and $3.05 billion in losses in 2025, across all payment types
([IC3 2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)). Banks solved this with Confirmation of Payee (UK) and verification of payee (EU Regulation
2024/886, Art. 5c). Stablecoin payments have no standard equivalent. Drawee is that check, enforced by a Soroban contract, with identity
taken from the public LEI register (GLEIF).

**We measured the gap on Stellar mainnet.** The only identity an account carries is its `home_domain`. Of 1,178 distinct accounts that
received USDC in 8 short windows between 18 and 24 Dec 2026 (8,000 transfers), 51 (4.3%) had one, and 37 of those just name the
LOBSTR wallet. Only 2 were listed back by that domain's `stellar.toml`. Most receivers are probably people, not vendors, so this shows
what a payer can see about an address, not how many companies are missing. Rerun it with `npm --prefix be install`, then
`npm --prefix be run measure` (no key, under a minute; it reads the latest week, so numbers will differ).

**Users:** anyone who pays companies in USDC: finance staff with vendor invoices, people and teams with subscriptions, and AI agents,
which can call `pay(lei)` instead of copying an address (no agent is included here; `be/demo.ts` makes the same call from a script). The payer needs only a wallet; the payee needs an LEI, so this is not for paying friends or
shops without one.

**Any amount, any industry.** The contract sets no minimum, and payments are never delayed: only a change of payout address waits. The payee can be any company with an LEI: a factory, an agency, a software vendor. The demo uses a shipping
company, Osprey Shipping, only as one concrete example; nothing in the contract is specific to shipping.

> Testnet only. The demo bindings are **testnet bindings made by this project, not addresses owned by these companies.**

## Where to check each criterion

| Criterion | Check it here |
|---|---|
| Working product | `npm run demo` prints a testnet link per step; the [live app](https://drawee-weld.vercel.app) needs no wallet; [transactions](#proof-on-testnet) |
| Innovation | An LEI bound to a Stellar address by contract, with a public change delay, a freeze on a second claim, and automatic lapse. It also works for contract (C...) addresses, which `stellar.toml` cannot identify: [how it works](#how-it-works), [`lib.rs`](sc/contracts/registry/src/lib.rs) |
| Market fit | The problem, its size, our mainnet measurement (`npm --prefix be run measure`) and the users above; the open questions (authority, LEI coverage) are answered in the [FAQ](#faq) |
| Code quality | A registry contract with 19 unit tests ([`test.rs`](sc/contracts/registry/src/test.rs)), a small example treasury with 5, [CI](.github/workflows/ci.yml) (contract tests and wasm build, the evidence and rate-limit tests, the web build), and [what is not done](#what-is-not-done-and-what-is-simulated) |

## Run it

Node 22.18+ (it runs the TypeScript in `be/` directly).

```sh
npm run demo     # every rule, live on testnet, prints a stellar.expert link per step. Needs no keys. About 2-3 minutes.
npm run dev      # the web app on http://localhost:3000 (fe/), reading the shared registry. See the note below.
npm test         # contract unit tests (Rust, needs the Stellar toolchain)
```

In a fresh clone the web app checks addresses and pays from your own wallet. The "Try to break it" attacks and the demo account need
this project's testnet keys (`fe/.env.example`), so without them they say "Not run"; `npm run demo` runs the first three
attacks with no keys, and `npm --prefix be run verify -- check 648810HE41ESD87U4P30` shows the fourth company as `Lapsed`.

`npm run demo` funds fresh accounts with friendbot, deploys its own registry from the same wasm as the shared one, issues a DEMO
token in place of USDC (so no Circle faucet is needed), then runs:

| # | Step | Expected |
|---|---|---|
| 1-3 | Fund accounts, issue the DEMO token, deploy the registry | contract links |
| 4 | Verifier binds Osprey Shipping's LEI from its real GLEIF record, vendor co-signs | `Bound` |
| 5 | `resolve(vendor address)` | company name, `Verified` |
| 6 | `pay(lei, 1)` | paid to the bound address |
| 7 | `resolve` an address from a fake email | nothing bound: not verified |
| 8 | Attacker registers an LEI to itself without the verifier | fails on-chain (missing signature) |
| 9 | Attacker moves the vendor's payout to itself | fails on-chain (owner did not sign) |
| 10 | Real address change, both addresses sign | pending for 300 s |
| 11 | `finalize_change` before the delay | `#9 DelayNotOver` |
| 12 | Pay during the delay | still paid to the current address |
| 13 | Current owner cancels the change | cancelled |
| 14 | Bind a second company, PT Gedung Konstruksi Indonesia | `Bound` |
| 15 | Second address claims that LEI, even with the verifier's signature | `Frozen`, not overwritten |
| 16 | Pay the frozen LEI | `#5 Frozen` |
| 17 | Verifier unfreezes for the original owner | payable again |
| 18 | Register a company whose GLEIF status is LAPSED | `#4 NotIssued` |
| 19 | Deploy a company treasury: a contract account (C...) with two officers | contract address |
| 20 | Bind it with one officer's signature | refused by the treasury contract |
| 21 | Bind it with both officers' signatures | `Bound` |
| 22 | `pay(lei, 1)` | paid to the treasury contract |

Refusals that a contract check catches (11, 16, 18, 20) are shown from simulation, as a wallet would see them; nothing is sent.
Refusals for missing signatures (8, 9) are sent, so they have a failed transaction hash.

## How it works

```
sc/   Soroban registry contract (Rust): sc/contracts/registry/src/lib.rs, 19 unit tests in src/test.rs
      Example contract account for a payee: sc/contracts/treasury/src/lib.rs, 5 unit tests
be/   verifier (verify.ts), demo script (demo.ts), mainnet measurement (measure.ts), real GLEIF records (data/gleif/*.json)
fe/   Next.js app: landing, /app (paste an address, then pay), "Try to break it" attacks (server keys in fe/.env.local)
```

The registry binds one LEI to one payout address:

- **Bind** needs two signatures in one transaction: the verifier (who read the GLEIF record) and the payout address (proves control).
  The record stores `source_hash` = sha256 of the GLEIF JSON the verifier read, so anyone can recheck it. The LEI's ISO 17442
  check digits are verified in the contract.
- **Change** of payout address: old and new address both sign, then a public delay (minimum enforced in the contract: 300 s;
  production would be 72 h). The old address or the verifier can cancel. Money keeps going to the old address until it is finalized.
- **Second claim** on a bound LEI freezes it instead of overwriting. A frozen LEI cannot be paid. The verifier can lift the freeze,
  but moving the LEI to another address still waits the same delay, so **even the verifier cannot redirect payments without a
  public, cancellable window** (test `unfreeze_to_other_address_still_waits_and_can_be_cancelled`).
- **Lapse:** verification is lost when ledger time passes the record's `nextRenewalDate` or the GLEIF status is not ISSUED.
  LAPSED means the LEI fee was not renewed, not fraud: the app says "company data not renewed at GLEIF, check another way".
- **`pay(from, lei, amount)`** sends USDC only to the bound, current, unfrozen, unlapsed address.

The verifier (`be/verify.ts`) reads `https://api.gleif.org/api/v1/lei-records/<LEI>` (public, no key), saves the bytes as they came
to `be/data/gleif/<LEI>.json`, and signs `register` or `update_record`. `npm --prefix be run verify -- refresh <LEI>` refetches GLEIF
and calls `update_record` when the status, renewal date, name or registration number changed.

## Proof on testnet

Shared registry (used by the web app, real Circle testnet USDC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`):
[`CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY)

| What | Transaction |
|---|---|
| Registry deployed (wasm sha256 `9a834e5e…bbf32d`) | [5ec39821…](https://stellar.expert/explorer/testnet/tx/5ec3982151a9c17b8e2ca8eb379837d7f98ab91fc7d02f650c53e744c749daf5) |
| Bind Osprey Shipping Limited (648800H9FY4X3GLNAR55), vendor in the app | [c8613e14…](https://stellar.expert/explorer/testnet/tx/c8613e14adcdb5df02ff84837f255b05eb08284d95de7c14666f73ba08c04643) |
| Pay Osprey 1 USDC by LEI from `/app` (demo account) | [5ea1dcf0…](https://stellar.expert/explorer/testnet/tx/5ea1dcf0683c376c41666e9d96be60337604d90baa66375e60a51dabfb7bab81) |
| Pay Osprey 1 USDC by LEI from `/app`, signed by a user's own wallet (Varial browser extension, formerly Freighter) | [d149d2a0…](https://stellar.expert/explorer/testnet/tx/d149d2a04c567d652a752a5a42cbf5ec09d44bb5c66c8a63d2c24b7e2fdccfac) |
| Pay Osprey 0.1 USDC by LEI from `/app` on a phone, signed in the Varial mobile app over WalletConnect | [3c46e95b…](https://stellar.expert/explorer/testnet/tx/3c46e95bded6e4bdd56b63aa63be6afd6852f817451edbc7d18b9236f3d1624b) |
| Bind PT Perdana Lintas Samudra (926900B3A5F7650E3741), keeps a change pending | [55e1b4fa…](https://stellar.expert/explorer/testnet/tx/55e1b4fa99cfc14ff87d182c7e2e5ae799b438d107c4db320683f25deef97d57) |
| Bind PT Gedung Konstruksi Indonesia (926900DD8E2DBB318852), "claim twice" tile | [af87c6be…](https://stellar.expert/explorer/testnet/tx/af87c6be13f68731c502d17f960d24e4cbe821db03e3a919b38acda439bc0341) |
| Second claim on it → `Frozen` | [361e6a4a…](https://stellar.expert/explorer/testnet/tx/361e6a4aff9dbf898ce48fcedc17577c8cb0e9708300142678da6c9e1eb8c8b4) |
| Attacker swaps Osprey's payout without the owner → failed | [4b5edfb8…](https://stellar.expert/explorer/testnet/tx/4b5edfb8cc7b255e3b6ef33999f21c36f63f7a4b03bd2233c31e10e3215f23e5) |
| Bind NORBA SERVICES LTD (648810HE41ESD87U4P30) while ISSUED, renewal due 21 Dec 2026 | [743132d5…](https://stellar.expert/explorer/testnet/tx/743132d517979deec4d54ad6eec1adac94551e6aff057232bc59a0e79e33ba04) |
| GLEIF marked Norba LAPSED: verifier records it with `update_record` (24 Dec 2026) | [4255ce21…](https://stellar.expert/explorer/testnet/tx/4255ce21c4ea6e343b90bbe847adb87cec26bf9b7d2787f10be248912d714a3b) |
| Bind ETMABOUTIQUE LTD (6488GZG3U07ME549F175), spare: also bound while ISSUED, renewal due 21 Dec 2026 | [1f91c79c…](https://stellar.expert/explorer/testnet/tx/1f91c79cfece708e94909451f7fe091eba022dc44693dfb382163e4e72f4eeb3) |
| Bind SPACE RACE PROJECT LIMITED (98450054Q403C4011474), spare: also bound while ISSUED, renewal due 21 Dec 2026 | [10a2f629…](https://stellar.expert/explorer/testnet/tx/10a2f629eb4537d68b758b24bb5d57a46551d5dfe8ce6f02e6f509909e389307) |
| Deploy a two-officer treasury contract, [`CCNAAIYE…`](https://stellar.expert/explorer/testnet/contract/CCNAAIYEQWFTC5GYTRBZS6KBVV3DJQ7YBNN4QMJUPQKON4OIGK57DHQZ) (wasm sha256 `08a8b9ce…91ed8e`) | [ee748712…](https://stellar.expert/explorer/testnet/tx/ee748712d4c54c7f2a87f382979f2166302d19f20f136a0d582e28f876da5177) |
| Bind PT Arfadia Digital Indonesia (984500D3BAB6EC508B98) to that contract, signed by both officers | [4f0645ee…](https://stellar.expert/explorer/testnet/tx/4f0645ee0904aba4b07e0d4228752840977bef3a5246cc3955b9d73fbffa9b10) |
| Pay it 0.1 USDC by LEI, received by the contract | [c693c9c2…](https://stellar.expert/explorer/testnet/tx/c693c9c276063500340b013d4c4875aaaef319928481568cdf79c85fa6635f68) |
| Bind PT Soci Mas (9845001C4E7DD5D2EA27), for one full payout change (keys are this project's) | [7a4920be…](https://stellar.expert/explorer/testnet/tx/7a4920be2cf3b64396f86f7689f298483e482d67be2aa550752617f21ce7fe17) |
| Ask to change its payout, signed by the old and the new address | [27e5eba7…](https://stellar.expert/explorer/testnet/tx/27e5eba7222e2d914fd896403e15cc90c174ff67807ca5151e5ae94fc73e3dc5) |
| Pay it during the delay → the old address still receives | [3a5b1043…](https://stellar.expert/explorer/testnet/tx/3a5b10437f9f237c3bca0d5655837e0fabe29393edd631bef4e53f0b0ceddc2e) |
| `finalize_change` after the 300 s delay | [24b3cb32…](https://stellar.expert/explorer/testnet/tx/24b3cb3292200a56a7362275dcc6212bd8e6479679d11464204fb4773b750f89) |
| Pay it again → the new address receives, with no change on the payer's side | [0c71cb99…](https://stellar.expert/explorer/testnet/tx/0c71cb993ffb9948cf7400c4b634fc898a3bd7254dc74fc880baf7307c77f3af) |

**Recheck it yourself**

```sh
npm --prefix be install
npm --prefix be run verify -- check 648800H9FY4X3GLNAR55   # hashes the committed GLEIF file, compares with the chain. No key needed.
npm --prefix be run verify -- evidence LBQ3CAGQB6M55WHL3G85 www.paypal.com GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E   # does PayPal's own site name our address? It must say no (exit 1). No key needed.
cd sc && stellar contract build && sha256sum target/wasm32v1-none/release/drawee_registry.wasm   # 9a834e5e…bbf32d
```

## What is not done, and what is simulated

- **Testnet only**, no real money. `npm run demo` pays with a DEMO token it issues itself; the web app uses Circle's testnet USDC.
- **One verifier**, run by this project. A production registry needs several independent verifiers (quorum). Deliberate limit.
  Its key is fixed at deploy, with no rotation, and the contract has no upgrade function.
- **A dishonest first owner can block the way out.** If a wrong address was bound first, or a payout key is stolen, a second claim
  freezes the LEI and payments stop. But `unfreeze` towards the real address lifts the freeze at once and starts a normal change: until
  it is finalized the old address is paid again, and it can cancel. So while someone hostile holds that address, the verifier's only safe
  choice is to keep the LEI frozen. That is the price of not letting one verifier key redirect money. A next version should keep the LEI
  frozen until the change is final, and let a quorum of verifiers overrule the old address. A key that is only lost does not
  have this problem: nobody is there to cancel.
- **Not proof that the signer represents the company.** The demo addresses are this project's keys, not the companies', and the
  contract cannot tell: it trusts the verifier. `verify -- evidence <LEI> <domain>` is a first check a verifier can run before
  binding. It passes only if the company's site has an Extended Validation certificate whose registration number, country and name
  match GLEIF, and the site's `stellar.toml` lists the payout address. The certificate authority must verify the
  signer's authority before issuing one ([EV Guidelines](https://cabforum.org/working-groups/server/extended-validation/documents/CA-Browser-Forum-EV-Guidelines-2.0.4.pdf), 3.2.2.8).
  Its limits: `bind` does not require it, because our demo companies would fail it; we found no company that passes all five checks
  today (PayPal, DBS, Barclays and DigiCert pass the four identity checks, so the full pass is covered only by `be/evidence.test.ts`);
  many companies have no such certificate; it proves control of the site, not a board decision; it does not check revocation.
- **Lapsed on the shared registry:** the three UK companies above were bound with their real, current ISSUED records, a few days
  before their renewal date (21 Dec 2026). Once ledger time passed it, the contract reported `Lapsed` by itself, with no transaction
  from us. GLEIF has since marked all three LAPSED; `verify -- refresh` recorded that for Norba only, so the two spares still show
  the lapse by ledger time alone. Norba's file in `be/data/gleif` is now the LAPSED record; the ISSUED one it was bound with is in
  the git history. We did not fabricate an earlier ISSUED snapshot for an already-lapsed company.
- **Not built:** national registries (Indonesia's AHU/OSS sit behind a CAPTCHA or login), fuzzy
  name matching, mainnet, alerts to
  the owner when a change is requested (it is an on-chain event, and the app shows it to anyone who looks up the address).
- **The treasury contract is an example**, not a product: its officers are fixed at deploy, with no key rotation or recovery. Both demo
  officers are this project's keys.
- The change delay is 300 s on testnet so the demo can show it; production would use 72 h.

## FAQ

**What stops someone from binding a company that is not theirs?** In this demo, only the verifier, and it checks the public record, not
the person. A verifier can ask for the company's own word first (`verify -- evidence`, above). In production it should be a party that already checks authority: the LEI issuer, or one that accepts a
[vLEI](https://www.gleif.org/en/vlei/introducing-the-verifiable-lei-vlei) role credential, which is issued after the person's identity and
role are verified. If a wrong address does get bound first, the real company's claim (also signed by the verifier) freezes the LEI, so
payments stop. This version can keep the LEI frozen, but cannot force it over to the real company if the wrong owner keeps cancelling
([limits](#what-is-not-done-and-what-is-simulated)).

**Why LEI and not only `stellar.toml`?** On its own, a toml file is written by the address owner, has no history, and a contract address (C...)
cannot have a home domain. An LEI is issued by an accredited issuer, has a renewal date, and links to the national registration number.

**Can a company be paid at a contract address?** Yes, and nothing in the registry is special for it. The demo treasury
([`treasury/src/lib.rs`](sc/contracts/treasury/src/lib.rs)) needs two officers to sign, so one stolen key cannot bind it or move its payout.

**How is this different from payeecheck?** payeecheck builds an off-chain directory from `stellar.toml`. Drawee keeps the binding,
the change delay and the freeze in a Soroban contract, with the legal identity from GLEIF.

**LEI coverage is small.** It is a global starting point that already carries national registration numbers; national registries can
plug in as more verifiers where their data is open.

**Is this KYC?** No. It matches public company data to an address, the way bank payee checks match a name to an account.

**When was it built?** All code in this repo was written from 19 Dec 2026, for Stellar Hacks: Full Orbit. The idea and early research
come from the author's own Stellar Instaward proposal, drafted in November 2026 and never submitted; it had no code.

## License

Code: MIT. GLEIF data in `be/data/gleif`: CC0, from [GLEIF](https://www.gleif.org/en/lei-data/gleif-api).
