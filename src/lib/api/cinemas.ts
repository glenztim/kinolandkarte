import { supabase } from "@/lib/supabaseClient";
import type { CinemaDetails, CinemaImage, CinemaMapPin } from "@/types/cinema";

/** Lightweight fields for map pins and the search/filter list. */
export async function fetchMapCinemas(): Promise<CinemaMapPin[]> {
  const { data, error } = await supabase
    .from("cinemas")
    .select(
      `id, name, city, latitude, longitude, is_arthouse, tags,
       has_imax, has_70mm, has_35mm, has_dolby_atmos,
       google_rating, google_user_ratings_total, amenities, accessibility`,
    )
    .order("name");

  if (error) {
    throw new Error(`fetchMapCinemas failed: ${error.message}`);
  }

  return data ?? [];
}

/**
 * Full record for a single cinema, including auditoriums, images and opening
 * hours. Fetched through the `/api/cinemas/[id]` route handler rather than the
 * anon Supabase client: `cinema_opening_hours` is not exposed to the anon role,
 * so the browser can only read it via the server-side service-role client.
 */
export async function fetchCinemaDetails(
  cinemaId: string,
): Promise<CinemaDetails | null> {
  const response = await fetch(`/api/cinemas/${encodeURIComponent(cinemaId)}`);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    throw new Error(
      body?.error ?? `fetchCinemaDetails failed: HTTP ${response.status}`,
    );
  }

  return (await response.json()) as CinemaDetails;
}

/**
 * Batch image lookup for the curated carousel's candidate cinemas, keyed by
 * cinema id. Goes through `/api/cinemas/images` (service-role client) rather
 * than the anon client, mirroring `fetchCinemaDetails`.
 */
export async function fetchCinemaImages(
  cinemaIds: string[],
): Promise<Record<string, CinemaImage[]>> {
  if (cinemaIds.length === 0) return {};

  const response = await fetch(
    `/api/cinemas/images?ids=${encodeURIComponent(cinemaIds.join(","))}`,
  );

  if (!response.ok) {
    throw new Error(`fetchCinemaImages failed: HTTP ${response.status}`);
  }

  return (await response.json()) as Record<string, CinemaImage[]>;
}
