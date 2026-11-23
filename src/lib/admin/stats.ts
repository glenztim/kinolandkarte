import "server-only";
import { supabaseAdmin } from "./supabaseAdmin";
import { MigrationMissingError } from "./queue";

export interface LogEntry {
  cinema_id: string;
  field: string;
  old_value: boolean | null;
  new_value: boolean | null;
  changed_at: string;
  cinemas: { name: string; city: string | null } | null; // joined via the foreign key
}

/** Loads the whole change log, newest first (paged: Supabase caps at 1,000 rows). */
export async function loadLog(): Promise<LogEntry[]> {
  const PAGE = 1000;
  const all: LogEntry[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabaseAdmin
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
  const { count, error } = await supabaseAdmin
    .from("cinemas")
    .select("id", { count: "exact", head: true })
    .not("verified_at", "is", null);
  if (error) throw new Error(`Supabase: ${error.message}`);
  return count ?? 0;
}

export interface FieldSummary {
  field: string;
  total: number;
  turnedOn: number; // DB said "no", reality is "yes": scraping missed it
  turnedOff: number; // DB said "yes", reality is "no": scraping hallucinated it
}

/** Per attribute: how often the scraped value was wrong, and in which direction. */
export function summarizeByField(log: LogEntry[]): FieldSummary[] {
  const byField = new Map<string, FieldSummary>();
  for (const entry of log) {
    const s = byField.get(entry.field) ?? { field: entry.field, total: 0, turnedOn: 0, turnedOff: 0 };
    s.total += 1;
    if (entry.new_value === true) s.turnedOn += 1;
    else s.turnedOff += 1;
    byField.set(entry.field, s);
  }
  return [...byField.values()].sort((a, b) => b.total - a.total);
}
