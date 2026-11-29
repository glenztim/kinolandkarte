import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";
import type { ResearchInfo } from "./research";
import { getSuspicionReasons } from "./suspicion";
import { VERIFY_KEYS, type VerifyValues } from "./verifyFields";
import type { QueueMode } from "./urls";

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

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseAdmin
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
      all.push({ ...row, tags: row.tags ?? [], languages: row.languages ?? [] });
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
  const counts = new Map<string, number>();
  for (const c of all) for (const tag of c.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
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

/**
 * The cinema to show now: the first UNREVIEWED one after `afterId`,
 * wrapping around to the start. Without `afterId`, simply the first
 * unreviewed one. Returns null when everything is reviewed.
 */
export function pickCurrent(queue: QueueCinema[], afterId?: string): QueueCinema | null {
  const afterIndex = afterId ? queue.findIndex((c) => c.id === afterId) : -1;
  const rotated = [...queue.slice(afterIndex + 1), ...queue.slice(0, afterIndex + 1)];
  return rotated.find((c) => !c.verified_at) ?? null;
}
