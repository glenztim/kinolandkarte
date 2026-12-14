import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getTier, type ScoreTier } from "@/lib/cinemaScore";

/**
 * Medal colours: S = gold, A / A+ = silver, B / B+ = bronze. The "+" variant is
 * the stronger shade of its metal. C and below are neutral on purpose, so they
 * don't read as a medal.
 */
const TIER_STYLES: Record<ScoreTier, string> = {
  S: "border-yellow-400/60 bg-yellow-400/25 text-yellow-300",
  "A+": "border-slate-200/50 bg-slate-200/25 text-slate-100",
  A: "border-slate-300/35 bg-slate-300/20 text-slate-200",
  "B+": "border-orange-400/50 bg-orange-500/25 text-orange-300",
  B: "border-orange-400/35 bg-orange-500/15 text-orange-300",
  "C+": "border-white/15 bg-transparent text-foreground/70",
  C: "border-white/10 bg-transparent text-muted-foreground",
  D: "border-white/10 bg-transparent text-muted-foreground/60",
};

interface ScoreBadgeProps {
  /** `cinemas.kino_score`; null = not scored, nothing is rendered. */
  score: number | null;
  className?: string;
}

/** The Kinokarte grade (S … D) derived from the score. The number itself is never shown. */
export function ScoreBadge({ score, className }: ScoreBadgeProps) {
  const tier = getTier(score);
  if (tier === null) return null;

  return (
    <Badge
      variant="outline"
      shape="square"
      aria-label={`Kinokarte-Score: ${tier}`}
      title={`Kinokarte-Score: ${tier}`}
      className={cn("font-semibold tabular-nums", TIER_STYLES[tier], className)}
    >
      {tier}
    </Badge>
  );
}
