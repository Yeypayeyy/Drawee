import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dataFile, sameFacts, toRecord } from "./gleif.ts";

const read = (lei: string) => readFileSync(dataFile(lei));

test("builds the record the verifier signs from a real GLEIF file", () => {
  const bytes = read("648800H9FY4X3GLNAR55");
  const { source_hash, ...facts } = toRecord(bytes);
  assert.deepEqual(facts, {
    legal_name: "OSPREY SHIPPING LIMITED",
    registered_as: "01440983",
    reg_status: "ISSUED",
    next_renewal: BigInt(Date.parse(JSON.parse(bytes.toString()).attributes.registration.nextRenewalDate) / 1000),
  });
  assert.deepEqual(source_hash, createHash("sha256").update(bytes).digest());
});

test("reads a whole API response like the bare `data` object", () => {
  const bare = read("648800H9FY4X3GLNAR55");
  const whole = Buffer.from(`{"meta":{},"data":${bare}}`);
  assert.ok(sameFacts(toRecord(whole), toRecord(bare)));
  assert.notDeepEqual(toRecord(whole).source_hash, toRecord(bare).source_hash);
});

test("a record without a renewal date is an error, not a date", () => {
  const j = JSON.parse(read("648800H9FY4X3GLNAR55").toString());
  j.attributes.registration.nextRenewalDate = null;
  assert.throws(() => toRecord(Buffer.from(JSON.stringify(j))));
});

test("notices each fact that changed", () => {
  const r = toRecord(read("648800H9FY4X3GLNAR55"));
  assert.ok(sameFacts(r, { ...r }));
  for (const change of [{ legal_name: "X" }, { registered_as: "X" }, { reg_status: "LAPSED" }, { next_renewal: 0n }])
    assert.ok(!sameFacts(r, { ...r, ...change }), Object.keys(change)[0]);
});
