"use client";

import { cn } from "@/lib/utils";
import { getCinemaSignatureTags, type CinemaMapPin } from "@/types/cinema";

interface SignatureFeatureTagsProps {
  cinema: Pick<
    CinemaMapPin,
    "has_imax" | "has_70mm" | "has_35mm" | "has_dolby_atmos" | "is_arthouse" | "tags"
  >;
  limit?: number;
  className?: string;
}

/**
 * The 1-2 signature format tags a cinema is most notable for (e.g. "70mm",
 * "IMAX"), rendered with an accent color so they read as distinct from a
 * plain tag. Replaces the generic amenity icon row on list cards — full
 * amenity/accessibility info still lives on the detail view.
 */
export function SignatureFeatureTags({
  cinema,
  limit = 2,
  className,
}: SignatureFeatureTagsProps) {
  const tags = getCinemaSignatureTags(cinema, limit);
  if (tags.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center rounded-sm border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary"
        >
          {tag}
        </span>
      ))}
    </div>
  );
}
