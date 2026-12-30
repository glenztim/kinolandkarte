import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cinemaKey,
  cinemaShareUrl,
  findCinemaByKey,
  isCinemaKey,
  withCinema,
} from "../cinemaLink.ts";

const zoo = { id: "0b0e7c1e-0000-4000-8000-000000000001", slug: "zoo-palast-berlin-1" };
const noSlug = { id: "0b0e7c1e-0000-4000-8000-000000000002", slug: null };

test("a cinema is named by its slug, by its id if it has none", () => {
  assert.equal(cinemaKey(zoo), zoo.slug);
  assert.equal(cinemaKey(noSlug), noSlug.id);
  assert.equal(findCinemaByKey([zoo, noSlug], zoo.slug), zoo);
  assert.equal(findCinemaByKey([zoo, noSlug], noSlug.id), noSlug);
  assert.equal(findCinemaByKey([zoo], "gibt-es-nicht"), null);
  assert.equal(findCinemaByKey([zoo], null), null);
});

test("setting and removing the cinema keeps other parameters", () => {
  assert.equal(withCinema("", "a-1"), "?kino=a-1");
  assert.equal(withCinema("?utm=x", "a-1"), "?utm=x&kino=a-1");
  assert.equal(withCinema("?kino=b-2&utm=x", "a-1"), "?kino=a-1&utm=x");
  assert.equal(withCinema("?kino=b-2&utm=x", null), "?utm=x");
  assert.equal(withCinema("?kino=b-2", null), "");
});

test("the shared URL carries the cinema and nothing else", () => {
  assert.equal(
    cinemaShareUrl("https://example.org", "a-1"),
    "https://example.org/?kino=a-1",
  );
});

test("only slug-like values are looked up", () => {
  assert.ok(isCinemaKey(zoo.slug));
  assert.ok(isCinemaKey(noSlug.id));
  for (const value of [undefined, "", "Zoo Palast", "a/b", ["a", "b"], "x".repeat(121)]) {
    assert.equal(isCinemaKey(value), false);
  }
});
