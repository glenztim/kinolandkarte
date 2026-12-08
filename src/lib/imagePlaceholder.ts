/**
 * Placeholder for `next/image` (`placeholder="blur"`) while a remote photo
 * loads. Next.js can't derive a blur for remote images, and the database
 * stores none, so this is one tiny dark gradient (matching the `bg-slate-900`
 * of the image boxes) shared by all photos. The boxes have fixed sizes
 * (`fill` inside a sized container), so the layout does not shift either way;
 * this only avoids a flash of empty background.
 *
 * A real per-photo blur would have to be computed at import time and stored
 * next to the image row.
 */
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 5">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0" stop-color="#1e293b"/><stop offset="1" stop-color="#0f172a"/>' +
  "</linearGradient></defs>" +
  '<rect width="8" height="5" fill="url(#g)"/></svg>';

export const BLUR_DATA_URL = `data:image/svg+xml;base64,${btoa(svg)}`;
