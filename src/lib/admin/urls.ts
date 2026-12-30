import { VERIFY_FIELD_KEYS, type VerifyFieldKey } from "./verifyFields";

/**
 * The queue's state lives in the URL, not in a database or React state, so a
 * filtered view can be bookmarked and survives a reload:
 *   city   = only this city (empty = all)
 *   mode   = "suspicious" (default) or "rating" (the Order select)
 *   has    = comma-separated flag keys that must be true, e.g. has_70mm,has_35mm
 *   match  = "all" (default: every selected flag) or "any" (at least one)
 *   tag    = a tag the cinema must have; repeat the param for several (AND)
 *   status = "unreviewed" (default), "reviewed" or "all"
 *   photos = "pending": only cinemas with a photo waiting for review; shows the photo card
 *   after  = "show the next cinema AFTER this id" - this is how Skip and Save & Next
 *            work without remembering anything anywhere.
 *   cinema = "show exactly this cinema", even if it is reviewed or outside the filters.
 *            Used by the Back button and by the links on the stats page.
 */
export type QueueMode = "suspicious" | "rating";
export type QueueStatus = "unreviewed" | "reviewed" | "all";
export type MatchMode = "all" | "any";

/** Everything that decides WHICH cinemas are in the queue. */
export interface Filters {
  city?: string;
  mode: QueueMode;
  has: VerifyFieldKey[];
  match: MatchMode;
  tags: string[];
  status: QueueStatus;
  photos?: "pending";
}

export interface QueueParams extends Partial<Filters> {
  after?: string;
  cinema?: string;
}

export const DEFAULT_FILTERS: Filters = {
  mode: "suspicious",
  has: [],
  match: "all",
  tags: [],
  status: "unreviewed",
};

const MAX_FILTER_TAGS = 10;

type RawParams = Record<string, string | string[] | undefined>;

/** Reads the filters out of the page's search params; anything unknown falls back to the default. */
export function parseFilters(params: RawParams): Filters {
  const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const first = all(params.city)[0] || undefined;

  const hasRaw = all(params.has).flatMap((v) => v.split(","));
  const has = VERIFY_FIELD_KEYS.filter((key) => hasRaw.includes(key)); // known keys only, in a stable order

  const status = all(params.status)[0];
  return {
    city: first,
    mode: all(params.mode)[0] === "rating" ? "rating" : "suspicious",
    has,
    match: all(params.match)[0] === "any" ? "any" : "all",
    tags: [...new Set(all(params.tag).map((t) => t.trim()).filter(Boolean))].slice(0, MAX_FILTER_TAGS),
    status: status === "reviewed" || status === "all" ? status : "unreviewed",
    photos: all(params.photos)[0] === "pending" ? "pending" : undefined,
  };
}

export function verifyUrl({ city, mode, has, match, tags, status, photos, after, cinema }: QueueParams): string {
  const query = new URLSearchParams();
  if (city) query.set("city", city);
  if (mode) query.set("mode", mode);
  if (status) query.set("status", status);
  if (photos) query.set("photos", photos);
  if (has && has.length > 0) {
    query.set("has", has.join(","));
    if (match === "any") query.set("match", "any");
  }
  for (const tag of tags ?? []) query.append("tag", tag);
  if (after) query.set("after", after);
  if (cinema) query.set("cinema", cinema);
  const qs = query.toString();
  return qs ? `/admin/verify?${qs}` : "/admin/verify";
}

/**
 * Scraped websites are sometimes "www.kino.de" without a scheme. Add https://
 * when missing, and refuse anything that isn't http(s) (e.g. "javascript:").
 */
export function safeWebsiteUrl(raw: string | null): string | null {
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Google Maps "search" URL; with a place id Google jumps to the exact listing. */
export function googleMapsUrl(c: {
  name: string;
  city: string | null;
  latitude: number;
  longitude: number;
  googlePlaceId: string | null;
}): string {
  const query = c.googlePlaceId
    ? `${c.name} ${c.city ?? ""}`.trim()
    : `${c.latitude},${c.longitude}`;
  const url = new URLSearchParams({ api: "1", query });
  if (c.googlePlaceId) url.set("query_place_id", c.googlePlaceId);
  return `https://www.google.com/maps/search/?${url.toString()}`;
}
