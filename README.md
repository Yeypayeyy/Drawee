# Drawee

**Which company is behind this Stellar address?** Drawee is a public Soroban registry that answers that, even for an address you have never
paid. It binds a company's LEI, its ID number in a public worldwide register, to one payout address. So when an email says "we changed our wallet,
please pay here", a finance team pays the company, not the address: the contract sends the USDC only to the bound address, and that address
cannot be swapped quietly.

**Live app (testnet, no wallet or keys needed):** https://drawee-weld.vercel.app

**Demo video (94 seconds):** https://youtu.be/g1MyZGp8fB4

**Contract (testnet):** [`CAJCKFSP…L4AD7S`](https://stellar.expert/explorer/testnet/contract/CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S), [19 transactions](PROOF.md). `npm run demo` runs every rule with no keys.

![The app: the address from the email is not registered, so there is no pay button](docs/app.png)

**Try it in a minute**

1. Open [/app](https://drawee-weld.vercel.app/app). An email asks you to pay a vendor at a new address. Press "Use this address": it is
   "Not registered" and there is no pay button.
2. Press "Use the LEI from your contract". It names OSPREY SHIPPING LIMITED. Press "Pay from the demo account": 0.1 testnet USDC goes to
   the bound address, with a link to the transaction.
3. Press "Swap the address" to move the company's payout to the scammer's address. The transaction fails on-chain because the owner did not sign.
   Three more attacks are on the [home page](https://drawee-weld.vercel.app/#break), and `npm run demo` makes eight bad moves that the contracts
   stop (steps 8, 9, 11, 15, 16, 18, 20 and 24 [below](#how-to-run)).
4. Below the form, press "Check a list", then "Check the list". It compares a sample vendor list with the registry, line by line: 2 of 5 match, and the
   scammer's address saved for Osprey is flagged. Paste your own list or open a CSV file.

The shared demo account is limited to about 5 payments an hour and 20 actions per 10 minutes per network; `npm run demo` has no limit.

A Stellar address is just a string. When such an email arrives (business email compromise), the payer has no way to see who owns the
new address. The FBI counted 24,768 such complaints and $3.05 billion in losses in 2025, across all payment types
([IC3 2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)). Banks solved this with Confirmation of Payee (UK) and verification of payee (EU Regulation
2024/886, Art. 5c). Stablecoin payments to companies have no standard equivalent ([what about Mastercard Crypto Credential?](#faq)). Drawee is that check, enforced by a Soroban contract, with identity
taken from the public LEI register (GLEIF).

**We measured the gap on Stellar mainnet.** The only identity an account carries is its `home_domain`. Of 1,178 distinct accounts that
received USDC in 8 short windows between 18 and 24 Dec 2026 (8,000 transfers), 51 (4.3%) had one, and 37 of those just name the
LOBSTR wallet. Only 2 were listed back by that domain's `stellar.toml`. Most receivers are probably people, not vendors, so this shows
what a payer can see about an address, not how many companies are missing. Rerun it with `npm --prefix be install`, then
`npm --prefix be run measure` (no key, under a minute; it reads the latest week, so numbers will differ).

**Why now.** EU law already names the LEI for crypto payments. The payer's provider must pass on the payee's LEI, or an equivalent official
identifier, when the payer gives one and the message has a field for it
([Regulation (EU) 2023/1113](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1113), Art. 14(2)(d)). That says who is meant
to be paid, not whether the address is theirs. Drawee adds that link. Businesses can also pay on this network now: BVNK, a stablecoin payments
company that by its own figure processes $39 billion a year across all its networks,
[added Stellar in September 2026](https://stellar.org/press/bvnk-expands-multi-chain-stablecoin-infrastructure-with-stellar-integration).
Neither the law nor BVNK asks for Drawee.

**Users:** first, finance teams that pay vendor invoices in USDC: they check one new address, or the whole vendor list before a payment
run. The same call works for anyone who pays companies, such as teams with subscriptions, and for AI agents, which can call `pay(lei)` instead of copying an address (no agent is included here; `be/demo.ts` makes the same call from a script). The payer needs only a wallet; the payee needs an LEI, so this is not for paying friends or
shops without one.

**Who would run it, and who pays.** This is our plan; nobody has agreed to it yet.

- **LEI issuers act as the verifier.** They already check each company against its business register and
  [renew the LEI every year](https://www.gleif.org/en/newsroom/blog/the-power-of-transparency-a-closer-look-at-lei-renewal-rates) for a fee.
  Binding a payout address would be one more service at that moment, and a binding lapses on the same date as the LEI.
- **The payee pays**, once a year with the renewal, because it is the one that wants to be paid at the right address.
- **Payers check for free.** Reading the registry costs nothing, and the contract takes no cut of a payment.
- **It starts with companies that already hold an LEI and get paid in USDC**, not with every business ([how many have one?](#faq)).

**Any amount, any industry.** The contract sets no minimum, and payments are never delayed: only a change of payout address waits. The payee can be any company with an LEI: a factory, an agency, a software vendor. The demo uses a shipping
company, Osprey Shipping, only as one concrete example; nothing in the contract is specific to shipping.

> Testnet only, on purpose. The demo bindings are **testnet bindings made by this project, not addresses owned by these companies.** On mainnet
> they would tell payers that real companies own our keys. Mainnet needs the companies' own signatures and several independent verifiers.

## Where to check each criterion

| Criterion | Check it here |
|---|---|
| Working product | `npm run demo` prints a testnet link per step; the [live app](https://drawee-weld.vercel.app) needs no wallet; [transactions](#proof-on-testnet), all of them in [PROOF.md](PROOF.md) |
| Innovation | An LEI bound to a Stellar address by contract, with a public change delay, a freeze on a second claim, and automatic lapse. It also works for contract (C...) addresses, which have no home domain field: [how it works](#how-it-works), [`lib.rs`](sc/contracts/registry/src/lib.rs) |
| Market fit | The problem, its size, our mainnet measurement (`npm --prefix be run measure`) and the users above; how a [wallet adds the check](#add-the-check-to-a-wallet-or-payout-tool); who would run it and who pays; the open questions (authority, LEI coverage) are answered in the [FAQ](#faq) |
| Code quality | A registry contract with 25 unit tests ([`test.rs`](sc/contracts/registry/src/test.rs)), a small example treasury with 5, [CI](.github/workflows/ci.yml) (rustfmt, clippy, contract tests and wasm build, the verifier's type check and tests, the web app's tests and build, the demo endpoint, the phone layout), and [what is not done](#what-is-not-done-and-what-is-simulated) |

## How to run

Node 22.12+ (it runs the TypeScript in `be/` directly).

```sh
npm run demo     # every rule, live on testnet, prints a stellar.expert link per step. Needs no keys. About 2-3 minutes.
npm run dev      # the web app on http://localhost:3000 (fe/), reading the shared registry. See the note below.
npm test         # contract unit tests (Rust, needs the Stellar toolchain)
```

More checks, none of which need keys (after `npm --prefix be install` and `npm --prefix fe install`):

```sh
npm --prefix be run health         # is the live demo up? CI runs it daily (.github/workflows/daily.yml)
npm --prefix be test               # the GLEIF record the verifier signs, the domain evidence check, error codes same as the contract's, retries
npm --prefix be run typecheck      # strict TypeScript; the web app is type-checked by its build
npm --prefix fe test               # LEI check digits, company names, USDC amounts, rate limit, vendor lists
npm --prefix fe run test:api       # the demo endpoint refuses bad requests. Needs the app running, like the next one
npm --prefix fe run test:phone     # nothing is cut off at 320, 360 and 390 px. Needs Chrome and the app running (npm --prefix fe run build, then start)
npm --prefix fe run test:buttons   # plays the /app story and all four attacks on the live site, as a laptop and as a phone. Needs Chrome
```

In a fresh clone the web app checks addresses and pays from your own wallet. The "Try to break it" attacks and the demo account need
this project's testnet keys (`fe/.env.example`), so without them they say "Not run"; `npm run demo` runs the first three
attacks with no keys, and `npm --prefix be run verify -- check 984500EFDE76B364C278` shows the fourth company as `Lapsed`.

`npm run demo` funds fresh accounts with friendbot, deploys its own registry from the same wasm as the shared one, issues a DEMO
token in place of USDC (so no Circle faucet is needed), then runs the steps below. If a testnet reset has wiped that wasm, it uploads the copy in `be/wasm`, so no Rust is needed. It keeps trying through a dropped connection, for up to two minutes per request ([`be/retry.ts`](be/retry.ts)). In its output `✓` is a step done and
`✗` is an attack or a bad payment **refused, as expected**, not a failed test.

| # | Step | Expected |
|---|---|---|
| 1-3 | Fund accounts, issue the DEMO token, deploy the registry | contract links |
| 4 | Verifier binds Osprey Shipping's LEI from its real GLEIF record, vendor co-signs | `Bound` |
| 5 | `resolve(vendor address)` | company name, `Verified` |
| 6 | `pay(lei, 1, sha256("INV-2026-118"))` | paid to the bound address, the invoice hash is in the event |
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
| 23 | Deploy a second registry whose verifier is a contract account with two signers | contract address |
| 24 | Register a company with one verifier key | refused by the verifier contract |
| 25 | Register it with both | `Bound` |

Refusals that a contract check catches (11, 16, 18, 20, 24) are shown from simulation, as a wallet would see them; nothing is sent.
Refusals for missing signatures (8, 9) are sent, so they have a failed transaction hash.

## How it works

```
sc/   Soroban registry contract (Rust): sc/contracts/registry/src/lib.rs, 25 unit tests in src/test.rs
      Example contract account for a payee: sc/contracts/treasury/src/lib.rs, 5 unit tests
be/   verifier (verify.ts), demo script (demo.ts), mainnet measurement (measure.ts), real GLEIF records (data/gleif/*.json),
      the two deployed contracts (wasm/)
fe/   Next.js app: landing, /app (check an address or an LEI, find a company by name, pay, check a vendor list), "Try to break it" attacks (server keys in fe/.env.local)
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
- **`pay(from, lei, amount, invoice)`** sends USDC only to the bound, current, unfrozen, unlapsed address. `invoice` is optional: the sha256
  of the invoice number or file, published in the `Paid` event so the vendor can match the payment. To check one:
  `printf INV-2026-118 | sha256sum`.

The verifier (`be/verify.ts`) reads `https://api.gleif.org/api/v1/lei-records/<LEI>` (public, no key), saves the bytes as they came
to `be/data/gleif/<LEI>.json` (four older files, Osprey's included, hold only the `data` object of the response), and signs `register` or `update_record`.
A fresh download will not give the same hash, because the response carries a daily publish date: compare the fields instead. `npm --prefix be run verify -- refresh <LEI>` refetches GLEIF
and calls `update_record` when the status, renewal date, name or registration number changed.

**Does the company itself name this address?** `verify -- evidence <LEI> <domain> <address>` is a check a verifier can run before binding. It passes
only if the company's site has an Extended Validation certificate whose registration number, country and name match GLEIF, and the
site's `stellar.toml` lists the payout address. The certificate authority must verify the signer's authority before issuing one
([EV Guidelines](https://cabforum.org/working-groups/server/extended-validation/documents/CA-Browser-Forum-EV-Guidelines-2.0.4.pdf), 3.2.2.8).
PayPal, DBS, Barclays and DigiCert pass the four identity checks today; the full pass is covered by `be/evidence.test.ts`. It proves control
of the site, not a board decision, and does not check certificate revocation.

## Add the check to a wallet or payout tool

Before sending, ask the registry who is behind the address. It is a free read: no key, no fee, no server of ours.

```js
import { contract } from "@stellar/stellar-sdk";

const drawee = await contract.Client.from({
  contractId: "CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org",
});
const address = "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E";
const { result } = await drawee.resolve({ address });
console.log(result ? `${result.record.legal_name}: ${result.status.tag}` : "Not registered"); // OSPREY SHIPPING LIMITED: Verified
```

The status is `Verified`, `Lapsed` or `Frozen`. To look up a company instead, call `drawee.get({ lei })`; to pay it, `pay(from, lei, amount, invoice)`.

## Proof on testnet

Shared registry (used by the web app, real Circle testnet USDC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`):
[`CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S`](https://stellar.expert/explorer/testnet/contract/CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S)

| What | Transaction |
|---|---|
| Registry deployed (wasm sha256 `8588c25c…c88b24`) | [a41dd29f…](https://stellar.expert/explorer/testnet/tx/a41dd29f61e26916eb0b50329f8e77aac186c5c162a2d9288d865df522f1064d) |
| Bind Osprey Shipping Limited (648800H9FY4X3GLNAR55), vendor in the app | [f0d867ab…](https://stellar.expert/explorer/testnet/tx/f0d867ab5a966823a80d83a26c0d16a30e5762736344de2db3d89f986aae6d92) |
| Pay Osprey 0.1 USDC by LEI, with sha256 of the invoice number `INV-2026-118` in the `Paid` event | [a7131048…](https://stellar.expert/explorer/testnet/tx/a713104853302184bec88b2fe9fe2c6c3ec8794976fcc0f1508c6259cd1bd965) |
| Attacker swaps Osprey's payout without the owner → failed | [21db6cc4…](https://stellar.expert/explorer/testnet/tx/21db6cc4aed27f02e5be09a2d436ecb5e900ccfef8a4d5ac45ad92f5bd4f1d78) |
| Second address claims PT Gedung Konstruksi Indonesia (926900DD8E2DBB318852) → `Frozen` | [ab97ec50…](https://stellar.expert/explorer/testnet/tx/ab97ec5054ce6db8d7afdfb40df888197190a68ba332a81f9f16e5776608515a) |
| Bind ONE BIT PICTURES LTD (984500EFDE76B364C278) while ISSUED, renewal due 28 Dec 2026, 12:24:10 UTC | [cd4e82eb…](https://stellar.expert/explorer/testnet/tx/cd4e82eb3e6b6b88892e134990ee6eb96cbfe2035ac54f04f128c7ec71945559) |
| Pay PT Soci Mas (9845001C4E7DD5D2EA27) after a signed change and the 300 s delay → the new address receives | [fa4f59ee…](https://stellar.expert/explorer/testnet/tx/fa4f59ee3d8f31a49317b9322b51e0863f97640a2f914fa26dae94610901d247) |
| Pay PT Arfadia Digital Indonesia (984500D3BAB6EC508B98) 0.1 USDC by LEI → received by its two-officer treasury contract | [451e2148…](https://stellar.expert/explorer/testnet/tx/451e214804c67704276f428bccf54df32c107be6f02a03db9a28c33ec03e1c17) |
| Pay Osprey 0.1 USDC by LEI from `/app`, signed by a user's own wallet (Varial, formerly Freighter) | [330ab2c7…](https://stellar.expert/explorer/testnet/tx/330ab2c7eeadfacdb46ed4634ac4a53e7fb6e6253a146b5e3e016884bc63f3d6) |

All 19 transactions, including each binding and the change step by step, plus 22 on the first version: [PROOF.md](PROOF.md).

**Why there are two contracts.** Until 28 Dec the app used [`CDDR3H4K…Z55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY).
The contract cannot be upgraded, so adding the invoice hash to `pay` meant deploying a new one. The rules are the same. The demo video shows the new one;
the tester's payment below is on the first.

**A real lapse, with no transaction from us.** On 28 Dec 2026 we bound three UK companies (One Bit Pictures, Takehot and Hit Space, in
[PROOF.md](PROOF.md)) with their real ISSUED records, a few hours before the renewal time in those records. Once ledger time passes it
(Takehot 12:09, One Bit Pictures 12:24, Hit Space 15:01 UTC), the contract reports `Lapsed` by itself. If one of them renews, GLEIF will show a later date, and the contract keeps saying `Lapsed` until the
verifier runs `verify -- refresh`. The same happened on the first version with three companies due on 21 Dec, and GLEIF has since marked
all three LAPSED.

**Recheck it yourself**

```sh
npm --prefix be install
npm --prefix be run verify -- check 648800H9FY4X3GLNAR55   # hashes the committed GLEIF file, compares with the chain. No key needed.
npm --prefix be run verify -- evidence LBQ3CAGQB6M55WHL3G85 www.paypal.com GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E   # does PayPal's own site name our address? It must say no (exit 1). No key needed.
stellar contract fetch --id CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S --network testnet | sha256sum   # the wasm on testnet: 8588c25c…c88b24
```

To rebuild that wasm from source, use Windows, Rust `1.100.1-x86_64-pc-windows-gnu` and Stellar CLI 30.0.1: `cd sc && stellar contract build`.
The same source gives different bytes on Linux or with another Rust version, so [CI](.github/workflows/ci.yml) rebuilds it on
Windows (job `wasm-hash`) and fails if either contract differs from the deployed one or from the copy in `be/wasm`.

## What a tester found

One person who did not build Drawee tried every step on the live app on 27 Dec 2026: a web3 developer and a friend of the author, not finance staff. They
[paid Osprey by its LEI](https://stellar.expert/explorer/testnet/tx/ddf9fe70ad94d7a1c7576bd7fecb7bebc7dda1421eeab7a2645eb549b22ca543) and saw the
[address swap refused](https://stellar.expert/explorer/testnet/tx/bd6c3623742b87bd691d6b4c0d543341e389b0f1bbf9161e8e5aa82cbf698c50). Nothing got stuck, and they said
it would be useful to finance teams that regularly pay vendors in stablecoins, above all the vendor list check. What confused them, and what changed:

| They said | Now |
|---|---|
| LEI and GLEIF appear at the top, but are explained at the bottom | The contract card links to the explanation |
| "Not registered" is less clear than the vendor list's "Different address" | The app also says it is not the address registered for the company in your contract |
| Searching "osprey" lists companies without an address first | Among the 20 closest names, companies with an address in Drawee come first |
| "Pay with Varial" is not explained | A line says it is a Stellar wallet, and that the demo account needs none |
| "Error #9 DelayNotOver" is too technical | The reason comes first in plain words, then the code |

The limit they saw: the vendor needs an LEI and a binding in Drawee, and someone who pays by bank transfer has no use for it. We have not yet
tested with people who pay vendors for a living.

## What is not done, and what is simulated

- **Testnet only.** The CLI demo pays with its own DEMO token; the web app uses Circle's testnet USDC.
- **The demo addresses are this project's keys**, not the companies'. The contract trusts the verifier on who is behind an address.
- **Drawee cannot stop an ordinary transfer.** It protects payments made with `pay(lei)` and warns in apps that call `resolve`. Someone who
  pastes the new address into another wallet gets no warning.
- **The invoice hash is a label, not a check.** [Soroban transactions cannot carry a memo](https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/stellar-transaction),
  so `pay` publishes a hash instead. The contract does not know the invoice and does not stop it from being paid twice. A short number can be
  guessed by trying many; hash the invoice file if the number must stay private.
- **One payout address per company, and one token (USDC) per registry.**
- **One verifier key on the shared registry**, fixed at deploy, with no contract upgrade. It cannot quietly redirect a bound company's payments,
  but on its own it can stop them, by recording a status other than ISSUED or by signing a second claim. The contract already accepts a
  verifier with several signers (steps 23-25 of the demo, test `verifier_can_be_several_signers`), so one stolen key is not enough there. That example
  needs every signer, so one lost key would block it; production needs a quorum (say 3 of 5) of independent verifiers.
- **A hostile first owner can stall a correction.** A second claim freezes payments, but the old address can still cancel the change, and
  lifting the freeze pays that address again until the change is final. Next version: stay frozen until then, with a quorum able to overrule.
- **A stolen payout key is a stolen wallet.** Payments keep going to that address until the verifier freezes the company, and the thief can also
  cancel the owner's move. The delay guards against a new address, not against losing the current one. A contract account with several signers,
  like the example treasury, lowers that risk.
- **The domain evidence check is optional.** `bind` does not require it, and we found no company that passes all five checks today.
- **The treasury contract is an example**: fixed officers, no key rotation or recovery.
- **A binding that nobody updates for about six months is [archived](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival)**
  by the network, because only writes extend its lifetime, not reads or payments. It is not lost: the next transaction that uses it normally
  restores it automatically, for a fee. Anyone can also extend it before that with an `ExtendFootprintTTLOp`, with no change to the contract.
- **The change delay is 300 s here** so the demo can show it; production would use 72 h.
- **Not built:** national registries (Indonesia's sit behind a CAPTCHA or login), fuzzy name matching (the name search is GLEIF's own, and the vendor list only flags a name whose words are not in the registered one), owner alerts, mainnet.

## FAQ

**What stops someone from binding a company that is not theirs?** In this demo, only the verifier, and it checks the public record, not
the person. A verifier can ask for the company's own word first (`verify -- evidence`, above). In production it should be a party that already checks authority: the LEI issuer, or one that accepts a
[vLEI](https://www.gleif.org/en/vlei/introducing-the-verifiable-lei-vlei) role credential, which is issued after the person's identity and
role are verified. If a wrong address does get bound first, the real company's claim (also signed by the verifier) freezes the LEI, so
payments stop. This version can keep the LEI frozen, but cannot force it over to the real company if the wrong owner keeps cancelling
([limits](#what-is-not-done-and-what-is-simulated)).

**What if the verifier makes a mistake or is hacked?** It can block a real company from being paid for as long as it likes, because in this
version only the verifier can lift a freeze. It can also bind a company that is not registered yet to a wrong address, and payments to
that LEI would go there. It cannot quietly redirect a company that is already bound: that move waits in public, where the current owner can
cancel, and the contract itself never holds money. A blocked
company can still be paid by an ordinary transfer, once the payer has confirmed the address another way. The contract
accepts a verifier with several signers (steps 23-25 of the demo), so that one stolen key cannot bind or freeze. Production needs those signers to be independent verifiers.

**What if a scammer registers a company with a similar name?** They can get their own LEI, and once a verifier binds it Drawee shows it as
Verified, because it is a real company. So take the LEI from your contract or purchase order, not from the email, and pay by that LEI. The
app shows the legal name and the national registration number; it does not judge whether two names look alike.

**Why LEI and not only `stellar.toml`?** On its own, a toml file is written by the address owner and has no history. A contract address (C...)
has no home domain field; it can only name a domain in its [wasm metadata](https://developers.stellar.org/docs/build/guides/conventions/wasm-metadata) (SEP-55, a draft),
where the network checks nothing and every contract made from the same wasm says the same. An LEI is issued by an accredited issuer, has a renewal date, and links to the national registration number.

**Can a company be paid at a contract address?** Yes, and nothing in the registry is special for it. The demo treasury
([`treasury/src/lib.rs`](sc/contracts/treasury/src/lib.rs)) needs two officers to sign, so one stolen key cannot bind it or move its payout.

**How is this different from Mastercard Crypto Credential?**
[Announced for Stellar in October 2024](https://stellar.org/press/stellar-joins-the-mastercard-crypto-credential-ecosystem-to-unlock-verified-interactions-across-public-blockchain-networks),
it starts with remittances and person-to-person transfers between users of participating wallets. Drawee is for paying companies: the name
comes from the public LEI register, any wallet can read the binding from the contract for free, and a change of address waits in public.

**How is this different from payeecheck?** payeecheck builds an off-chain directory from `stellar.toml`. Drawee keeps the binding,
the change delay and the freeze in a Soroban contract, with the legal identity from GLEIF.

**How is this different from address-poisoning guards?** They refuse addresses that look like ones you already paid, or that are on a list of
known attackers. A "we changed our wallet" email can bring a fresh address that matches neither. Drawee answers a different question:
which legal company is bound to this address.

**How is this different from a vault or escrow that holds a payment when a supplier's address changes?** Those protect one payer's money, and
start from an address that someone already entered. Drawee answers the question before that: which legal company is behind this address, even
the first time you pay it. The answer comes from a public register, and every payer and wallet reads the same record.

**Do enough companies have an LEI?** Not everywhere yet: about 2.03 million are active worldwide, and 1,053 in Indonesia (GLEIF API, 24 Dec
2026). So the first users are likely businesses paying companies that already hold an LEI. National registries can plug in as more verifiers where their data is open. Until then, "Not registered" does not mean fake, and the app says so.

**I do not know the vendor's LEI. What now?** Type the company's legal name in [/app](https://drawee-weld.vercel.app/app). It searches GLEIF's
register from your browser; pick the company whose country and registration number match your contract. Many real companies have no LEI, and
Drawee cannot check those yet.

**Is this KYC?** No. It matches public company data to an address, the way bank payee checks match a name to an account.

**When was it built?** All code in this repo was written from 19 Dec 2026, for Stellar Hacks: Full Orbit.

## License

Code: MIT. GLEIF data in `be/data/gleif`: CC0, from [GLEIF](https://www.gleif.org/en/lei-data/gleif-api).
