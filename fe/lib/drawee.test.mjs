import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { ERRORS, invoiceHash, isLei, toUnits } from "./drawee.ts";

const OSPREY = "648800H9FY4X3GLNAR55";

test("accepts every LEI the project uses", () => {
  const files = readdirSync(new URL("../../be/data/gleif/", import.meta.url));
  assert.ok(files.length > 5);
  for (const f of files) assert.ok(isLei(f.replace(".json", "")), f);
});

test("refuses a typo in any position", () => {
  for (let i = 0; i < OSPREY.length; i++) {
    const typo = OSPREY[i] === "7" ? "8" : "7";
    assert.equal(isLei(OSPREY.slice(0, i) + typo + OSPREY.slice(i + 1)), false, `position ${i}`);
  }
});

test("refuses other shapes", () => {
  const address = "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7E";
  for (const s of ["", OSPREY.slice(1), OSPREY + "0", OSPREY.toLowerCase(), ` ${OSPREY}`, address]) assert.equal(isLei(s), false, s);
});

test("turns a USDC amount into units of 0.0000001", () => {
  assert.equal(toUnits("0.1"), 1_000_000n);
  assert.equal(toUnits("1"), 10_000_000n);
  assert.equal(toUnits(".0000001"), 1n);
  assert.equal(toUnits(""), 0n);
  assert.equal(toUnits("."), 0n);
});

test("an amount that is not a plain number is 0, never a payment", () => {
  for (const s of ["-0.5", "-1", "+1", "0x1", "1e3", "0.1.9", "0,5", "0.12345678", "abc"]) assert.equal(toUnits(s), 0n, s);
});

test("an invoice number becomes its sha256, and an empty one is left out", () => {
  const hex = Buffer.from(invoiceHash(" INV-2026-118 ")).toString("hex"); // printf INV-2026-118 | sha256sum
  assert.equal(hex, "966472bec6e0c9ddbe7480968cff3a2689763c3c689cbf5adb6eede8845d2368");
  assert.equal(invoiceHash("  "), undefined);
});

test("names every contract error as the contract does", () => {
  const rust = readFileSync(new URL("../../sc/contracts/registry/src/lib.rs", import.meta.url), "utf8");
  const [, body] = rust.match(/pub enum Error \{([^}]*)\}/);
  assert.deepEqual(Object.fromEntries([...body.matchAll(/^\s*(\w+) = (\d+),/gm)].map(([, name, code]) => [code, name])), { ...ERRORS });
});
