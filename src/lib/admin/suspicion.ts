import type { QueueCinema } from "./queue";

/**
 * "Suspicious first" mode: a cinema is suspicious when its IMAX/70mm data
 * looks implausible. Each rule below that fires adds one human-readable
 * reason, and more reasons = higher in the queue.
 *
 * The rules are plain heuristics. Tune the numbers here after you've
 * reviewed some cinemas and seen which patterns the scraping gets wrong.
 */
const HIGH_SCREEN_COUNT = 12; // IMAX + this many screens: often a mis-parsed chain page
const LOW_SCREEN_COUNT = 2; // IMAX in a 1-2 screen house is rare in Germany
const FEW_RATINGS = 100; // real IMAX venues are big and have many Google ratings

export function getSuspicionReasons(c: QueueCinema): string[] {
  const reasons: string[] = [];

  if (c.has_imax) {
    if (c.screen_count !== null && c.screen_count >= HIGH_SCREEN_COUNT) {
      reasons.push(`IMAX, but ${c.screen_count} screens`);
    }
    if (c.screen_count !== null && c.screen_count <= LOW_SCREEN_COUNT) {
      reasons.push(`IMAX, but only ${c.screen_count} screen(s)`);
    }
    if ((c.google_user_ratings_total ?? 0) < FEW_RATINGS) {
      reasons.push(`IMAX, but only ${c.google_user_ratings_total ?? 0} Google ratings`);
    }
  }

  if (c.has_imax3d && !c.has_imax) {
    reasons.push("IMAX 3D set, but IMAX not set");
  }

  if (c.has_70mm && (c.is_open_air || c.is_drive_in)) {
    reasons.push("70mm at an open-air / drive-in venue");
  }

  return reasons;
}
