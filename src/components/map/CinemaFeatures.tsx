"use client";

import { Badge } from "@/components/ui/badge";
import {
  FEATURE_GROUP_LABELS,
  FEATURE_GROUP_ORDER,
  hasAnyResolvedFeature,
  resolveCinemaFeatures,
  type ResolvedFeature,
} from "@/lib/cinemaFeatures";
import type { CinemaFeatureMap } from "@/types/cinema";

interface CinemaFeatureProps {
  amenities: CinemaFeatureMap | null;
  accessibility: CinemaFeatureMap | null;
}

/**
 * Full grouped presentation of the `amenities` / `accessibility` JSONB maps —
 * Ausstattung, Bezahlung and Barrierefreiheit as separate sections. Renders
 * nothing when no feature is present. Reused as-is by the detail panel and
 * available for a future cinema detail page.
 */
export function CinemaFeatureSections({
  amenities,
  accessibility,
}: CinemaFeatureProps) {
  const grouped = resolveCinemaFeatures(amenities, accessibility);
  if (!hasAnyResolvedFeature(grouped)) return null;

  return (
    <>
      {FEATURE_GROUP_ORDER.map((group) => {
        const items = grouped[group];
        if (items.length === 0) return null;

        return (
          <section key={group} className="flex flex-col gap-2 p-4">
            <h3 className="text-sm font-semibold text-foreground">
              {FEATURE_GROUP_LABELS[group]}
            </h3>
            {group === "payment" ? (
              <PaymentRow items={items} />
            ) : (
              <FeatureList items={items} />
            )}
          </section>
        );
      })}
    </>
  );
}

/**
 * Payment methods as a tight row of icon badges.
 *
 * Payment options are short labels, so a wrapping badge row fits more of
 * them in less space than the vertical list the other groups use. Any
 * `detail` or text value on a payment item is not shown here.
 */
function PaymentRow({ items }: { items: ResolvedFeature[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(({ key, label, icon: Icon }) => (
        <Badge key={key} variant="secondary">
          <Icon />
          {label}
        </Badge>
      ))}
    </div>
  );
}

/**
 * Vertical icon list for every group except payment, where items can carry
 * a qualifier that wouldn't fit in a badge.
 *
 * Two layouts, chosen per item by `isText`:
 * - Free-text features: the label, with the text on its own muted line
 *   below, since these details can be full sentences.
 * - Everything else: the label, with an optional short `detail` in
 *   parentheses on the same line. With no `detail`, only the label shows.
 */
function FeatureList({ items }: { items: ResolvedFeature[] }) {
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {items.map(({ key, label, icon: Icon, detail, isText }) => (
        <li key={key} className="flex items-start gap-2">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {isText ? (
            <span className="flex flex-col gap-0.5">
              <span className="text-foreground">{label}</span>
              <span className="text-muted-foreground">{detail}</span>
            </span>
          ) : (
            <span className="text-foreground">
              {label}
              {detail && (
                <span className="text-muted-foreground"> ({detail})</span>
              )}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
