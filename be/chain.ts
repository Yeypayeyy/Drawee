// Testnet plumbing shared by the verifier and the demo.
import { contract, Keypair, Networks, rpc } from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const PASSPHRASE = Networks.TESTNET;
/** The registry the web app uses (real Circle testnet USDC). */
export const SHARED_CONTRACT = process.env.DRAWEE_CONTRACT ?? "CDDR3H4KTWU7GWP3PUJABQ5FQALOCGUHWLW6R2EPNIEVAKWQVIZ55OZY";
/** sha256 of sc/target/wasm32v1-none/release/drawee_registry.wasm, as built by `stellar contract build`. */
export const WASM_HASH = "9a834e5e40565d5eb859b85b048483dd290a3b45a2ba953e06becf816ebbf32d";

export const server = new rpc.Server(RPC_URL);
export const txUrl = (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const contractUrl = (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`;

/** Same order as `Error` in sc/contracts/registry/src/lib.rs. */
const ERRORS = [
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
  if (r.status === "ERROR") throw new Error(`rejected before ledger: ${r.errorResult?.result().switch().name}`);
  const done = await server.pollTransaction(r.hash, { attempts: 30 });
  return { hash: r.hash, status: String(done.status) };
}
