import { test } from "node:test";
import assert from "node:assert/strict";
import { applyListSort } from "../listSort.ts";

const entry = (name: string, kino_score: number | null) => ({ cinema: { name, kino_score } });
const names = (entries: { cinema: { name: string } }[]) => entries.map((e) => e.cinema.name);

test("distance keeps the incoming order", () => {
  const list = [entry("C", 10), entry("A", 90), entry("B", null)];
  assert.deepEqual(names(applyListSort(list, "distance")), ["C", "A", "B"]);
});

test("score: best first, unscored last, ties keep incoming order", () => {
  const list = [entry("near-null", null), entry("near-50", 50), entry("far-90", 90), entry("far-50", 50)];
  assert.deepEqual(names(applyListSort(list, "score")), ["far-90", "near-50", "far-50", "near-null"]);
});

test("az / za sort by name with German collation", () => {
  const list = [entry("Zoo Palast", null), entry("Äpfel-Kino", null), entry("Babylon", null)];
  assert.deepEqual(names(applyListSort([...list], "az")), ["Äpfel-Kino", "Babylon", "Zoo Palast"]);
  assert.deepEqual(names(applyListSort([...list], "za")), ["Zoo Palast", "Babylon", "Äpfel-Kino"]);
});
