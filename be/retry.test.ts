import assert from "node:assert/strict";
import { test } from "node:test";
import { retrying } from "./retry.ts";

const send = { method: "POST", body: '{"method":"sendTransaction"}' };
const answer = (result: object) => () => new Response(JSON.stringify({ result }));
const dropped = () => {
  throw new TypeError("fetch failed");
};
/** Plays the answers in order, then repeats the last one. */
const network = (...answers: (() => Response)[]) => {
  const net = { calls: 0, fetch: (async () => answers[Math.min(net.calls++, answers.length - 1)]()) as typeof fetch };
  return net;
};
const badSeq = () => {
  const b = Buffer.alloc(16); // fee (int64), code (int32), ext
  b.writeInt32BE(-5, 8);
  return b.toString("base64");
};

test("tries again after a dropped connection, a busy gateway and a body cut halfway", async () => {
  const cut = () => new Response(new ReadableStream({ start: (c) => c.error(new TypeError("terminated")) }));
  const net = network(dropped, () => new Response("", { status: 503 }), cut, () => new Response("hello"));
  assert.equal(await (await retrying(net.fetch, 1000, 0)("https://x")).text(), "hello");
  assert.equal(net.calls, 4);
});

test("gives up in the end, and does not repeat a real refusal", async () => {
  await assert.rejects(retrying(network(dropped).fetch, 0, 0)("https://x"), /fetch failed/);
  const refusal = network(() => new Response("no", { status: 400 }));
  assert.equal((await retrying(refusal.fetch, 1000, 0)("https://x")).status, 400);
  assert.equal(refusal.calls, 1);
});

test("a transaction whose answer was lost counts as sent when the network already has it", async () => {
  for (const known of [{ status: "DUPLICATE", hash: "ab" }, { status: "ERROR", hash: "ab", errorResultXdr: badSeq() }]) {
    const r = await retrying(network(dropped, answer(known)).fetch, 1000, 0)("https://x", send);
    assert.deepEqual(((await r.json()) as { result: object }).result, { status: "PENDING", hash: "ab" });
  }
});

test("the same answers to a first attempt are left alone", async () => {
  const known = { status: "ERROR", hash: "ab", errorResultXdr: badSeq() };
  const r = await retrying(network(answer(known)).fetch, 1000, 0)("https://x", send);
  assert.deepEqual(((await r.json()) as { result: object }).result, known);
});

test("sends a transaction again when the network says TRY_AGAIN_LATER", async () => {
  const net = network(answer({ status: "TRY_AGAIN_LATER", hash: "ab" }), answer({ status: "PENDING", hash: "ab" }));
  const r = await retrying(net.fetch, 1000, 0)("https://x", send);
  assert.deepEqual(((await r.json()) as { result: object }).result, { status: "PENDING", hash: "ab" });
  assert.equal(net.calls, 2);
});
