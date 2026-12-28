# Proof on testnet

Every transaction behind the claims in the [README](README.md#proof-on-testnet). The addresses are this project's keys, not the companies'.
In each table the swap attack is the only one that failed, as it should.

## Current registry (since 28 Dec 2026)

[`CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S`](https://stellar.expert/explorer/testnet/contract/CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S).
It differs from the first version in one thing: `pay` can publish an invoice hash.

| What | Transaction |
|---|---|
| Registry deployed (wasm sha256 `8588c25c…c88b24`) | [a41dd29f…](https://stellar.expert/explorer/testnet/tx/a41dd29f61e26916eb0b50329f8e77aac186c5c162a2d9288d865df522f1064d) |
| Bind Osprey Shipping Limited (648800H9FY4X3GLNAR55), vendor in the app | [f0d867ab…](https://stellar.expert/explorer/testnet/tx/f0d867ab5a966823a80d83a26c0d16a30e5762736344de2db3d89f986aae6d92) |
| Pay Osprey 0.1 USDC by LEI, with sha256 of the invoice number `INV-2026-118` in the `Paid` event | [a7131048…](https://stellar.expert/explorer/testnet/tx/a713104853302184bec88b2fe9fe2c6c3ec8794976fcc0f1508c6259cd1bd965) |
| Attacker swaps Osprey's payout without the owner → failed | [21db6cc4…](https://stellar.expert/explorer/testnet/tx/21db6cc4aed27f02e5be09a2d436ecb5e900ccfef8a4d5ac45ad92f5bd4f1d78) |
| Bind PT Perdana Lintas Samudra (926900B3A5F7650E3741), used for the "Skip the wait" attack | [8e281728…](https://stellar.expert/explorer/testnet/tx/8e2817282aebba6afc1d588485c468dd8ab5b816460f509f00f88d05df2aa788) |
| Bind PT Gedung Konstruksi Indonesia (926900DD8E2DBB318852), "claim twice" tile | [62f41fe9…](https://stellar.expert/explorer/testnet/tx/62f41fe912f9d11245f5602ad70f076781c28830f7680a401a8e398c458fac2d) |
| Second claim on it → `Frozen` | [ab97ec50…](https://stellar.expert/explorer/testnet/tx/ab97ec5054ce6db8d7afdfb40df888197190a68ba332a81f9f16e5776608515a) |
| Verifier lifts that freeze and keeps the bound address (`unfreeze`). The app does this about a minute after each claim | [bbfd27c1…](https://stellar.expert/explorer/testnet/tx/bbfd27c126599db1b4a8c73a7d949fd798398f999d38f0ec9101e5fde62bf9d2) |
| Bind ONE BIT PICTURES LTD (984500EFDE76B364C278) while ISSUED, renewal due 28 Dec 2026, 12:24:10 UTC | [cd4e82eb…](https://stellar.expert/explorer/testnet/tx/cd4e82eb3e6b6b88892e134990ee6eb96cbfe2035ac54f04f128c7ec71945559) |
| Bind HIT SPACE LTD (984500B98B504B9D4040) while ISSUED, renewal due 28 Dec 2026, 15:01:50 UTC | [936e4aa5…](https://stellar.expert/explorer/testnet/tx/936e4aa549078715c28afa1276f666cdef520b2a249872ca4b6125f4dfd88c0f) |
| Bind TAKEHOT LIMITED (213800TUSIFYHBQ2BC47) while ISSUED, renewal due 28 Dec 2026, 12:09:12 UTC | [205bd5a2…](https://stellar.expert/explorer/testnet/tx/205bd5a2ec4bff41d0901d53cb4a8bbc5a56d325fea09651236a7d1c650ad0dc) |
| Bind PT Arfadia Digital Indonesia (984500D3BAB6EC508B98) to a two-officer treasury contract, [`CCNAAIYE…`](https://stellar.expert/explorer/testnet/contract/CCNAAIYEQWFTC5GYTRBZS6KBVV3DJQ7YBNN4QMJUPQKON4OIGK57DHQZ), signed by both officers | [d63fae90…](https://stellar.expert/explorer/testnet/tx/d63fae905dc0410fffa080f73961c1530a6ad7bb5c1594821cbc3484c9224d25) |
| Pay it 0.1 USDC by LEI, received by the contract | [451e2148…](https://stellar.expert/explorer/testnet/tx/451e214804c67704276f428bccf54df32c107be6f02a03db9a28c33ec03e1c17) |
| Bind PT Soci Mas (9845001C4E7DD5D2EA27), for one full payout change (keys are this project's) | [716c1e3a…](https://stellar.expert/explorer/testnet/tx/716c1e3a0853e5b89b7b5c3054329bdc22965a13c144a6431e852a7635ad24c6) |
| Ask to change its payout, signed by the old and the new address | [f44ea299…](https://stellar.expert/explorer/testnet/tx/f44ea2994cdd509bd303da3b1e5fda71661cad72c2d8b0821c904c1b77e17e99) |
| Pay it during the delay → the old address still receives | [70c4e55d…](https://stellar.expert/explorer/testnet/tx/70c4e55d7e6584a6e6ae2dc5c0fe9c5acb6bfca830e52b39d14b5aa901ad19d0) |
| `finalize_change` after the 300 s delay | [3c8aca3e…](https://stellar.expert/explorer/testnet/tx/3c8aca3e6d3e47df5f279196a6919bd292d931dcc5964c49a52f1d455583ea21) |
| Pay it again → the new address receives, with no change on the payer's side | [fa4f59ee…](https://stellar.expert/explorer/testnet/tx/fa4f59ee3d8f31a49317b9322b51e0863f97640a2f914fa26dae94610901d247) |
| Pay Osprey 0.1 USDC by LEI from `/app`, signed by a user's own wallet (Varial, formerly Freighter) | [330ab2c7…](https://stellar.expert/explorer/testnet/tx/330ab2c7eeadfacdb46ed4634ac4a53e7fb6e6253a146b5e3e016884bc63f3d6) |

## First version (19 to 28 Dec 2026)

[`CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY).
The contract cannot be upgraded, so the invoice hash needed a new one. This one still runs; the demo video shows the new one.

| What | Transaction |
|---|---|
| Registry deployed (wasm sha256 `9a834e5e…bbf32d`) | [5ec39821…](https://stellar.expert/explorer/testnet/tx/5ec3982151a9c17b8e2ca8eb379837d7f98ab91fc7d02f650c53e744c749daf5) |
| Bind Osprey Shipping Limited (648800H9FY4X3GLNAR55), vendor in the app | [c8613e14…](https://stellar.expert/explorer/testnet/tx/c8613e14adcdb5df02ff84837f255b05eb08284d95de7c14666f73ba08c04643) |
| Pay Osprey 1 USDC by LEI from `/app` (demo account) | [5ea1dcf0…](https://stellar.expert/explorer/testnet/tx/5ea1dcf0683c376c41666e9d96be60337604d90baa66375e60a51dabfb7bab81) |
| Pay Osprey 1 USDC by LEI from `/app`, signed by a user's own wallet (Varial browser extension, formerly Freighter) | [d149d2a0…](https://stellar.expert/explorer/testnet/tx/d149d2a04c567d652a752a5a42cbf5ec09d44bb5c66c8a63d2c24b7e2fdccfac) |
| Pay Osprey 0.1 USDC by LEI from `/app` on a phone, signed in the Varial mobile app over WalletConnect | [3c46e95b…](https://stellar.expert/explorer/testnet/tx/3c46e95bded6e4bdd56b63aa63be6afd6852f817451edbc7d18b9236f3d1624b) |
| Bind PT Perdana Lintas Samudra (926900B3A5F7650E3741), used for the "Skip the wait" attack | [55e1b4fa…](https://stellar.expert/explorer/testnet/tx/55e1b4fa99cfc14ff87d182c7e2e5ae799b438d107c4db320683f25deef97d57) |
| Bind PT Gedung Konstruksi Indonesia (926900DD8E2DBB318852), "claim twice" tile | [af87c6be…](https://stellar.expert/explorer/testnet/tx/af87c6be13f68731c502d17f960d24e4cbe821db03e3a919b38acda439bc0341) |
| Second claim on it → `Frozen` | [361e6a4a…](https://stellar.expert/explorer/testnet/tx/361e6a4aff9dbf898ce48fcedc17577c8cb0e9708300142678da6c9e1eb8c8b4) |
| Verifier lifts that freeze and keeps the bound address (`unfreeze`). The app does this about a minute after each claim, so the tile starts from `Verified` | [f0f6e187…](https://stellar.expert/explorer/testnet/tx/f0f6e187ecbf62de4b2695019b8d7febf21229b8455e1f6134e7d270ec2ed382) |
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
