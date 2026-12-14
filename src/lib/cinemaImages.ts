import type { CinemaImage } from "@/types/cinema";

/**
 * Which `cinema_images` rows may be shown, and in which shape. Everything the
 * UI renders goes through `toDisplayImages`.
 *
 * Source of truth is the review: only rows with status = 'approved' (set in the
 * review view, or the baseline of the 2026-08-31 import, re-validated by
 * scripts/commons-images). Replaces the former selectDisplayImages and the
 * CINEMA_EXTRA_IMAGES flag: more photos per cinema = more approved rows.
 */

/** Columns the API routes select (the embedded select of /api/cinemas/[id] uses the same list). */
export const IMAGE_COLUMNS =
  "id, cinema_id, storage_key, width, height, blur_data_url, author, author_override, license, license_url, source_url, low_res, is_primary, status, created_at";

/** A `cinema_images` row as selected with IMAGE_COLUMNS. */
export interface CinemaImageRow {
  id: string;
  cinema_id: string | null;
  storage_key: string | null;
  width: number | null;
  height: number | null;
  blur_data_url: string | null;
  author: string | null;
  /** Manual author from the review view; wins over `author`. Never sent to the client. */
  author_override: string | null;
  license: string | null;
  license_url: string | null;
  source_url: string | null;
  low_res: boolean | null;
  is_primary: boolean | null;
  status: string | null;
  created_at: string | null;
}

/** Only http(s) links are rendered, so a bad DB value can never become a `javascript:` URL. */
function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

const clean = (value: string | null): string | null => {
  const v = value?.trim();
  return v ? v : null;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
};

/**
 * Plain text of a Commons "Artist" value. extmetadata delivers HTML there
 * (`<a href=...>Name</a>`); tags are dropped, the common entities decoded,
 * whitespace collapsed. The result is only ever rendered as a React text node,
 * never as HTML. Returns null when nothing is left.
 */
export function plainText(value: string | null): string | null {
  if (!value) return null;
  const text = value
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
      if (entity[0] === "#") {
        const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
      }
      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, " ")
    .trim();
  return text || null;
}

/**
 * The displayable photos of ONE cinema, primary first, then oldest first.
 *
 * A row is shown only if
 * - status = 'approved' (the DB policy for the anon role says the same; this
 *   also holds when the server uses the service role, which ignores RLS);
 * - it has a storage_key and a usable size (the files exist);
 * - the attribution is there: author (override first), license and a link to
 *   the Commons file page. The license link is optional: public domain and
 *   "Copyrighted free use" have none and are shown as plain text.
 *
 * Idempotent in shape only for server use: the output has no `status` or
 * `author_override`, so it is not meant to be fed back in.
 */
export function toDisplayImages(rows: readonly CinemaImageRow[]): CinemaImage[] {
  const out: CinemaImage[] = [];
  for (const row of rows) {
    if (row.status !== "approved") continue;
    const storageKey = clean(row.storage_key);
    const author = plainText(row.author_override) ?? plainText(row.author);
    const license = clean(row.license);
    const sourceUrl = safeHttpUrl(row.source_url);
    if (!storageKey || !author || !license || !sourceUrl) continue;
    if (!row.width || !row.height || row.width <= 0 || row.height <= 0) continue;

    out.push({
      id: row.id,
      cinema_id: row.cinema_id,
      storage_key: storageKey,
      width: row.width,
      height: row.height,
      blur_data_url: row.blur_data_url,
      author,
      license,
      license_url: safeHttpUrl(row.license_url),
      source_url: sourceUrl,
      low_res: row.low_res === true,
      is_primary: row.is_primary,
    });
  }

  const created = new Map(rows.map((r) => [r.id, r.created_at ?? ""]));
  return out.sort(
    (a, b) =>
      Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)) ||
      (created.get(a.id) ?? "").localeCompare(created.get(b.id) ?? "") ||
      a.id.localeCompare(b.id),
  );
}
