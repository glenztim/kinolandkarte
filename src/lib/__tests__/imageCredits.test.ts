import { test } from "node:test";
import assert from "node:assert/strict";
import { PEXELS_URL, creditForPhoto, creditForPlaceholder } from "../imageCredits.ts";

test("a photo credit carries author, license and links as they are", () => {
  const c = creditForPhoto("c1", "Zoo Palast", {
    author: "Wiki05",
    license: "CC0",
    license_url: null,
    source_url: "https://commons.wikimedia.org/wiki/File:X.jpg",
  });
  assert.deepEqual(c, {
    key: "c1",
    cinemaName: "Zoo Palast",
    author: "Wiki05",
    license: "CC0",
    licenseUrl: null,
    sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg",
    isPlaceholder: false,
  });
});

test("a placeholder credit is marked and never invents an author", () => {
  const c = creditForPlaceholder("c2", "Kino", "/images/fallbacks/imax-cinema.jpg");
  assert.equal(c.isPlaceholder, true);
  assert.equal(c.author, null);
  assert.equal(c.sourceUrl, PEXELS_URL);
  // unknown file: still a placeholder, still pexels.com
  assert.equal(creditForPlaceholder("c3", "K", "/x/unknown.jpg").isPlaceholder, true);
});
