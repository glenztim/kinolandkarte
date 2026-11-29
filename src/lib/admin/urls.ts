/**
 * The queue's state lives in the URL, not in a database or React state:
 *   city  = only this city (empty = all)
 *   mode  = "suspicious" (default) or "rating"
 *   after = "show the next unreviewed cinema AFTER this id" - this is how
 *           Skip works without having to remember skipped ids anywhere.
 *   cinema = "show exactly this cinema", even if it is already reviewed. Used by
 *           the Back button and by the links on the stats page.
 */
export type QueueMode = "suspicious" | "rating";

export interface QueueParams {
  city?: string;
  mode?: QueueMode;
  after?: string;
  cinema?: string;
}

export function verifyUrl({ city, mode, after, cinema }: QueueParams): string {
  const query = new URLSearchParams();
  if (city) query.set("city", city);
  if (mode) query.set("mode", mode);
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
