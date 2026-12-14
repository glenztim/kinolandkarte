/**
 * Link to the revision history of a Wikipedia article ("Autoren" in the credit
 * line: the page that names everyone who wrote the text, as CC BY-SA asks).
 *
 * `articleUrl` is the `wikipedia_entry` the API passes on (https, *.wikipedia.org).
 * Works for both URL shapes: `/wiki/Title` gets `?action=history`, and
 * `/w/index.php?title=Title` keeps its query and gets `action=history` added.
 * Fragments (`#Section`) are dropped. null for anything that is not a URL.
 */
export function wikipediaHistoryUrl(articleUrl: string): string | null {
  try {
    const url = new URL(articleUrl);
    url.hash = "";
    url.searchParams.set("action", "history");
    return url.toString();
  } catch {
    return null;
  }
}
