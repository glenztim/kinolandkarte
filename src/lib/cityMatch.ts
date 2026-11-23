import type { CinemaMapPin } from "@/types/cinema";

export interface MatchedCity {
  name: string;
  latitude: number;
  longitude: number;
}

/** Edit distance allowed, as a fraction of the candidate city name's length. */
const MAX_EDIT_DISTANCE_RATIO = 0.3;

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

/**
 * Fuzzy-matches a typed query against the distinct city names already
 * present in the (client-side, ~1800-row) cinema dataset, tolerating typos
 * and partial input, and returns the average coordinates of that city's
 * cinemas as its location. A stand-in for a proper trigram search until
 * city coordinates are pre-seeded in the database — at that point this
 * becomes a direct indexed lookup, and geocoding is only ever needed for
 * towns with no cinema in our data at all.
 */
export function findMatchingCityInData(
  query: string,
  cinemas: CinemaMapPin[],
): MatchedCity | null {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return null;

  const coordsByCity = new Map<string, { latitude: number; longitude: number }[]>();
  for (const cinema of cinemas) {
    if (!cinema.city) continue;
    const list = coordsByCity.get(cinema.city) ?? [];
    list.push({ latitude: cinema.latitude, longitude: cinema.longitude });
    coordsByCity.set(cinema.city, list);
  }

  let bestMatch: string | null = null;
  let bestScore = Infinity; // lower is better: 0 = exact, 1 = prefix, else edit distance + 2

  for (const cityName of coordsByCity.keys()) {
    const normalizedCity = cityName.toLowerCase();
    let score: number;

    if (normalizedCity === normalizedQuery) {
      score = 0;
    } else if (normalizedCity.startsWith(normalizedQuery)) {
      score = 1;
    } else {
      const distance = levenshtein(normalizedQuery, normalizedCity);
      const threshold = Math.max(1, Math.round(normalizedCity.length * MAX_EDIT_DISTANCE_RATIO));
      if (distance > threshold) continue;
      score = distance + 2;
    }

    if (score < bestScore) {
      bestScore = score;
      bestMatch = cityName;
    }
  }

  if (!bestMatch) return null;

  const coords = coordsByCity.get(bestMatch)!;
  const latitude = coords.reduce((sum, c) => sum + c.latitude, 0) / coords.length;
  const longitude = coords.reduce((sum, c) => sum + c.longitude, 0) / coords.length;

  return { name: bestMatch, latitude, longitude };
}

/**
 * Up to `limit` city names for a live autocomplete dropdown, drawn from the
 * same dataset-derived city list `findMatchingCityInData` matches against —
 * no external API, no cost. Prefix matches are ranked ahead of plain
 * substring matches, each group alphabetical.
 */
export function suggestCityNames(
  query: string,
  cinemas: CinemaMapPin[],
  limit = 5,
): string[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const cityNames = new Set<string>();
  for (const cinema of cinemas) {
    if (cinema.city) cityNames.add(cinema.city);
  }

  const prefixMatches: string[] = [];
  const substringMatches: string[] = [];
  for (const city of cityNames) {
    const normalizedCity = city.toLowerCase();
    if (normalizedCity.startsWith(normalizedQuery)) {
      prefixMatches.push(city);
    } else if (normalizedCity.includes(normalizedQuery)) {
      substringMatches.push(city);
    }
  }

  prefixMatches.sort();
  substringMatches.sort();

  return [...prefixMatches, ...substringMatches].slice(0, limit);
}
