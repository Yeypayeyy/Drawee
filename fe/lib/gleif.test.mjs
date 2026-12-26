import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isName, searchWords, toCompany } from "./gleif.ts";

const OSPREY = "648800H9FY4X3GLNAR55";

test("tells a company name from a mistyped address or LEI", () => {
  for (const s of ["Osprey Shipping", "3M", "7-Eleven", "gojek", "Donaudampfschiffahrtsgesellschaft", "株式会社"]) assert.equal(isName(s), true, s);
  for (const s of ["", " ", "x", OSPREY.slice(1), OSPREY.toLowerCase(), "GB3SODHFOHR6RA5GZA6H5WEFQFTYMWDB3SQOES7IYZCVZ7643LMWTN7"]) assert.equal(isName(s), false, s);
});

test("drops the punctuation GLEIF would read as 'or'", () => {
  assert.equal(searchWords("  Gedung Konstruksi, PT. "), "Gedung Konstruksi PT");
  assert.equal(searchWords("Marks & Spencer"), "Marks & Spencer");
});

test("reads a real GLEIF record", () => {
  const file = JSON.parse(readFileSync(new URL(`../../be/data/gleif/${OSPREY}.json`, import.meta.url), "utf8"));
  assert.deepEqual(toCompany(file.data ?? file), { lei: OSPREY, name: "OSPREY SHIPPING LIMITED", country: "GB", number: "01440983", current: true });
});
