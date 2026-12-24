import assert from "node:assert/strict";
import { test } from "node:test";
import { limiter } from "./limit.ts";

test("blocks past the limit, per key, until the window moves on", () => {
  const wait = limiter(2, 10_000);
  assert.equal(wait("a", 0), 0);
  assert.equal(wait("a", 4_000), 0);
  assert.equal(wait("a", 5_000), 5); // the first hit leaves the window at 10 s
  assert.equal(wait("b", 5_000), 0);
  assert.equal(wait("a", 10_000), 0); // refused calls are not counted
  assert.equal(wait("a", 10_001), 4);
});
