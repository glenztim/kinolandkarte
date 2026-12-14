import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { IMAGE_COLUMNS, toDisplayImages } from "@/lib/cinemaImages";
import type { CinemaImageRow } from "@/lib/cinemaImages";
import type {
  CinemaDetails,
  CinemaFeatureMap,
  CinemaOpeningHoursMeta,
  CinemaOpeningHoursRow,
} from "@/types/cinema";

/**
 * Full detail record for a single cinema.
 *
 * Runs server-side with the anon-key client in `lib/supabase/server` (the live
 * site has no service-role key). Every table embedded below therefore needs an
 * anon SELECT policy: see supabase/migrations/20261208000000_anon_read_policies.sql.
 * Without one (e.g. `cinema_opening_hours`) PostgREST does not fail, it silently
 * returns an empty array.
 */

const CINEMA_COLUMNS = `
  id, name, slug, street, housenumber, postcode, city, website, phone,
  latitude, longitude, is_arthouse, is_open_air, is_drive_in, tags,
  inception, heritage_status, total_capacity, screen_count,
  has_70mm, has_35mm, has_imax, has_imax3d, has_dolby_atmos, has_dolby_cinema,
  has_4dx, has_dbox, has_screenx, has_laser_projection,
  kino_score, wikipedia_description, wikipedia_entry,
  amenities, accessibility, opening_hours,
  auditoriums (id, cinema_id, name, seats, projection_types, sound_system),
  cinema_images (${IMAGE_COLUMNS}),
  cinema_opening_hours (day_of_week, opens_at, closes_at, is_closed,
    is_twenty_four_hours, is_open_ended, raw_text)
`;

/** The `cinemas.opening_hours` column stores JSON as text (or, defensively, an object). */
function parseOpeningHoursMeta(value: unknown): CinemaOpeningHoursMeta | null {
  let raw: unknown = value;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      raw = JSON.parse(trimmed);
    } catch {
      // Not JSON — treat the whole string as a free-text note.
      return {
        source: null,
        status: "comment_only",
        raw_text: trimmed,
        canonical: null,
        note: "free-text comment",
        structured_days: 0,
      };
    }
  }

  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : null);
  const num = (v: unknown) => (typeof v === "number" ? v : null);

  return {
    source: str(obj.source),
    status: str(obj.status),
    raw_text: str(obj.raw_text),
    canonical: str(obj.canonical),
    note: str(obj.note),
    structured_days: num(obj.structured_days),
  };
}

/** Only https links to a Wikipedia article are passed on, so a bad DB value can never become a `javascript:` URL. */
function wikipediaArticleUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const { protocol, hostname } = new URL(value.trim());
    return protocol === "https:" && /(^|\.)wikipedia\.org$/.test(hostname) ? value.trim() : null;
  } catch {
    return null;
  }
}

/** Drops the import-only `_provenance` blob; keeps scalar feature values. */
function cleanFeatureMap(value: unknown): CinemaFeatureMap | null {
  if (!value || typeof value !== "object") return null;
  const out: CinemaFeatureMap = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (key === "_provenance") continue;
    if (
      raw === null ||
      typeof raw === "boolean" ||
      typeof raw === "string" ||
      typeof raw === "number"
    ) {
      out[key] = raw;
    }
  }
  return Object.keys(out).length > 0 ? out : null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const { data, error } = await supabaseServer
    .from("cinemas")
    .select(CINEMA_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: `fetchCinemaDetails failed: ${error.message}` },
      { status: 500 },
    );
  }

  if (!data) {
    return NextResponse.json({ error: "Cinema not found" }, { status: 404 });
  }

  const {
    cinema_opening_hours: rawOpeningHoursRows,
    opening_hours: rawOpeningHours,
    wikipedia_entry: rawWikipediaEntry,
    amenities: rawAmenities,
    accessibility: rawAccessibility,
    cinema_images: rawImages,
    ...rest
  } = data as Record<string, unknown>;

  const openingHoursRows = ((rawOpeningHoursRows as CinemaOpeningHoursRow[]) ?? [])
    .slice()
    .sort((a, b) => a.day_of_week - b.day_of_week);

  const cinema: CinemaDetails = {
    ...(rest as unknown as Omit<
      CinemaDetails,
      | "amenities"
      | "accessibility"
      | "opening_hours"
      | "opening_hours_rows"
      | "reviews"
      | "cinema_images"
      | "wikipedia_entry"
    >),
    // Only approved photos with complete attribution reach the client; see
    // toDisplayImages. A cinema without any gets an empty array.
    cinema_images: toDisplayImages((rawImages as CinemaImageRow[]) ?? []),
    wikipedia_entry: wikipediaArticleUrl(rawWikipediaEntry),
    amenities: cleanFeatureMap(rawAmenities),
    accessibility: cleanFeatureMap(rawAccessibility),
    opening_hours: parseOpeningHoursMeta(rawOpeningHours),
    opening_hours_rows: openingHoursRows,
    // No verified reviews source yet — CinemaDetailView hides the section when empty.
    reviews: [],
  };

  return NextResponse.json(cinema);
}
