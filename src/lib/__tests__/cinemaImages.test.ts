import { test } from "node:test";
import assert from "node:assert/strict";
import { toDisplayImages } from "../cinemaImages.ts";
import type { CinemaImageRow } from "../cinemaImages.ts";
import { buildImageUrl } from "../imageUrl.ts";

function row(over: Partial<CinemaImageRow> = {}): CinemaImageRow {
  return {
    id: "a", cinema_id: "c", storage_key: "commons/x-123456789abc", width: 1600, height: 1067, blur_data_url: "data:image/webp;base64,AA",
    author: "Anna", author_override: null, license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/",
    source_url: "https://commons.wikimedia.org/wiki/File:X.jpg", low_res: false, is_primary: true, status: "approved", created_at: "2026-01-01",
    ...over,
  };
}

test("only approved rows with a storage_key are shown", () => {
  const out = toDisplayImages([
    row({ id: "ok" }),
    row({ id: "pending", status: "pending" }),
    row({ id: "rejected", status: "rejected" }),
    row({ id: "nostatus", status: null }),
    row({ id: "nokey", storage_key: null }),
    row({ id: "emptykey", storage_key: "  " }),
    row({ id: "nosize", width: null }),
  ]);
  assert.deepEqual(out.map((i) => i.id), ["ok"]);
});

test("author = author_override if set, else author; the override itself is not sent on", () => {
  const [a] = toDisplayImages([row({ author: "Commons Name", author_override: "  Handschriftlich " })]);
  assert.equal(a.author, "Handschriftlich");
  assert.ok(!("author_override" in a) && !("status" in a));
  const [b] = toDisplayImages([row({ author: "Commons Name", author_override: "" })]);
  assert.equal(b.author, "Commons Name");
  // an approved row with no author at all is not shown (no anonymous credit line)
  assert.equal(toDisplayImages([row({ author: null })]).length, 0);
  assert.equal(toDisplayImages([row({ author: null, author_override: "Anna" })]).length, 1);
});

test("license is required, its link is optional; source link must be http(s)", () => {
  assert.equal(toDisplayImages([row({ license: null })]).length, 0);
  assert.equal(toDisplayImages([row({ source_url: null })]).length, 0);
  assert.equal(toDisplayImages([row({ source_url: "javascript:alert(1)" })]).length, 0);
  const [pd] = toDisplayImages([row({ license: "Public domain", license_url: null })]);
  assert.equal(pd.license, "Public domain");
  assert.equal(pd.license_url, null);
  const [bad] = toDisplayImages([row({ license_url: "javascript:alert(1)" })]);
  assert.equal(bad.license_url, null);
});

test("low_res is passed through; primary first, then oldest first", () => {
  const out = toDisplayImages([
    row({ id: "late", is_primary: false, created_at: "2026-03-01" }),
    row({ id: "early", is_primary: false, created_at: "2026-02-01", low_res: true }),
    row({ id: "main", is_primary: true, created_at: "2026-09-01" }),
  ]);
  assert.deepEqual(out.map((i) => i.id), ["main", "early", "late"]);
  assert.equal(out[1].low_res, true);
  assert.equal(out[0].low_res, false);
  assert.deepEqual(toDisplayImages([]), []);
});

test("buildImageUrl: base + key + variant, trailing slashes tolerated, nothing without a base", () => {
  assert.equal(buildImageUrl("https://cdn.example.de", "commons/a-0123456789ab", 800), "https://cdn.example.de/commons/a-0123456789ab.800.webp");
  assert.equal(buildImageUrl("https://cdn.example.de/", "/commons/a-0123456789ab", 1600), "https://cdn.example.de/commons/a-0123456789ab.1600.webp");
  assert.equal(buildImageUrl("", "commons/a", 800), null);
  assert.equal(buildImageUrl("https://cdn.example.de", " ", 800), null);
});

test("author HTML from Commons extmetadata is reduced to plain text", () => {
  const [a] = toDisplayImages([row({ author: '<a href="//commons.wikimedia.org/wiki/User:Wiki05" title="User:Wiki05">Wiki05</a>' })]);
  assert.equal(a.author, "Wiki05");
  const [b] = toDisplayImages([row({ author: "Jos&#233; M&uuml;ller &amp; Co &lt;3&nbsp;<b>x</b>" })]);
  assert.equal(b.author, "José M&uuml;ller & Co <3 x"); // unknown entities stay as they are
  // only markup, nothing left: not shown
  assert.equal(toDisplayImages([row({ author: "<br/> " })]).length, 0);
});
