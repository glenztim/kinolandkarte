import "server-only";
import { getSupabaseAdmin } from "./supabaseAdmin";
import { MigrationMissingError } from "./queue";

/** Logged values: booleans (flags), a 3D brand or null (has_3d), or a list (tags). */
export type LoggedValue = boolean | string | number | string[] | null;

export interface LogEntry {
  cinema_id: string;
  field: string;
  old_value: LoggedValue;
  new_value: LoggedValue;
  changed_at: string;
  cinemas: { name: string; city: string | null } | null; // joined via the foreign key
}

/** Loads the whole change log, newest first (paged: Supabase caps at 1,000 rows). */
export async function loadLog(): Promise<LogEntry[]> {
  const PAGE = 1000;
  const all: LogEntry[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await getSupabaseAdmin()
      .from("cinema_verification_log")
      .select("cinema_id, field, old_value, new_value, changed_at, cinemas(name, city)")
      .order("changed_at", { ascending: false })
      .range(from, from + PAGE - 1);

    if (error) {
      // Table missing: PostgREST says PGRST205, Postgres says 42P01.
      if (error.code === "PGRST205" || error.code === "42P01") {
        throw new MigrationMissingError(error.message);
      }
      throw new Error(`Supabase: ${error.message}`);
    }
    all.push(...(data as unknown as LogEntry[]));
    if (data.length < PAGE) break;
  }
  return all;
}

/** How many cinemas have been reviewed so far (verified_at is set). */
export async function countVerified(): Promise<number> {
  const { count, error } = await getSupabaseAdmin()
    .from("cinemas")
    .select("id", { count: "exact", head: true })
    .not("verified_at", "is", null);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return count ?? 0;
}

export interface ReviewedCinema {
  id: string;
  name: string;
  city: string | null;
  verified_at: string;
}

/**
 * The most recently reviewed cinemas, newest first. Unlike the change log this also
 * contains cinemas that were confirmed without any correction.
 */
export async function loadRecentlyReviewed(limit: number): Promise<ReviewedCinema[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("cinemas")
    .select("id, name, city, verified_at")
    .not("verified_at", "is", null)
    .order("verified_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data as unknown as ReviewedCinema[];
}

export interface FieldSummary {
  field: string;
  total: number;
  turnedOn: number; // DB said "no", reality is "yes" (or a tag was added): scraping missed it
  turnedOff: number; // DB said "yes", reality is "no" (or a tag was removed): scraping invented it
  other: number; // e.g. 3D brand A -> brand B, or tags both added and removed
}

/** "Is something there?": true, a 3D brand, a screen count, or a non-empty list. */
const isOn = (v: LoggedValue) =>
  v === true || typeof v === "string" || typeof v === "number" || (Array.isArray(v) && v.length > 0);

function direction(entry: LogEntry): "on" | "off" | "other" {
  const { old_value: before, new_value: after } = entry;
  if (Array.isArray(before) || Array.isArray(after)) {
    const a = (before as string[] | null) ?? [];
    const b = (after as string[] | null) ?? [];
    const added = b.some((t) => !a.includes(t));
    const removed = a.some((t) => !b.includes(t));
    return added && !removed ? "on" : removed && !added ? "off" : "other";
  }
  if (isOn(after) && !isOn(before)) return "on";
  if (!isOn(after) && isOn(before)) return "off";
  return "other";
}

/** Readable form of a logged value for the "latest changes" list. */
export function formatLogged(v: LoggedValue): string {
  if (v === null) return "none";
  if (Array.isArray(v)) return v.length > 0 ? `[${v.join(", ")}]` : "[]";
  return String(v);
}

/** Per attribute: how often the scraped value was wrong, and in which direction. */
export function summarizeByField(log: LogEntry[]): FieldSummary[] {
  const byField = new Map<string, FieldSummary>();
  for (const entry of log) {
    const s = byField.get(entry.field) ?? { field: entry.field, total: 0, turnedOn: 0, turnedOff: 0, other: 0 };
    s.total += 1;
    const d = direction(entry);
    if (d === "on") s.turnedOn += 1;
    else if (d === "off") s.turnedOff += 1;
    else s.other += 1;
    byField.set(entry.field, s);
  }
  return [...byField.values()].sort((a, b) => b.total - a.total);
}
