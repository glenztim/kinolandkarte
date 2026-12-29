"use client";

import { Badge } from "@/components/ui/badge";

/**
 * A `Badge` that behaves like a toggle button. Used for the quick format
 * pills, the extra filters and the city pills; the quick/extra pills share the
 * outline look when inactive, the city pills use the secondary variant so the
 * two rows read as separate groups.
 *
 * Exists because `Badge` renders a non-interactive element: this adds
 * `role="button"`, tab focus and Enter/Space activation so the pills are
 * keyboard-accessible. `preventDefault` on Space stops the page from
 * scrolling.
 *
 * It doesn't set `aria-pressed`, so assistive tech hears the active state
 * only through the visual variant.
 */
export function FilterPill({
  active,
  variant = "signature",
  onClick,
  children,
}: {
  active: boolean;
  variant?: "signature" | "city";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Badge
      variant={active ? "default" : variant === "city" ? "secondary" : "outline"}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      className="cursor-pointer select-none"
    >
      {children}
    </Badge>
  );
}
