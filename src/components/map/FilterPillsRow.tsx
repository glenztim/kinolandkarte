"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SIGNATURE_PILL_TAGS } from "@/lib/featureDescriptions";
import type { ExtraFilterOptions } from "@/lib/filterOptions";
import { POPULAR_CITIES, type PopularCity } from "@/lib/popularCities";
import { cn } from "@/lib/utils";
import { ExpandedFilterPanel } from "@/components/map/ExpandedFilterPanel";
import { FilterPill } from "@/components/map/FilterPill";

interface FilterPillsRowProps {
  /** The filters behind the "+ n weitere" toggle (see `getExtraFilterOptions`). */
  extraOptions: ExtraFilterOptions;
  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;
  activeCityName: string | null;
  onSelectCity: (city: PopularCity) => void;
  /** Fired when the extra filters are opened (mobile grows the sheet). */
  onExpand?: () => void;
}

/**
 * Look of both toggle links. Deliberately compact (tight icon gap, small
 * chevron, pulled 2px towards the previous pill): "+ 16 weitere" has to fit
 * into the free space after the last quick pill on the 380 px desktop card,
 * otherwise it wraps into a row of its own.
 */
const TOGGLE_CLASS =
  "-ml-0.5 items-center gap-0.5 text-xs whitespace-nowrap text-primary underline-offset-4 hover:underline";
const TOGGLE_ICON_CLASS = "size-3";

/**
 * The search/filter header: the quick format pills with a "+ n weitere"
 * toggle as the last item of the same wrapping row, the extra filters that
 * unfold below as one chip list ending in a "Weniger" toggle, a divider, then the visually distinct city
 * pill row. The quick pills never move; opening only adds content below
 * them, so it reads as the same block growing rather than a switch to
 * another view. The toggle is a plain text link, not a pill, so it doesn't
 * read as another filter option.
 *
 * The panel animates with the grid-rows trick (0fr ↔ 1fr), which unlike
 * animating `height` needs no measured pixel value. While collapsed it is
 * `inert`, so its pills can't be reached by Tab or a screen reader.
 */
export function FilterPillsRow({
  extraOptions,
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  activeCityName,
  onSelectCity,
  onExpand,
}: FilterPillsRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const panelId = useId();
  const moreRef = useRef<HTMLButtonElement>(null);
  const lessRef = useRef<HTMLButtonElement>(null);
  // Only a click on a toggle moves focus (never the initial render): the
  // button that was clicked becomes inert, so focus would otherwise be lost.
  const moveFocusRef = useRef(false);

  useEffect(() => {
    if (!moveFocusRef.current) return;
    moveFocusRef.current = false;
    // preventScroll: the panel is still mid-animation, and focusing inside an
    // overflow-hidden box would otherwise scroll its content.
    (isExpanded ? lessRef : moreRef).current?.focus({ preventScroll: true });
  }, [isExpanded]);

  const toggle = () => {
    if (!isExpanded) onExpand?.();
    moveFocusRef.current = true;
    setIsExpanded((expanded) => !expanded);
  };

  const extraCount = extraOptions.tags.length + extraOptions.practicalKeys.length;

  return (
    <div className="flex flex-col gap-2">
      {/* One block (no flex gap inside) so the collapsed panel adds no spacing. */}
      <div>
        <div className="flex flex-wrap items-center gap-1.5">
          {SIGNATURE_PILL_TAGS.map((tag) => (
            <FilterPill
              key={tag}
              active={activeSignatureTags.includes(tag)}
              onClick={() => onToggleSignatureTag(tag)}
            >
              {tag}
            </FilterPill>
          ))}

          {extraCount > 0 && (
            // Fades out while expanded ("Weniger" at the end of the list takes
            // over). Only opacity is animated and `display` flips to none after
            // the fade (transition-discrete): shrinking the width instead would
            // let the button briefly fit into the previous row and jump there.
            // No overflow-hidden either, it would clip the hover underline.
            <button
              ref={moreRef}
              type="button"
              aria-expanded={isExpanded}
              aria-controls={panelId}
              onClick={toggle}
              inert={isExpanded}
              className={cn(
                TOGGLE_CLASS,
                "transition-[opacity,display] transition-discrete duration-150 ease-out starting:opacity-0 motion-reduce:transition-none",
                isExpanded ? "hidden opacity-0" : "inline-flex",
              )}
            >
              {`+ ${extraCount} weitere`}
              <ChevronDown aria-hidden="true" className={TOGGLE_ICON_CLASS} />
            </button>
          )}
        </div>

        {extraCount > 0 && (
          <div
            id={panelId}
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
              isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            {/* -mx-1/px-1 keeps the pills' focus rings from being clipped by overflow-hidden. */}
            <div className="-mx-1 overflow-hidden px-1" inert={!isExpanded}>
              <ExpandedFilterPanel
                options={extraOptions}
                activeSignatureTags={activeSignatureTags}
                onToggleSignatureTag={onToggleSignatureTag}
                activePracticalKeys={activePracticalKeys}
                onTogglePracticalKey={onTogglePracticalKey}
                trailing={
                  <button
                    ref={lessRef}
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={panelId}
                    onClick={toggle}
                    className={cn(TOGGLE_CLASS, "inline-flex")}
                  >
                    Weniger
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(TOGGLE_ICON_CLASS, "rotate-180")}
                    />
                  </button>
                }
              />
            </div>
          </div>
        )}
      </div>

      <hr className="border-t border-border" />

      <div className="flex flex-wrap gap-1.5">
        {POPULAR_CITIES.map((city) => (
          <FilterPill
            key={city.name}
            variant="city"
            active={activeCityName === city.name}
            onClick={() => onSelectCity(city)}
          >
            {city.name}
          </FilterPill>
        ))}
      </div>
    </div>
  );
}
