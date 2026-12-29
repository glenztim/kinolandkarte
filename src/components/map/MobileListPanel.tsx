"use client";

import { CinemaSearchField } from "@/components/map/CinemaSearchField";
import { FilterPillsRow } from "@/components/map/FilterPillsRow";
import type { ExtraFilterOptions } from "@/lib/filterOptions";
import { CuratedCarousel } from "@/components/map/CuratedCarousel";
import { CinemaList } from "@/components/map/CinemaList";
import { CinemaListEmpty } from "@/components/map/CinemaListEmpty";
import { ListSortSelect } from "@/components/map/ListSortSelect";
import { useElementHeight } from "@/hooks/useElementHeight";
import type { SheetSnap } from "@/components/map/MobileSheet";
import type { ListSortMode } from "@/lib/listSort";
import type { PopularCity } from "@/lib/popularCities";
import type { CinemaImage, CinemaMapPin } from "@/types/cinema";

/** Room reserved above the virtualized list (heading and sort, on two lines). */
const LIST_HEADING_HEIGHT = 60;
const MIN_LIST_HEIGHT = 240;

interface MobileListPanelProps {
  snap: SheetSnap;
  cinemas: { cinema: CinemaMapPin; distanceKm: number | null }[];
  isLoading: boolean;
  loadError: string | null;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSearchSubmit: () => void;
  citySuggestions: string[];
  onSelectCitySuggestion: (cityName: string) => void;
  isGeocoding: boolean;
  geocodeError: string | null;
  extraFilterOptions: ExtraFilterOptions;
  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;
  activeCityName: string | null;
  onSelectCity: (city: PopularCity) => void;
  carouselCinemas: CinemaMapPin[];
  carouselImages: Record<string, CinemaImage[]>;
  listHeading: string;
  /** Nothing is in the visible map area, but there are cinemas elsewhere. */
  isAreaEmpty: boolean;
  onShowAllCinemas: () => void;
  scrollResetKey: unknown;
  sortMode: ListSortMode;
  onSortModeChange: (mode: ListSortMode) => void;
  selectedCinemaId: string | null;
  onSelectCinema: (id: string) => void;
  /** Search focus lifts the sheet off "peek". */
  onSearchFocus: () => void;
  /** The extra filters were opened: the sheet should grow to "full". */
  onExpandFilters: () => void;
}

/**
 * List-mode sheet content. Peek shows the search bar only; half/full show the
 * same stack as the desktop card (pills, carousel, list) in one scroller.
 * The list is virtualized with its own scroll, so it gets a fixed height of
 * roughly the visible area: scroll past the pills/carousel, then the list
 * fills the sheet.
 */
export function MobileListPanel({
  snap,
  cinemas,
  isLoading,
  loadError,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  citySuggestions,
  onSelectCitySuggestion,
  isGeocoding,
  geocodeError,
  extraFilterOptions,
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  activeCityName,
  onSelectCity,
  carouselCinemas,
  carouselImages,
  listHeading,
  isAreaEmpty,
  onShowAllCinemas,
  scrollResetKey,
  sortMode,
  onSortModeChange,
  selectedCinemaId,
  onSelectCinema,
  onSearchFocus,
  onExpandFilters,
}: MobileListPanelProps) {
  const [scrollerRef, scrollerHeight] = useElementHeight();
  const listHeight = Math.max(MIN_LIST_HEIGHT, scrollerHeight - LIST_HEADING_HEIGHT);

  return (
    <>
      <div className="shrink-0 px-3 pb-2">
        <CinemaSearchField
          query={searchQuery}
          onQueryChange={onSearchQueryChange}
          onSubmit={onSearchSubmit}
          suggestions={citySuggestions}
          onSelectSuggestion={onSelectCitySuggestion}
          isGeocoding={isGeocoding}
          geocodeError={geocodeError}
          onFocus={onSearchFocus}
        />
      </div>

      {snap !== "peek" && (
        <div
          ref={scrollerRef}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain border-t border-border pt-3 pb-3"
        >
          <div className="px-3">
            <FilterPillsRow
              extraOptions={extraFilterOptions}
              activeSignatureTags={activeSignatureTags}
              onToggleSignatureTag={onToggleSignatureTag}
              activePracticalKeys={activePracticalKeys}
              onTogglePracticalKey={onTogglePracticalKey}
              activeCityName={activeCityName}
              onSelectCity={onSelectCity}
              onExpand={onExpandFilters}
            />
          </div>

          {!isLoading && !loadError && (
            <CuratedCarousel
              title="Besonders sehenswert"
              cinemas={carouselCinemas}
              imagesByCinemaId={carouselImages}
              onSelectCinema={onSelectCinema}
            />
          )}

          <div className="flex flex-col gap-2 px-3">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <h2 className="px-0.5 text-sm font-semibold text-foreground">
                {listHeading}
              </h2>
              <ListSortSelect value={sortMode} onChange={onSortModeChange} />
            </div>
            {isLoading ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                Kinos werden geladen…
              </p>
            ) : loadError ? (
              <p className="px-2 py-6 text-center text-sm text-destructive">
                Kinos konnten nicht geladen werden.
              </p>
            ) : cinemas.length === 0 ? (
              <CinemaListEmpty isAreaEmpty={isAreaEmpty} onShowAll={onShowAllCinemas} />
            ) : (
              <div style={{ height: listHeight }}>
                <CinemaList
                  cinemas={cinemas}
                  selectedCinemaId={selectedCinemaId}
                  onSelectCinema={onSelectCinema}
                  scrollResetKey={scrollResetKey}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
