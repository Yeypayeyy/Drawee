// What the demo endpoint does with bad requests: `npm run test:api`, with the app running (SITE, or http://localhost:3000).
// Nothing here can pay, with or without the demo keys, so CI runs it.
import assert from "node:assert/strict";
import { test } from "node:test";

const SITE = process.env.SITE ?? "http://localhost:3000";
const LEI = "648800H9FY4X3GLNAR55";
const post = async (body) => {
  const r = await fetch(`${SITE}/api/demo`, { method: "POST", body });
  return { status: r.status, answer: await r.json() };
};

test("refuses what is not one of its actions", async () => {
  for (const body of ["", "not json", "null", "{}", '{"action":"unfreeze"}', '{"action":"constructor"}'])
    assert.deepEqual(await post(body), { status: 400, answer: { error: "Unknown action" } }, body);
});

test("refuses any amount outside 0 to 1 USDC", async () => {
  for (const amount of ["-0.5", "1.0000001", "abc"])
    assert.deepEqual(await post(JSON.stringify({ action: "pay", lei: LEI, amount })), { status: 400, answer: { error: "Demo payments are 0 to 1 USDC" } }, amount);
});

test("refuses an invoice number that is not a short text", async () => {
  // Two only: with the three amounts above that is 5, the most payments an hour the endpoint takes.
  for (const invoice of [7, "x".repeat(65)])
    assert.deepEqual(await post(JSON.stringify({ action: "pay", lei: LEI, amount: "0.1", invoice })), { status: 400, answer: { error: "An invoice number has at most 64 characters" } }, String(invoice));
});

test("only the contract's own answer counts as a refusal", async () => {
  const { status, answer } = await post('{"action":"lapsed"}');
  if (status === 200) assert.deepEqual(answer, { refused: "#6 Lapsed" });
  else assert.match(answer.error, /^Not run: this copy of the app has no demo keys/); // As in a fresh clone.
});
