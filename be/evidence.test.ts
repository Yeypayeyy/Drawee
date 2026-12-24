// node evidence.test.ts
import assert from "node:assert/strict";
import { checks, type Site } from "./evidence.ts";

const [A, B] = ["G" + "A".repeat(55), "G" + "B".repeat(55)];
const co = { name: "PAYPAL, INC.", number: "3014267", country: "US" };
const site: Site = { ev: true, name: "PayPal, Inc.", number: "3014267", country: "US", status: 200, toml: `VERSION="2.0.0"\nACCOUNTS=[\n  "${A}"\n]` };
const failed = (s: Partial<Site>, c = co, address: string | undefined = A) => checks(c, { ...site, ...s }, address).flatMap(([, ok], i) => (ok ? [] : [i]));

assert.deepEqual(failed({}), []);
assert.deepEqual(failed({ ev: false }), [0]);
assert.deepEqual(failed({ number: "999" }), [1]);
assert.deepEqual(failed({ country: "GB" }), [2]);
assert.deepEqual(failed({ name: "PayPal Holdings, Inc." }), [3]);
assert.deepEqual(failed({}, co, B), [4]);
assert.deepEqual(failed({ status: 404 }), [4]);
assert.deepEqual(failed({ toml: `# ACCOUNTS=["${A}"]` }), [4]);
assert.deepEqual(failed({ toml: `ACCOUNTS=[\n# "${A}"\n]` }), [4]);
assert.deepEqual(failed({ toml: `DOCUMENTATION="${A}"` }), [4]);
assert.deepEqual(failed({ number: undefined }, { ...co, number: "" }), [1]); // both missing is not a match
assert.equal(checks(co, site, undefined)[4][1], false);
console.log("evidence: ok");
