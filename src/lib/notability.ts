import { sortByDistance, type Coordinates } from "@/lib/distance";
import { FEATURE_DESCRIPTIONS } from "@/lib/featureDescriptions";
import { cinemaHasSignatureTag, type CinemaMapPin } from "@/types/cinema";

const SIGNATURE_TAGS = Object.keys(FEATURE_DESCRIPTIONS);

/** How many of the nearest cinemas to consider before ranking by notability. */
const CANDIDATE_POOL_SIZE = 60;
const CAROUSEL_SIZE = 8;

/**
 * Notability score per cinema: for each signature format tag it has,
 * `desirability(tag) × (1 / frequency(tag))`, summed. `frequency(tag)` is
 * the number of cinemas in the live dataset carrying that tag — rarity is
 * derived from the actual corpus, while `desirability` (curated in
 * `featureDescriptions.ts`) keeps the ranking sensible while that corpus is
 * still being backfilled.
 */
export function computeNotabilityScores(
  cinemas: CinemaMapPin[],
): Map<string, number> {
  const tagCounts = new Map<string, number>();
  for (const tag of SIGNATURE_TAGS) {
    const count = cinemas.reduce(
      (total, cinema) => total + (cinemaHasSignatureTag(cinema, tag) ? 1 : 0),
      0,
    );
    tagCounts.set(tag, count);
  }

  const scores = new Map<string, number>();
  for (const cinema of cinemas) {
    let score = 0;
    for (const tag of SIGNATURE_TAGS) {
      if (!cinemaHasSignatureTag(cinema, tag)) continue;
      const count = tagCounts.get(tag) ?? 0;
      if (count === 0) continue;
      score += FEATURE_DESCRIPTIONS[tag].desirability * (1 / count);
    }
    scores.set(cinema.id, score);
  }

  return scores;
}

/**
 * Ranked-and-scoped query for the curated carousel: the nearest cinemas to
 * `referencePoint`, re-ranked by notability score, top N. Reused verbatim
 * whichever place the carousel is centred on (IP location, searched city, map
 * view) — there is no separate hardcoded "featured" list.
 */
export function selectCuratedCarouselCinemas(
  cinemas: CinemaMapPin[],
  referencePoint: Coordinates,
  notabilityScores: Map<string, number>,
): CinemaMapPin[] {
  const nearest = sortByDistance(cinemas, referencePoint, (cinema) => ({
    latitude: cinema.latitude,
    longitude: cinema.longitude,
  }))
    .slice(0, CANDIDATE_POOL_SIZE)
    .map(({ item }) => item);

  return nearest
    .slice()
    .sort(
      (a, b) => (notabilityScores.get(b.id) ?? 0) - (notabilityScores.get(a.id) ?? 0),
    )
    .slice(0, CAROUSEL_SIZE);
}
