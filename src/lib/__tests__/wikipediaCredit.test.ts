import { test } from "node:test";
import assert from "node:assert/strict";
import { wikipediaHistoryUrl } from "../wikipediaCredit.ts";

test("history link for /wiki/ and index.php article URLs", () => {
  assert.equal(
    wikipediaHistoryUrl("https://de.wikipedia.org/wiki/Lichtburg_(Essen)"),
    "https://de.wikipedia.org/wiki/Lichtburg_(Essen)?action=history",
  );
  assert.equal(
    wikipediaHistoryUrl("https://de.wikipedia.org/w/index.php?title=Zoo_Palast&oldid=1#Geschichte"),
    "https://de.wikipedia.org/w/index.php?title=Zoo_Palast&oldid=1&action=history",
  );
  assert.equal(wikipediaHistoryUrl("not a url"), null);
});
