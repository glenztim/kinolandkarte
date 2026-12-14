import { test } from "node:test";
import assert from "node:assert/strict";
import { compareByScoreDesc, getTier } from "../cinemaScore.ts";

test("getTier: null / invalid score has no tier", () => {
  assert.equal(getTier(null), null);
  assert.equal(getTier(undefined), null);
  assert.equal(getTier(Number.NaN), null);
});

test("getTier: cut-offs are inclusive, just below falls to the next tier", () => {
  assert.equal(getTier(100), "S");
  assert.equal(getTier(99.9), "A+");
  assert.equal(getTier(85), "A+");
  assert.equal(getTier(84.9), "A");
  assert.equal(getTier(70), "A");
  assert.equal(getTier(60), "B+");
  assert.equal(getTier(50), "B");
  assert.equal(getTier(40), "C+");
  assert.equal(getTier(30), "C");
  assert.equal(getTier(29.9), "D");
  assert.equal(getTier(0), "D");
});

test("compareByScoreDesc: higher first, nulls last, ties keep order", () => {
  const sorted = [null, 40, 90.5, null, 40, 70].sort(compareByScoreDesc);
  assert.deepEqual(sorted, [90.5, 70, 40, 40, null, null]);
});
