/**
 * Kinokarte score → grade. The only place that knows the cut-offs.
 *
 * `cinemas.kino_score` is a nullable numeric with one decimal (null = not
 * scored yet, higher = more special cinema). The UI never shows the number,
 * only the tier derived here.
 */

export type ScoreTier = "S" | "A+" | "A" | "B+" | "B" | "C+" | "C" | "D";

/**
 * Minimum score for each tier, best first. A score belongs to the first tier
 * whose cut-off it reaches; anything below the last cut-off is "D".
 * Placeholder values: adjust here, nowhere else.
 */
export const TIER_CUTOFFS: readonly { tier: ScoreTier; min: number }[] = [
  { tier: "S", min: 100 },
  { tier: "A+", min: 85 },
  { tier: "A", min: 70 },
  { tier: "B+", min: 60 },
  { tier: "B", min: 50 },
  { tier: "C+", min: 40 },
  { tier: "C", min: 30 },
];

/** Tier for scores below every cut-off. */
const LOWEST_TIER: ScoreTier = "D";

/**
 * Grade for a score, or null when there is no (valid) score: callers render
 * no badge for null. A cut-off is inclusive (85 is "A+").
 */
export function getTier(score: number | null | undefined): ScoreTier | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  for (const { tier, min } of TIER_CUTOFFS) {
    if (score >= min) return tier;
  }
  return LOWEST_TIER;
}

/**
 * Comparator for "best first": higher score first, unscored (null) last.
 * Returns 0 for equal scores so a stable sort keeps the previous order as the
 * tie-break.
 */
export function compareByScoreDesc(
  a: number | null | undefined,
  b: number | null | undefined,
): number {
  const aMissing = a === null || a === undefined || Number.isNaN(a);
  const bMissing = b === null || b === undefined || Number.isNaN(b);
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;
  return b - a;
}
