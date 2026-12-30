import { test } from "node:test";
import assert from "node:assert/strict";
import { shareLink } from "../shareLink.ts";

const content = { title: "Kino", text: "Kino – Berlin", url: "https://example.org/?kino=a-1" };

/** A clipboard that records what was written to it. */
function fakeClipboard() {
  const written: string[] = [];
  return { written, writeText: async (text: string) => void written.push(text) };
}

const rejects = (name: string) => async () => {
  throw Object.assign(new Error(name), { name });
};

test("uses the share sheet where there is one", async () => {
  const clipboard = fakeClipboard();
  const shared: unknown[] = [];
  const share = async (data: unknown) => void shared.push(data);
  assert.equal(await shareLink(content, { share, clipboard }), "shared");
  assert.deepEqual(shared, [content]);
  assert.deepEqual(clipboard.written, []);
});

test("copies the link without a share sheet (desktop Firefox)", async () => {
  const clipboard = fakeClipboard();
  assert.equal(await shareLink(content, { clipboard }), "copied");
  assert.deepEqual(clipboard.written, [content.url]);
});

test("closing the share sheet does not copy", async () => {
  const clipboard = fakeClipboard();
  const nav = { share: rejects("AbortError"), clipboard };
  assert.equal(await shareLink(content, nav), "cancelled");
  assert.deepEqual(clipboard.written, []);
});

test("copies when the share sheet refuses or fails", async () => {
  const refusing = fakeClipboard();
  const share = async () => assert.fail("share must not be called");
  assert.equal(
    await shareLink(content, { share, canShare: () => false, clipboard: refusing }),
    "copied",
  );
  const failing = fakeClipboard();
  assert.equal(
    await shareLink(content, { share: rejects("NotAllowedError"), clipboard: failing }),
    "copied",
  );
  assert.deepEqual(failing.written, [content.url]);
});

test("reports failure when the link can't be copied either", async () => {
  assert.equal(await shareLink(content, {}), "failed");
  const clipboard = { writeText: rejects("NotAllowedError") };
  assert.equal(await shareLink(content, { clipboard }), "failed");
});
