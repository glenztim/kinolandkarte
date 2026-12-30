import {
  FEATURE_DESCRIPTIONS,
  PRIMARY_FORMAT_PRIORITY,
} from "@/lib/featureDescriptions";

/**
 * Dedicated boolean columns available on `CinemaMapPin`, keyed by the tag
 * string they correspond to in `featureDescriptions.ts`. Tags without an
 * entry here are only checked against the freeform `tags` array.
 */
const DEDICATED_COLUMN_BY_TAG: Partial<
  Record<
    string,
    | "has_imax"
    | "has_70mm"
    | "has_35mm"
    | "has_dolby_atmos"
    | "is_drive_in"
    | "is_open_air"
  >
> = {
  IMAX: "has_imax",
  "70mm": "has_70mm",
  "35mm": "has_35mm",
  "Dolby Atmos": "has_dolby_atmos",
  Autokino: "is_drive_in",
  "Open Air": "is_open_air",
};

/** The `CinemaMapPin` fields `cinemaHasSignatureTag` reads. */
export type SignatureTagSource = Pick<
  CinemaMapPin,
  | "has_imax"
  | "has_70mm"
  | "has_35mm"
  | "has_dolby_atmos"
  | "is_arthouse"
  | "is_drive_in"
  | "is_open_air"
  | "tags"
>;

/**
 * Checks a cinema against a signature format tag (e.g. "70mm", "ScreenX",
 * "Arthouse") — the string keys used throughout `featureDescriptions.ts`.
 * Checks BOTH the dedicated boolean columns (where one exists) and the
 * freeform `tags` array, since `tags` already has real data from the OSM
 * seed import while the has_* columns are still being backfilled. Tag
 * matching is exact and also accepts the tag's `tagAliases` (e.g. "iSens"
 * for "iSense"). `Arthouse` is a special case, backed by `is_arthouse`.
 */
export function cinemaHasSignatureTag(
  cinema: SignatureTagSource,
  tag: string,
): boolean {
  if (tag === "Arthouse") {
    return cinema.is_arthouse || cinema.tags.includes("Arthouse");
  }

  const column = DEDICATED_COLUMN_BY_TAG[tag];
  if (column && cinema[column]) return true;

  const tagNames = [tag, ...(FEATURE_DESCRIPTIONS[tag]?.tagAliases ?? [])];
  return tagNames.some((name) => cinema.tags.includes(name));
}

/** Priority order for picking a cinema's most notable format tags. */
const SIGNATURE_TAG_DISPLAY_ORDER = [...PRIMARY_FORMAT_PRIORITY, "Arthouse"];

/**
 * The cinema's signature format tags, ranked by priority and capped at
 * `limit`. Shared by the list item (rendered as accent pills) and the
 * carousel card (rendered as plain text), so both agree on which tag(s) a
 * cinema is shown for.
 */
export function getCinemaSignatureTags(
  cinema: SignatureTagSource,
  limit = 2,
): string[] {
  return SIGNATURE_TAG_DISPLAY_ORDER.filter((tag) =>
    cinemaHasSignatureTag(cinema, tag),
  ).slice(0, limit);
}

/**
 * A place the map can fly to. `source` records how the coordinate was
 * obtained, so a location marker can be honest about how precise it is:
 *   - "ip"       — the automatic IP-based lookup: city-level at best.
 *   - "override" — a city pill, a local dataset match, or a Nominatim
 *                  geocoding result: exact, but for a city, not the user.
 *   - "precise"  — a one-shot `navigator.geolocation` fix the user opted
 *                  into: the actual device position.
 * Distances are not measured from here but from the centre of the visible map
 * (see `useReferencePoint`).
 */
export interface MapPlace {
  latitude: number;
  longitude: number;
  label: string;
  source: "ip" | "override" | "precise";
}

/**
 * Freeform JSONB feature maps (`amenities` and `accessibility` on the
 * `cinemas` table). Values are booleans, short enums ("yes" / "no" /
 * "limited"), free text, or numbers depending on the key. The import-only
 * `_provenance` object is stripped before it reaches the client. Keys are
 * treated as stable identifiers — all labels, icons and grouping live in the
 * presentation layer (`lib/cinemaFeatures.ts`).
 */
export type CinemaFeatureValue = boolean | string | number | null;
export type CinemaFeatureMap = Record<string, CinemaFeatureValue>;

/**
 * One row of the `cinema_opening_hours` table.
 * `day_of_week` is 0 = Monday … 6 = Sunday.
 */
export interface CinemaOpeningHoursRow {
  day_of_week: number;
  /** "HH:MM:SS", null when closed or comment-only. */
  opens_at: string | null;
  /** "HH:MM:SS" (can be "24:00:00"), null when open-ended or closed. */
  closes_at: string | null;
  is_closed: boolean;
  is_twenty_four_hours: boolean;
  /** Open end with no closing time, e.g. the OSM spec "14:00+". */
  is_open_ended: boolean;
  /** The full original opening-hours spec for the cinema (same on every row). */
  raw_text: string | null;
}

/**
 * Parsed form of the `cinemas.opening_hours` column (stored as JSON text).
 * `status` is "expanded" when structured `cinema_opening_hours` rows exist,
 * or "comment_only" when `raw_text` only holds free-text notes with no day
 * grid (e.g. "öffnet 15 Minuten vor Beginn der ersten Vorstellung"). Either
 * field can carry information the day-by-day rows do not.
 */
export interface CinemaOpeningHoursMeta {
  source: string | null;
  status: string | null;
  raw_text: string | null;
  canonical: string | null;
  note: string | null;
  structured_days: number | null;
}

/** Lightweight row used for map pins and the search/filter list. */
export interface CinemaMapPin {
  id: string;
  /** Names the cinema in links, see lib/cinemaLink.ts. */
  slug: string | null;
  name: string;
  city: string | null;
  latitude: number;
  longitude: number;
  is_arthouse: boolean;
  tags: string[];
  has_imax: boolean;
  has_70mm: boolean;
  has_35mm: boolean;
  has_dolby_atmos: boolean;
  is_drive_in: boolean;
  is_open_air: boolean;
  /** How special the cinema is (see lib/cinemaScore.ts); null = not scored yet. */
  kino_score: number | null;
  amenities: CinemaFeatureMap | null;
  accessibility: CinemaFeatureMap | null;
}

/** One row of the `auditoriums` table (verified against the live DB). */
export interface Auditorium {
  id: string;
  cinema_id: string | null;
  name: string;
  seats: number | null;
  projection_types: string[] | null;
  /** `text[]` in the DB, not a single string. */
  sound_system: string[] | null;
  /** Not selected by `/api/cinemas/[id]` yet. */
  tags?: string[] | null;
}

/**
 * One approved cinema photo, as the API returns it (built by `toDisplayImages`
 * from a `cinema_images` row; the DB row has more columns, e.g. status).
 * The image files live in the R2 bucket: URL = base + `storage_key` + ".800.webp"
 * or ".1600.webp" (see `getImageUrl`).
 */
export interface CinemaImage {
  id: string;
  cinema_id: string | null;
  /** Key in the image store, without variant suffix and without base URL. */
  storage_key: string;
  /** Size of the 1600 px variant (already auto-oriented). Used for the aspect ratio. */
  width: number;
  height: number;
  /** ~16 px WebP data URL for the blur-up placeholder; null if missing. */
  blur_data_url: string | null;
  /** Shown author: author_override if set, else the Commons author. Always present. */
  author: string;
  /** Short license name, e.g. "CC BY-SA 4.0". Always present. */
  license: string;
  /** Link to the license text; null for licenses without one (e.g. public domain). */
  license_url: string | null;
  /** Commons file page. Always present. */
  source_url: string;
  /** Original is under 1000 px on the long side: never stretch it. */
  low_res: boolean;
  /** Has a default in the DB but is nullable. */
  is_primary: boolean | null;
}

/**
 * One row of the `cinema_reviews` table (currently empty; the API returns
 * `reviews: []`). Column names follow the DB: `content` (not `text`) and
 * `author_name` (there is no `source` column).
 */
export interface CinemaReview {
  id: string;
  cinema_id: string | null;
  author_name: string;
  /** 1-5 */
  rating: number | null;
  title: string | null;
  content: string;
  is_verified_cinephile: boolean | null;
  created_at: string;
}

/** Shape of the `cinemas.metadata` JSONB, as written by the Google/OSM import scripts. */
export interface CinemaMetadata {
  google_match?: string;
  google_place_id?: string;
  google_categories?: string[];
  google_match_reason?: string;
  google_source_region?: string;
  /** Present on rows from the OSM/wikidata seed instead of the Google import. */
  source?: string;
  source_region?: string;
}

/**
 * One row of the `cinemas` table: every column, exactly as stored (checked
 * against the live DB on 2026-11-10). `CinemaDetails` and `CinemaMapPin` are
 * the narrower shapes the API actually returns; use this one when you read
 * the table directly (scripts, the admin tool).
 *
 * Boolean columns have a default but are technically nullable in the schema;
 * they contain no NULLs today, so they are typed as plain `boolean`.
 */
export interface CinemaRow {
  id: string;
  osm_id: number | null;
  name: string;
  slug: string | null;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  neighborhood: string | null;
  website: string | null;
  phone: string | null;
  languages: string[] | null;
  tags: string[] | null;
  metadata: CinemaMetadata | null;

  latitude: number;
  longitude: number;
  /** PostGIS `geography(Point,4326)`; PostgREST returns it as an EWKB hex string. */
  location: string | null;

  google_rating: number | null;
  google_user_ratings_total: number | null;
  /**
   * How special the cinema is, one decimal; null = not scored yet. Added by
   * supabase/migrations/20261215000000_add_kino_score.sql. Shown to users only
   * as a grade, see `getTier` in lib/cinemaScore.ts.
   */
  kino_score: number | null;

  // Format flags
  has_imax: boolean;
  has_imax3d: boolean;
  has_70mm: boolean;
  has_35mm: boolean;
  has_dolby_atmos: boolean;
  has_dolby_cinema: boolean;
  has_4dx: boolean;
  has_dbox: boolean;
  has_screenx: boolean;
  has_laser_projection: boolean;
  /** Postgres enum `standard_3d_brand` (null = no 3D). Keep in sync with THREE_D_OPTIONS in lib/admin/verifyFields.ts. */
  has_3d: "3D" | "RealD_3D" | "XpanD_3D" | "MasterImage_3D" | "Dolby_3D" | null;
  /** High frame rate. Note the upper-case column name. */
  HFR: boolean;

  // Venue properties
  is_arthouse: boolean;
  is_open_air: boolean;
  is_drive_in: boolean;
  has_recliner: boolean;
  has_sofa: boolean;
  /** Set true by the research import (scripts/import-cinema-research-to-supabase.ts) on every cinema it wrote to. */
  is_finished: boolean;
  screen_count: number | null;
  total_capacity: number | null;
  /**
   * The cinema's website has specific information per screen (set by hand in the
   * admin tool). Added by supabase/migrations/20261129000000_add_cinema_screen_details_flag.sql.
   * false = none found OR not checked yet; only meaningful where `verified_at` is set.
   */
  has_screen_details: boolean;

  inception: string | null;
  heritage_status: string | null;
  wikipedia_entry: string | null;
  wikipedia_description: string | null;
  /** JSON stored as text, see `CinemaOpeningHoursMeta`. */
  opening_hours: string | null;
  amenities: CinemaFeatureMap | null;
  accessibility: CinemaFeatureMap | null;

  created_at: string;
  updated_at: string;

  /** Added by supabase/migrations/20261110000000_add_cinema_verification.sql. */
  verified_at: string | null;
  verified_notes: string | null;
}

/** Full record fetched when a cinema is selected, including relational data. */
export interface CinemaDetails {
  id: string;
  name: string;
  slug: string;
  street: string | null;
  housenumber: string | null;
  postcode: string | null;
  city: string | null;
  website: string | null;
  phone: string | null;
  latitude: number;
  longitude: number;
  is_arthouse: boolean;
  is_open_air: boolean;
  is_drive_in: boolean;
  tags: string[] | null;
  /** Date column ("YYYY-01-01"); only the year is meaningful for display. */
  inception: string | null;
  /** Free-text German heritage-register entry (e.g. "Kulturdenkmal in Bayern"); null for most rows. */
  heritage_status: string | null;
  total_capacity: number | null;
  screen_count: number | null;
  has_70mm: boolean;
  has_35mm: boolean;
  has_imax: boolean;
  has_imax3d: boolean;
  has_dolby_atmos: boolean;
  has_dolby_cinema: boolean;
  has_4dx: boolean;
  has_dbox: boolean;
  has_screenx: boolean;
  has_laser_projection: boolean;
  /** How special the cinema is (see lib/cinemaScore.ts); null = not scored yet. */
  kino_score: number | null;
  /**
   * Short Wikipedia blurb, backfilled offline by
   * scripts/fetch-wikipedia-descriptions.ts. Only ~7% of rows have one, so
   * every consumer must treat null as the normal case and hide the section.
   */
  wikipedia_description: string | null;
  /**
   * Link to the Wikipedia article `wikipedia_description` comes from. The API
   * only passes on https://*.wikipedia.org URLs; null otherwise.
   */
  wikipedia_entry: string | null;
  amenities: CinemaFeatureMap | null;
  accessibility: CinemaFeatureMap | null;
  /** Parsed `cinemas.opening_hours` note; null when the column is empty. */
  opening_hours: CinemaOpeningHoursMeta | null;
  /** Structured weekly rows; empty when the cinema has none. */
  opening_hours_rows: CinemaOpeningHoursRow[];
  auditoriums: Auditorium[];
  cinema_images: CinemaImage[];
  reviews: CinemaReview[];
}
