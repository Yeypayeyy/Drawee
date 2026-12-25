# Proof on testnet

Every transaction behind the claims in the [README](README.md#proof-on-testnet), on the shared registry
[`CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY`](https://stellar.expert/explorer/testnet/contract/CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY).
The addresses are this project's keys, not the companies'. The swap attack is the only one that failed, as it should.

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
