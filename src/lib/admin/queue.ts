import "server-only";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { countPendingPhotos } from "./photos";
import type { ResearchInfo } from "./research";
import { getSuspicionReasons } from "./suspicion";
import {
  PINNED_QUICK_TAGS,
  QUICK_TAG_COUNT,
  VERIFY_FIELD_KEYS,
  VERIFY_KEYS,
  type VerifyFieldKey,
  type VerifyValues,
} from "./verifyFields";
import type { Filters, QueueMode, QueueStatus } from "./urls";

/** Everything the verify page needs about one cinema. */
export interface QueueCinema extends VerifyValues {
  id: string;
  name: string;
  city: string | null;
  website: string | null;
  postcode: string | null;
  latitude: number;
  longitude: number;
  google_rating: number | null;
  google_user_ratings_total: number | null;
  screen_count: number | null;
  is_open_air: boolean;
  is_drive_in: boolean;
  metadata: { google_place_id?: string } | null;
  verified_at: string | null;
  verified_notes: string | null;
  /** cinema_images rows with status 'pending' (not a cinemas column). */
  pending_photos: number;
}

const COLUMNS = [
  "id", "name", "city", "website", "postcode", "latitude", "longitude",
  "google_rating", "google_user_ratings_total", "screen_count",
  "is_open_air", "is_drive_in", "metadata", "verified_at", "verified_notes",
  ...VERIFY_KEYS,
].join(",");

/** Thrown when verified_at / verified_notes don't exist yet. */
export class MigrationMissingError extends Error {}

/**
 * Loads ALL cinemas (~1,800 rows, well under 1 MB). Loading everything keeps
 * the code simple: filtering, sorting and "x of N" are then plain array
 * operations in TypeScript instead of clever SQL.
 * Supabase returns max 1,000 rows per request, hence the paging loop.
 */
export async function loadAllCinemas(): Promise<QueueCinema[]> {
  const PAGE = 1000;
  const all: QueueCinema[] = [];
  const pendingPhotos = await countPendingPhotos();

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await getSupabaseAdmin()
      .from("cinemas")
      .select(COLUMNS)
      .order("id") // stable order, so pages don't overlap
      .range(from, from + PAGE - 1);

    if (error) {
      // 42703 = Postgres "undefined_column": the migration wasn't run yet.
      if (error.code === "42703") throw new MigrationMissingError(error.message);
      throw new Error(`Supabase: ${error.message}`);
    }

    // The client has no generated DB types, so we state the shape ourselves.
    // (`tags` and `languages` can be NULL in the database; the tool treats that as an empty list.)
    for (const row of data as unknown as QueueCinema[]) {
      all.push({
        ...row,
        tags: row.tags ?? [],
        languages: row.languages ?? [],
        pending_photos: pendingPhotos.get(row.id) ?? 0,
      });
    }
    if (data.length < PAGE) break;
  }
  return all;
}

/** Cities with cinema counts, for the filter dropdown. */
export function listCities(all: QueueCinema[]): { city: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const c of all) {
    if (c.city) counts.set(c.city, (counts.get(c.city) ?? 0) + 1);
  }
  return [...counts]
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => a.city.localeCompare(b.city, "de"));
}

/**
 * Every tag currently in use, most common first. The tag editor suggests
 * these, and reuses their exact spelling, so "isense" can't become a second
 * variant next to "iSense".
 */
export function listTags(all: QueueCinema[]): string[] {
  return listTagCounts(all).map((t) => t.tag);
}

/** Every tag with the number of cinemas that have it, most used first. */
export function listTagCounts(all: QueueCinema[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const c of all) for (const tag of c.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** The tags for the quick chips: pinned ones first, then the most used, `QUICK_TAG_COUNT` in total. */
export function listQuickTags(all: QueueCinema[]): { tag: string; count: number }[] {
  const counts = listTagCounts(all);
  const pinned = PINNED_QUICK_TAGS.map((tag) => ({ tag, count: counts.find((t) => t.tag === tag)?.count ?? 0 }));
  const rest = counts.filter((t) => !PINNED_QUICK_TAGS.includes(t.tag));
  return [...pinned, ...rest].slice(0, QUICK_TAG_COUNT);
}

/**
 * The ordered queue (reviewed cinemas included, so we can count them).
 * Always: most Google ratings first, rows without ratings last.
 * In "suspicious" mode, cinemas with more red flags go above that.
 */
export function buildQueue(
  all: QueueCinema[],
  {
    city,
    mode,
    research,
  }: { city?: string; mode: QueueMode; research?: Map<string, ResearchInfo> | null },
): QueueCinema[] {
  const rows = city ? all.filter((c) => c.city === city) : [...all];

  // Compute each score once instead of inside the comparator.
  const suspicion = new Map(
    rows.map((c) => [c.id, getSuspicionReasons(c, research?.get(c.id)).length]),
  );
  const score = (c: QueueCinema) => (mode === "suspicious" ? suspicion.get(c.id)! : 0);
  const ratings = (c: QueueCinema) => c.google_user_ratings_total ?? -1;

  return rows.sort((a, b) => score(b) - score(a) || ratings(b) - ratings(a));
}

/** Does the cinema pass the "Has" chips, the tag and the photo filter? (City is handled by buildQueue, status separately.) */
export function matchesSelection(c: QueueCinema, f: Pick<Filters, "has" | "match" | "tags" | "photos">): boolean {
  const hasOk =
    f.has.length === 0 || (f.match === "any" ? f.has.some((k) => c[k]) : f.has.every((k) => c[k]));
  const photosOk = f.photos !== "pending" || c.pending_photos > 0;
  return hasOk && photosOk && f.tags.every((t) => c.tags.includes(t));
}

export function matchesStatus(c: QueueCinema, status: QueueStatus): boolean {
  return status === "all" || (status === "reviewed") === Boolean(c.verified_at);
}

/**
 * For every flag: how many cinemas have it, among those that pass the city, status, tag and photo
 * filters (the "Has" chips themselves are left out, so a chip shows what clicking it would add).
 * `ordered` is already city-filtered.
 */
export function countFlags(
  ordered: QueueCinema[],
  f: Pick<Filters, "tags" | "status" | "photos">,
): Record<VerifyFieldKey, number> {
  const counts = Object.fromEntries(VERIFY_FIELD_KEYS.map((k) => [k, 0])) as Record<VerifyFieldKey, number>;
  for (const c of ordered) {
    if (!matchesStatus(c, f.status) || !matchesSelection(c, { ...f, has: [], match: "all" })) continue;
    for (const k of VERIFY_FIELD_KEYS) if (c[k]) counts[k] += 1;
  }
  return counts;
}

/**
 * The cinema to show now: the first one that passes `keep`, after `afterId`,
 * wrapping around to the start.
 *
 * `ordered` is the full ordered list (city applied, but NOT the other filters). The position of
 * `afterId` is looked up there, not in the filtered list: the cinema you just saved may already
 * have dropped out of the filters (it is now reviewed, or you switched its IMAX flag off), and
 * we still need to know where it was. Returns null when nothing is left.
 */
export function pickCurrent(
  ordered: QueueCinema[],
  afterId: string | undefined,
  keep: (c: QueueCinema) => boolean,
): QueueCinema | null {
  const afterIndex = afterId ? ordered.findIndex((c) => c.id === afterId) : -1;
  const rotated = [...ordered.slice(afterIndex + 1), ...ordered.slice(0, afterIndex + 1)];
  return rotated.find(keep) ?? null;
}
