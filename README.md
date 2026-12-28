# Drawee

**Which company is behind this Stellar address?** Drawee is a public Soroban registry that answers that, even for an address you have never
paid. It binds a company's LEI, its ID number in a public worldwide register, to one payout address. So when an email says "we changed our wallet,
please pay here", a finance team pays the company, not the address: the contract sends the USDC only to the bound address, and that address
cannot be swapped quietly.

**Live app (testnet, no wallet or keys needed):** https://drawee-weld.vercel.app

**Demo video (94 seconds):** https://youtu.be/cyxuP0ZLVZA

**Contract (testnet):** [`CDDR3H4K…Z55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY), [22 transactions](PROOF.md). `npm run demo` runs every rule with no keys.

![The app: the address from the email is not registered, so there is no pay button](docs/app.png)

**Try it in a minute**

1. Open [/app](https://drawee-weld.vercel.app/app). An email asks you to pay a vendor at a new address. Press "Use this address": it is
   "Not registered" and there is no pay button.
2. Press "Use the LEI from your contract". It names OSPREY SHIPPING LIMITED. Press "Pay from the demo account": 0.1 testnet USDC goes to
   the bound address, with a link to the transaction.
3. Press "Swap the address" to move the company's payout to the scammer's address. The transaction fails on-chain because the owner did not sign.
   Three more attacks are on the [home page](https://drawee-weld.vercel.app/#break), and `npm run demo` makes seven bad moves that the contracts
   stop (steps 8, 9, 11, 15, 16, 18 and 20 [below](#how-to-run)).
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

**Users:** first, finance teams that pay vendor invoices in USDC: they check one new address, or the whole vendor list before a payment
run. The same call works for anyone who pays companies, such as teams with subscriptions, and for AI agents, which can call `pay(lei)` instead of copying an address (no agent is included here; `be/demo.ts` makes the same call from a script). The payer needs only a wallet; the payee needs an LEI, so this is not for paying friends or
shops without one.

**Any amount, any industry.** The contract sets no minimum, and payments are never delayed: only a change of payout address waits. The payee can be any company with an LEI: a factory, an agency, a software vendor. The demo uses a shipping
company, Osprey Shipping, only as one concrete example; nothing in the contract is specific to shipping.

> Testnet only, on purpose. The demo bindings are **testnet bindings made by this project, not addresses owned by these companies.** On mainnet
> they would tell payers that real companies own our keys. Mainnet needs the companies' own signatures and several independent verifiers.

## Where to check each criterion

| Criterion | Check it here |
|---|---|
| Working product | `npm run demo` prints a testnet link per step; the [live app](https://drawee-weld.vercel.app) needs no wallet; [transactions](#proof-on-testnet), all 22 in [PROOF.md](PROOF.md) |
| Innovation | An LEI bound to a Stellar address by contract, with a public change delay, a freeze on a second claim, and automatic lapse. It also works for contract (C...) addresses, which `stellar.toml` cannot identify: [how it works](#how-it-works), [`lib.rs`](sc/contracts/registry/src/lib.rs) |
| Market fit | The problem, its size, our mainnet measurement (`npm --prefix be run measure`) and the users above; how a [wallet adds the check](#add-the-check-to-a-wallet-or-payout-tool); the open questions (authority, LEI coverage) are answered in the [FAQ](#faq) |
| Code quality | A registry contract with 24 unit tests ([`test.rs`](sc/contracts/registry/src/test.rs)), a small example treasury with 5, [CI](.github/workflows/ci.yml) (rustfmt, clippy, contract tests and wasm build, the verifier's type check and tests, the web app's tests and build, the demo endpoint, the phone layout), and [what is not done](#what-is-not-done-and-what-is-simulated) |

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
npm --prefix be test               # the GLEIF record the verifier signs, the domain evidence check, error codes same as the contract's
npm --prefix be run typecheck      # strict TypeScript; the web app is type-checked by its build
npm --prefix fe test               # LEI check digits, company names, USDC amounts, rate limit, vendor lists
npm --prefix fe run test:api       # the demo endpoint refuses bad requests. Needs the app running, like the next one
npm --prefix fe run test:phone     # nothing is cut off at 320, 360 and 390 px. Needs Chrome and the app running (npm --prefix fe run build, then start)
npm --prefix fe run test:buttons   # plays the /app story and all four attacks on the live site, as a laptop and as a phone. Needs Chrome
```

In a fresh clone the web app checks addresses and pays from your own wallet. The "Try to break it" attacks and the demo account need
this project's testnet keys (`fe/.env.example`), so without them they say "Not run"; `npm run demo` runs the first three
attacks with no keys, and `npm --prefix be run verify -- check 648810HE41ESD87U4P30` shows the fourth company as `Lapsed`.

`npm run demo` funds fresh accounts with friendbot, deploys its own registry from the same wasm as the shared one, issues a DEMO
token in place of USDC (so no Circle faucet is needed), then runs the steps below. If a testnet reset has wiped that wasm, it uploads the copy in `be/wasm`, so no Rust is needed. In its output `✓` is a step done and
`✗` is an attack or a bad payment **refused, as expected**, not a failed test.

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
sc/   Soroban registry contract (Rust): sc/contracts/registry/src/lib.rs, 24 unit tests in src/test.rs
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
- **`pay(from, lei, amount)`** sends USDC only to the bound, current, unfrozen, unlapsed address.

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
  contractId: "CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY",
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: "https://soroban-testnet.stellar.org",
});
const address = "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E";
const { result } = await drawee.resolve({ address });
console.log(result ? `${result.record.legal_name}: ${result.status.tag}` : "Not registered"); // OSPREY SHIPPING LIMITED: Verified
```

The status is `Verified`, `Lapsed` or `Frozen`. To look up a company instead, call `drawee.get({ lei })`; to pay it, `pay(from, lei, amount)`.

## Proof on testnet

Shared registry (used by the web app, real Circle testnet USDC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`):
[`CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY)

| What | Transaction |
|---|---|
| Registry deployed (wasm sha256 `9a834e5e…bbf32d`) | [5ec39821…](https://stellar.expert/explorer/testnet/tx/5ec3982151a9c17b8e2ca8eb379837d7f98ab91fc7d02f650c53e744c749daf5) |
| Bind Osprey Shipping Limited (648800H9FY4X3GLNAR55), vendor in the app | [c8613e14…](https://stellar.expert/explorer/testnet/tx/c8613e14adcdb5df02ff84837f255b05eb08284d95de7c14666f73ba08c04643) |
| Pay Osprey 1 USDC by LEI from `/app` (demo account) | [5ea1dcf0…](https://stellar.expert/explorer/testnet/tx/5ea1dcf0683c376c41666e9d96be60337604d90baa66375e60a51dabfb7bab81) |
| Pay Osprey 1 USDC by LEI from `/app`, signed by a user's own wallet (Varial browser extension, formerly Freighter) | [d149d2a0…](https://stellar.expert/explorer/testnet/tx/d149d2a04c567d652a752a5a42cbf5ec09d44bb5c66c8a63d2c24b7e2fdccfac) |
| Attacker swaps Osprey's payout without the owner → failed | [4b5edfb8…](https://stellar.expert/explorer/testnet/tx/4b5edfb8cc7b255e3b6ef33999f21c36f63f7a4b03bd2233c31e10e3215f23e5) |
| Second address claims PT Gedung Konstruksi Indonesia (926900DD8E2DBB318852) → `Frozen` | [361e6a4a…](https://stellar.expert/explorer/testnet/tx/361e6a4aff9dbf898ce48fcedc17577c8cb0e9708300142678da6c9e1eb8c8b4) |
| Pay PT Soci Mas (9845001C4E7DD5D2EA27) after a signed change and the 300 s delay → the new address receives | [0c71cb99…](https://stellar.expert/explorer/testnet/tx/0c71cb993ffb9948cf7400c4b634fc898a3bd7254dc74fc880baf7307c77f3af) |
| Pay PT Arfadia Digital Indonesia (984500D3BAB6EC508B98) 0.1 USDC by LEI → received by its two-officer treasury contract | [c693c9c2…](https://stellar.expert/explorer/testnet/tx/c693c9c276063500340b013d4c4875aaaef319928481568cdf79c85fa6635f68) |

All 22 transactions, including each binding, the change step by step and the lapse: [PROOF.md](PROOF.md).

**A real lapse, with no transaction from us.** Three UK companies (Norba, Etmaboutique and Space Race, in [PROOF.md](PROOF.md)) were bound with their real ISSUED records a few days before
their renewal date (21 Dec 2026). Once ledger time passed it, the contract reported `Lapsed` by itself. GLEIF has since marked all three
LAPSED; `verify -- refresh` recorded that for Norba only, so the other two still show the lapse by ledger time alone. Norba's file in
`be/data/gleif` is now the LAPSED record; the ISSUED one it was bound with is in the git history.

**Recheck it yourself**

```sh
npm --prefix be install
npm --prefix be run verify -- check 648800H9FY4X3GLNAR55   # hashes the committed GLEIF file, compares with the chain. No key needed.
npm --prefix be run verify -- evidence LBQ3CAGQB6M55WHL3G85 www.paypal.com GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E   # does PayPal's own site name our address? It must say no (exit 1). No key needed.
stellar contract fetch --id CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY --network testnet | sha256sum   # the wasm on testnet: 9a834e5e…bbf32d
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
- **No invoice number on the payment.** [Soroban transactions cannot carry a memo](https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/stellar-transaction),
  so a payment is matched by its hash or the `Paid` event (LEI, payer, payee, amount). Next version: a muxed payout address, so each invoice has its own ID.
- **One payout address per company, and one token (USDC) per registry.**
- **One verifier**, with a key fixed at deploy and no contract upgrade. It cannot quietly redirect a bound company's payments, but on its own
  it can stop them, by recording a status other than ISSUED or by signing a second claim. Production needs a quorum of independent verifiers.
- **A hostile first owner can stall a correction.** A second claim freezes payments, but the old address can still cancel the change, and
  lifting the freeze pays that address again until the change is final. Next version: stay frozen until then, with a quorum able to overrule.
- **A stolen payout key is a stolen wallet.** Payments keep going to that address until the verifier freezes the company, and the thief can also
  cancel the owner's move. The delay guards against a new address, not against losing the current one. A contract account with several signers,
  like the example treasury, lowers that risk.
- **The domain evidence check is optional.** `bind` does not require it, and we found no company that passes all five checks today.
- **The treasury contract is an example**: fixed officers, no key rotation or recovery.
- **A binding that nobody updates for about six months is [archived](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival)**
  by the network, because only writes extend its lifetime, not reads or payments. It is not lost, but it must be restored for a fee before
  use. Next version: a public function that extends it.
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
company can still be paid by an ordinary transfer, once the payer has confirmed the address another way. Production needs several
independent verifiers, so that one alone cannot bind or freeze.

**What if a scammer registers a company with a similar name?** They can get their own LEI, and once a verifier binds it Drawee shows it as
Verified, because it is a real company. So take the LEI from your contract or purchase order, not from the email, and pay by that LEI. The
app shows the legal name and the national registration number; it does not judge whether two names look alike.

**Why LEI and not only `stellar.toml`?** On its own, a toml file is written by the address owner, has no history, and a contract address (C...)
cannot have a home domain. An LEI is issued by an accredited issuer, has a renewal date, and links to the national registration number.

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
2026). It is already the company identifier EU law names for crypto transfers: under
[Regulation (EU) 2023/1113](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1113), Art. 14(2)(d), the payer's provider
passes on the payee's LEI when the payer gives one and the message has a field for it. So the first users are likely businesses paying
companies that already hold an LEI. National registries can plug in as more verifiers where their data is open. Until then, "Not registered" does not mean fake, and the app says so.

**I do not know the vendor's LEI. What now?** Type the company's legal name in [/app](https://drawee-weld.vercel.app/app). It searches GLEIF's
register from your browser; pick the company whose country and registration number match your contract. Many real companies have no LEI, and
Drawee cannot check those yet.

**Is this KYC?** No. It matches public company data to an address, the way bank payee checks match a name to an account.

**When was it built?** All code in this repo was written from 19 Dec 2026, for Stellar Hacks: Full Orbit.

## License

Code: MIT. GLEIF data in `be/data/gleif`: CC0, from [GLEIF](https://www.gleif.org/en/lei-data/gleif-api).
