import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ERRORS, contractError } from "./chain.ts";

test("names every contract error as the contract does", () => {
  const rust = readFileSync(new URL("../sc/contracts/registry/src/lib.rs", import.meta.url), "utf8");
  const [, body] = rust.match(/pub enum Error \{([^}]*)\}/)!;
  const names = [...body.matchAll(/^\s*(\w+) = (\d+),/gm)].map(([, name, code]) => [+code, name]);
  assert.deepEqual(names, [...ERRORS.entries()].slice(1));
});

test("reads the code out of a failed simulation", () => {
  assert.equal(contractError(new Error("HostError: Error(Contract, #5)\nEvent log")), "#5 Frozen");
  assert.equal(contractError(new Error("fetch failed\n  at x")), "fetch failed");
});
