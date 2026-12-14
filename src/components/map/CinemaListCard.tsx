"use client";

import { LocateFixed, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CinemaSearchField } from "@/components/map/CinemaSearchField";
import { FilterPillsRow } from "@/components/map/FilterPillsRow";
import { CuratedCarousel } from "@/components/map/CuratedCarousel";
import { CinemaList } from "@/components/map/CinemaList";
import { ListSortSelect } from "@/components/map/ListSortSelect";
import type { ListSortMode } from "@/lib/listSort";
import type { PopularCity } from "@/lib/popularCities";
import type { CinemaImage, CinemaMapPin } from "@/types/cinema";

interface CinemaListCardProps {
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

  onUsePreciseLocation: () => void;
  isLocating: boolean;
  locationError: string | null;
  isPreciseLocationActive: boolean;

  isAreaFilterActive: boolean;
  onClearAreaFilter: () => void;

  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;

  activeCityName: string | null;
  onSelectCity: (city: PopularCity) => void;

  carouselCinemas: CinemaMapPin[];
  carouselImages: Record<string, CinemaImage[]>;

  listHeading: string;
  sortMode: ListSortMode;
  onSortModeChange: (mode: ListSortMode) => void;
  selectedCinemaId: string | null;
  onSelectCinema: (id: string) => void;
}

export function CinemaListCard({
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
  onUsePreciseLocation,
  isLocating,
  locationError,
  isPreciseLocationActive,
  isAreaFilterActive,
  onClearAreaFilter,
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  activeCityName,
  onSelectCity,
  carouselCinemas,
  carouselImages,
  listHeading,
  sortMode,
  onSortModeChange,
  selectedCinemaId,
  onSelectCinema,
}: CinemaListCardProps) {
  return (
    <Card className="flex h-full w-95 max-w-[90vw] flex-col gap-0 overflow-hidden border-white/10 bg-card/70 p-0 backdrop-blur-xl">
      <CardHeader className="gap-2 border-b border-white/10 bg-card/95 py-4 backdrop-blur-xl">
        <CardTitle className="sr-only">Kinos in Deutschland</CardTitle>
        <div className="flex flex-col gap-1">
          <CinemaSearchField
            query={searchQuery}
            onQueryChange={onSearchQueryChange}
            onSubmit={onSearchSubmit}
            suggestions={citySuggestions}
            onSelectSuggestion={onSelectCitySuggestion}
            isGeocoding={isGeocoding}
            geocodeError={geocodeError}
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={onUsePreciseLocation}
            disabled={isLocating}
            className="w-fit px-1 text-muted-foreground hover:text-foreground"
          >
            <LocateFixed
              className={isPreciseLocationActive ? "text-emerald-400" : undefined}
            />
            {isLocating
              ? "Standort wird ermittelt…"
              : isPreciseLocationActive
                ? "Genauer Standort aktiv"
                : "Genauen Standort verwenden"}
          </Button>
          {locationError && (
            <p className="px-0.5 text-xs text-destructive">{locationError}</p>
          )}
        </div>

        {isAreaFilterActive && (
          <div className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-2.5 py-1.5">
            <Square className="size-3.5 shrink-0 text-sky-400" />
            <span className="flex-1 text-xs font-medium text-foreground">
              Auf Kartenbereich eingegrenzt
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onClearAreaFilter}
              aria-label="Bereichsfilter aufheben"
            >
              <X />
            </Button>
          </div>
        )}

        <FilterPillsRow
          activeSignatureTags={activeSignatureTags}
          onToggleSignatureTag={onToggleSignatureTag}
          activePracticalKeys={activePracticalKeys}
          onTogglePracticalKey={onTogglePracticalKey}
          activeCityName={activeCityName}
          onSelectCity={onSelectCity}
        />
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-0">
        {!isLoading && !loadError && (
          <CuratedCarousel
            title="Besonders sehenswert"
            cinemas={carouselCinemas}
            imagesByCinemaId={carouselImages}
            onSelectCinema={onSelectCinema}
          />
        )}

        {/* The list below is virtualized (only rows in view are mounted), so
            it manages its own scrolling instead of living inside the shared
            ScrollArea the carousel used to share it with. */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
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
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Keine Kinos gefunden.
            </p>
          ) : (
            <div className="min-h-0 flex-1">
              <CinemaList
                cinemas={cinemas}
                selectedCinemaId={selectedCinemaId}
                onSelectCinema={onSelectCinema}
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
