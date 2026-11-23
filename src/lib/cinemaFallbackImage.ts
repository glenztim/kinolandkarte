import type { CinemaDetails } from "@/types/cinema";

const FALLBACK_DIR = "/images/fallbacks";

/**
 * Picks a hero image for cinemas without a real photo. Checked in priority
 * order — 70mm first since it's the rarer, more distinctive format — falling
 * back to a generic cinema image otherwise.
 */
export function getFallbackImage(
  cinema: Pick<CinemaDetails, "has_70mm" | "has_imax" | "is_arthouse" | "tags">,
): string {
  const tags = cinema.tags ?? [];
  if (cinema.has_70mm || tags.includes("70mm")) {
    return `${FALLBACK_DIR}/70mm-cinema.jpg`;
  }
  if (cinema.has_imax || tags.includes("IMAX")) {
    return `${FALLBACK_DIR}/imax-cinema.jpg`;
  }
  if (cinema.is_arthouse) {
    return `${FALLBACK_DIR}/arthouse-cinema.jpg`;
  }
  return `${FALLBACK_DIR}/default-cinema.jpg`;
}
