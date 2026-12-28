// Testnet plumbing shared by the verifier and the demo.
import { authorizeEntry, contract, hash, Keypair, Networks, rpc, xdr } from "@stellar/stellar-sdk";

// One dropped connection must not end a two-minute demo: try a request that got no answer up to 4 times in all.
// A transaction is only sent again when the connection was never made, so it cannot be submitted twice.
const once = globalThis.fetch;
const NEVER_CONNECTED = /UND_ERR_CONNECT_TIMEOUT|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/;
globalThis.fetch = async (input, init) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await once(input, init);
    } catch (e) {
      const sending = String(init?.body).includes('"sendTransaction"');
      const code = String((e as { cause?: { code?: string } }).cause?.code);
      if (attempt === 4 || init?.signal?.aborted || (sending && !NEVER_CONNECTED.test(code))) throw e;
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
};

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
/** The registry the web app uses (real Circle testnet USDC). */
export const SHARED_CONTRACT = process.env.DRAWEE_CONTRACT ?? "CAJCKFSPJP2SEPZVTMW7GHGJU4Y2FKDEPVIWTDS7WUKN3BHWYDL4AD7S";
/** sha256 of wasm/drawee_registry.wasm, as built by `stellar contract build` on Windows (CI rebuilds and compares). */
export const WASM_HASH = "8588c25cf6dc82fca3366906d3502a5173b1d9897316c46e52dc5b224cc88b24";
/** Same for sc/contracts/treasury: a company account (C...) where every officer must sign. */
export const TREASURY_WASM_HASH = "08a8b9cecffc1851f52d1e1d69be2e8e118d3bcdd3059ffbf10219920791ed8e";

export const server = new rpc.Server(RPC_URL);
export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const contractUrl = (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`;

/** Same order as `Error` in sc/contracts/registry/src/lib.rs. */
export const ERRORS = [
  "", "DelayTooShort", "NotBound", "AddressInUse", "NotIssued", "Frozen", "Lapsed", "NoPendingChange",
  "ChangeAlreadyPending", "DelayNotOver", "NotAllowed", "BadAmount", "BadLei", "NotFrozen",
];
export function contractError(e: unknown): string {
  const s = String((e as Error)?.message ?? e);
  const m = s.match(/Error\(Contract, #(\d+)\)/);
  return m ? `#${m[1]} ${ERRORS[+m[1]] ?? "token error"}` : s.split("\n")[0].slice(0, 160);
}

export const secret = (name: string) => {
  const s = process.env[name];
  if (!s) throw new Error(`${name} is not set (see be/.env.example)`);
  return Keypair.fromSecret(s);
};

type Tx = contract.AssembledTransaction<unknown>;
export type Methods = Record<string, (args: object) => Promise<Tx>>;

/** A client that signs as `kp` (the transaction source). */
export const clientFor = async (kp: Keypair, contractId: string) =>
  (await contract.Client.from({
    contractId,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: kp.publicKey(),
    ...contract.basicNodeSigner(kp, PASSPHRASE),
  })) as unknown as Methods;

/** A contract error comes back as a failed simulation, not a throw: turn it into one. */
export async function built(p: Promise<Tx>) {
  const tx = await p;
  if (tx.simulation && rpc.Api.isSimulationError(tx.simulation)) throw new Error(tx.simulation.error);
  return tx;
}

/** Adds the signature of a non-source address the call needs (e.g. the payout in `register`). */
export const cosign = (tx: Tx, kp: Keypair) =>
  tx.signAuthEntries({ address: kp.publicKey(), ...contract.basicNodeSigner(kp, PASSPHRASE) });

/** What `pay` publishes for an invoice number: its sha256. */
export const invoiceHash = (number: string) => hash(number);

/** Deploys a treasury contract account whose officers are `officers`. `payer` only pays the fee. */
export async function deployTreasury(payer: Keypair, officers: Keypair[]) {
  const tx = await contract.Client.deploy(
    { officers: officers.map((k) => k.rawPublicKey()) },
    { wasmHash: TREASURY_WASM_HASH, networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL, publicKey: payer.publicKey(), ...contract.basicNodeSigner(payer, PASSPHRASE) },
  );
  const s = await tx.signAndSend();
  return { id: s.result.options.contractId, hash: s.sendTransactionResponse!.hash };
}

/** `cosign` for a treasury: its officers sign the same payload, in the order the contract stores them. */
export async function cosignTreasury(tx: Tx, treasury: string, officers: Keypair[]) {
  await tx.signAuthEntries({
    address: treasury,
    authorizeEntry: (entry, _signer, validUntil, passphrase) =>
      authorizeEntry(
        entry,
        async (_preimage, payload) => ({
          signatureScVal: xdr.ScVal.scvVec(officers.map((k) => xdr.ScVal.scvBytes(k.sign(payload)))),
        }),
        validUntil,
        passphrase,
      ),
  });
  // Simulate again with the signatures, so the ledger entries `__check_auth` reads are in the footprint.
  await tx.simulate();
  return built(Promise.resolve(tx));
}

/** Methods that return `Result<T, Error>` come back wrapped in `Ok`. */
export const unwrap = (r: unknown) => (r as { unwrap?: () => unknown })?.unwrap?.() ?? r;

export async function send(tx: Tx) {
  const s = await tx.signAndSend();
  return { hash: s.sendTransactionResponse!.hash, result: unwrap(s.result) };
}

/** Sends a transaction that lacks a signature the contract needs, so the refusal is on-chain with a hash. */
export async function sendUnsigned(tx: Tx, kp: Keypair) {
  const t = tx.built!;
  t.sign(kp);
  const r = await server.sendTransaction(t);
  if (r.status === "ERROR") throw new Error(`rejected before ledger: ${r.errorResult?.result.type}`);
  const done = await server.pollTransaction(r.hash, { attempts: 30 });
  return { hash: r.hash, status: String(done.status) };
}
