/**
 * The link to one cinema: `/?kino=<cinemas.slug>`. The map page opens whatever
 * cinema this parameter names, and "Teilen" sends it around, so changing the
 * parameter name or its value breaks links that are already out there.
 */
export const CINEMA_PARAM = "kino";

interface LinkableCinema {
  id: string;
  slug: string | null;
}

/** The parameter value for a cinema: its slug, or the id should a row ever lack one. */
export function cinemaKey(cinema: LinkableCinema): string {
  return cinema.slug || cinema.id;
}

export function findCinemaByKey<T extends LinkableCinema>(
  cinemas: T[],
  key: string | null,
): T | null {
  if (!key) return null;
  return cinemas.find((cinema) => cinemaKey(cinema) === key) ?? null;
}

/** Whether a raw query value could be a slug at all (checked before asking the DB). */
export function isCinemaKey(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]{1,120}$/.test(value);
}

/**
 * `search` (as in `location.search`) with the cinema set, or removed for null.
 * Other parameters are kept. Returns "" or a string starting with "?".
 */
export function withCinema(search: string, key: string | null): string {
  const params = new URLSearchParams(search);
  if (key) params.set(CINEMA_PARAM, key);
  else params.delete(CINEMA_PARAM);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The URL to share: only the cinema, nothing else from the current address. */
export function cinemaShareUrl(origin: string, key: string): string {
  return `${origin}/${withCinema("", key)}`;
}
