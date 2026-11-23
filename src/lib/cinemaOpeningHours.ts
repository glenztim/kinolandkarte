import type {
  CinemaOpeningHoursMeta,
  CinemaOpeningHoursRow,
} from "@/types/cinema";

/**
 * Presentation helpers for cinema opening hours. Two independent sources are
 * modelled here and both can be shown at once:
 *
 *  - `CinemaOpeningHoursRow[]` — structured day-by-day rows from the
 *    `cinema_opening_hours` table (`day_of_week` 0 = Monday … 6 = Sunday).
 *  - `CinemaOpeningHoursMeta` — the parsed `cinemas.opening_hours` note, which
 *    may carry free text ("comment_only") when there is no day grid at all.
 */

/** Full German weekday names, indexed by `day_of_week` (0 = Monday). */
export const OPENING_HOURS_DAYS_DE = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag",
] as const;

/** Short German weekday labels, indexed by `day_of_week` (0 = Mo). */
export const OPENING_HOURS_DAYS_SHORT_DE = [
  "Mo",
  "Di",
  "Mi",
  "Do",
  "Fr",
  "Sa",
  "So",
] as const;

/** "16:00:00" → "16:00"; "24:00:00" → "24:00"; null → null. */
export function formatOpeningTime(value: string | null): string | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : value;
}

export interface DayOpeningHours {
  dayOfWeek: number;
  label: string;
  shortLabel: string;
  isClosed: boolean;
  /** Whether structured data exists for this day at all. */
  hasData: boolean;
  /** Human-readable summary, e.g. "16:00–21:15", "24 Stunden", "ab 14:00". */
  summary: string;
}

/** Describes a single structured row as a short German phrase. */
export function describeOpeningHoursRow(row: CinemaOpeningHoursRow): string {
  if (row.is_closed) return "Geschlossen";
  if (row.is_twenty_four_hours) return "24 Stunden";

  const opens = formatOpeningTime(row.opens_at);
  const closes = formatOpeningTime(row.closes_at);

  if (opens && row.is_open_ended) return `ab ${opens}`;
  if (opens && closes) return `${opens}–${closes}`;
  if (opens) return `ab ${opens}`;
  return "Keine Angabe";
}

/**
 * Expands structured rows into a fixed Monday-to-Sunday week. Days without a
 * row are marked `hasData: false` (absence is not treated as "closed"). Most
 * cinemas have exactly one entry per day; if several exist they are joined.
 */
export function buildOpeningHoursWeek(
  rows: CinemaOpeningHoursRow[],
): DayOpeningHours[] {
  const byDay = new Map<number, CinemaOpeningHoursRow[]>();
  for (const row of rows) {
    const list = byDay.get(row.day_of_week) ?? [];
    list.push(row);
    byDay.set(row.day_of_week, list);
  }

  return OPENING_HOURS_DAYS_DE.map((label, dayOfWeek) => {
    const dayRows = byDay.get(dayOfWeek) ?? [];
    const isClosed = dayRows.length > 0 && dayRows.every((row) => row.is_closed);
    const summary =
      dayRows.length === 0
        ? "Keine Angabe"
        : dayRows
            .filter((row) => !row.is_closed)
            .map(describeOpeningHoursRow)
            .join(", ") || "Geschlossen";

    return {
      dayOfWeek,
      label,
      shortLabel: OPENING_HOURS_DAYS_SHORT_DE[dayOfWeek],
      isClosed,
      hasData: dayRows.length > 0,
      summary,
    };
  });
}

/**
 * Free-text opening-hours note worth showing next to (or instead of) the day
 * grid: the "comment_only" case, or any `raw_text` that is not just a machine
 * spec already represented by the structured rows. Surrounding quotes from the
 * source data are stripped. Returns null when there is nothing extra to show.
 */
export function getOpeningHoursNote(
  meta: CinemaOpeningHoursMeta | null,
  hasStructuredRows: boolean,
): string | null {
  if (!meta) return null;

  const raw = meta.raw_text?.trim().replace(/^"+|"+$/g, "").trim();
  if (!raw) return null;

  const isFreeText =
    meta.status === "comment_only" ||
    meta.note === "free-text comment" ||
    (meta.structured_days ?? 0) === 0;

  // With a day grid present, only surface genuinely additional free text.
  if (hasStructuredRows && !isFreeText) return null;

  return raw;
}
