"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { fetchCinemaDetails, fetchCinemaImages, fetchMapCinemas } from "@/lib/api/cinemas";
import { geocodeCity } from "@/lib/api/geocode";
import { filterCinemas } from "@/lib/filterCinemas";
import { findMatchingCityInData, suggestCityNames } from "@/lib/cityMatch";
import { sortByDistance, type Coordinates } from "@/lib/distance";
import { boundsCenter, filterByBounds, type MapBounds } from "@/lib/mapBounds";
import {
  fetchPreciseLocation,
  PRECISE_LOCATION_ERRORS,
} from "@/lib/preciseLocation";
import { DEFAULT_LIST_SORT, applyListSort, type ListSortMode } from "@/lib/listSort";
import { computeNotabilityScores, selectCuratedCarouselCinemas } from "@/lib/notability";
import { GERMANY_CENTER } from "@/lib/germanyBounds";
import { useReferencePoint } from "@/hooks/useReferencePoint";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useElementHeight } from "@/hooks/useElementHeight";
import type { PopularCity } from "@/lib/popularCities";
import { CinemaListCard } from "@/components/map/CinemaListCard";
import { CinemaDetailView } from "@/components/map/CinemaDetailView";
import { MobileSheet, getSnapHeights, type SheetSnap } from "@/components/map/MobileSheet";
import { MobileListPanel } from "@/components/map/MobileListPanel";
import { MobileDetailPanel } from "@/components/map/MobileDetailPanel";
import type {
  CinemaDetails,
  CinemaImage,
  CinemaMapPin,
  ReferencePoint,
} from "@/types/cinema";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

const GERMANY_CENTER_COORDS = {
  latitude: GERMANY_CENTER[0],
  longitude: GERMANY_CENTER[1],
};

/** Client-side guard against accidental bursts of Nominatim requests. */
const GEOCODE_COOLDOWN_MS = 1000;

/** Below Tailwind's `md`: the side panel becomes a bottom sheet. */
const MOBILE_QUERY = "(max-width: 767px)";

export function MapExplorer() {
  // null until the media query is known (server + hydration): render no panel
  // for that frame rather than flashing the wrong layout.
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [rootRef, availableHeight] = useElementHeight();
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");
  const sheetHeight = isMobile ? getSnapHeights(availableHeight)[sheetSnap] : undefined;

  const [cinemas, setCinemas] = useState<CinemaMapPin[]>([]);
  const [isLoadingCinemas, setIsLoadingCinemas] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedCinemaId, setSelectedCinemaId] = useState<string | null>(null);
  // Keyed by cinema id so loading/displayed state can be derived by
  // comparing against selectedCinemaId, instead of tracking a separate
  // "isLoading" flag that would need setState calls in the effect body.
  const [detailsResult, setDetailsResult] = useState<{
    id: string;
    data: CinemaDetails | null;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  // Once a submitted search has resolved to a location, the typed text has
  // done its job as a place name. Keeping it as a live name/city text filter
  // would hide every cinema near a typo'd or geocoded place ("Hamburgg",
  // "Zugspitze") — so the filter is suspended until the user edits the text.
  const [isQueryResolved, setIsQueryResolved] = useState(false);
  const [activeSignatureTags, setActiveSignatureTags] = useState<string[]>([]);
  const [activePracticalKeys, setActivePracticalKeys] = useState<string[]>([]);
  /** "Sortieren nach": distance by default (A–Z while there is no reference point). */
  const [sortMode, setSortMode] = useState<ListSortMode>(DEFAULT_LIST_SORT);

  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const lastGeocodeAtRef = useRef(0);

  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  /** Bounding box from "Diesen Bereich durchsuchen"; null = normal view. */
  const [areaFilter, setAreaFilter] = useState<MapBounds | null>(null);

  const {
    referencePoint,
    setReferencePointOverride,
    clearReferencePointOverride,
  } = useReferencePoint();
  const activeCityName = referencePoint?.source === "override" ? referencePoint.label : null;

  /**
   * Picking a new reference point (city pill, search, precise fix) supersedes
   * any area filter: the map is about to fly elsewhere, so a box drawn around
   * the previous viewport would leave the list scoped to an unrelated area.
   *
   * Exists so every "go somewhere" path does both writes together — calling
   * `setReferencePointOverride` directly would forget the area reset.
   *
   * Edge cases:
   * - Re-applying the point that is already active still clears the area
   *   filter, and `MapView` re-flies to it (new object identity).
   * - Does not touch the selection: an open detail view stays open, and the
   *   reference fly-to in `MapView` is skipped while a cinema is selected.
   */
  const applyReferencePoint = useCallback(
    (point: ReferencePoint) => {
      setAreaFilter(null);
      setReferencePointOverride(point);
    },
    [setReferencePointOverride],
  );

  const [carouselImages, setCarouselImages] = useState<Record<string, CinemaImage[]>>({});

  useEffect(() => {
    let cancelled = false;

    fetchMapCinemas()
      .then((data) => {
        if (!cancelled) setCinemas(data);
      })
      .catch((error: Error) => {
        if (!cancelled) setLoadError(error.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCinemas(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedCinemaId) return;

    let cancelled = false;

    fetchCinemaDetails(selectedCinemaId)
      .then((data) => {
        if (!cancelled) setDetailsResult({ id: selectedCinemaId, data });
      })
      .catch(() => {
        if (!cancelled) setDetailsResult({ id: selectedCinemaId, data: null });
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCinemaId]);

  const filteredCinemas = useMemo(
    () =>
      filterCinemas(
        cinemas,
        isQueryResolved ? "" : searchQuery,
        activeSignatureTags,
        activePracticalKeys,
      ),
    [cinemas, searchQuery, isQueryResolved, activeSignatureTags, activePracticalKeys],
  );

  /**
   * The single "current scope" center that the map (area-drift anchor), the
   * list sort, and the carousel query all read from — whichever of these set
   * it most recently: the IP/city/precise reference point, or the centroid
   * of an active "search this area" box. Keeping this as one derived value
   * (instead of each consumer re-deriving its own notion of "where are we
   * looking") is what keeps them from drifting out of sync with each other.
   */
  const currentScope = useMemo<Coordinates | null>(() => {
    if (areaFilter) return boundsCenter(areaFilter);
    if (referencePoint) {
      return {
        latitude: referencePoint.latitude,
        longitude: referencePoint.longitude,
      };
    }
    return null;
  }, [areaFilter, referencePoint]);

  // Distance is computed once here (by the sort) and reused for display in
  // the list — never recomputed per row.
  const listCinemas = useMemo(() => {
    const getCoords = (cinema: CinemaMapPin) => ({
      latitude: cinema.latitude,
      longitude: cinema.longitude,
    });

    // An area search additionally restricts the list to the cinemas inside
    // the box — the scope center alone (shared with the carousel) only
    // decides the sort order, not which cinemas qualify.
    const scoped = areaFilter
      ? filterByBounds(filteredCinemas, areaFilter, getCoords)
      : filteredCinemas;

    const ordered = currentScope
      ? sortByDistance(scoped, currentScope, getCoords).map(
          ({ item, distanceKm }) => ({ cinema: item, distanceKm }),
        )
      : scoped.map((cinema) => ({ cinema, distanceKm: null as number | null }));

    // The order above (distance, else A–Z) is the "distance" mode; the other
    // modes re-order it (see applyListSort).
    return applyListSort(ordered, sortMode);
  }, [filteredCinemas, areaFilter, currentScope, sortMode]);

  // The active sort is shown by the "Sortieren nach" dropdown, so the heading
  // only says what the list contains.
  const listHeading = areaFilter ? "Kinos in diesem Bereich" : "Alle Kinos";

  // Notability depends only on the full corpus, not on the reference point —
  // computed once per dataset load.
  const notabilityScores = useMemo(
    () => computeNotabilityScores(cinemas),
    [cinemas],
  );

  // Curated carousel: ranked against the same `currentScope` the list sort
  // and the map's area-drift check use, so switching to "search this area"
  // re-centers the carousel on the box instead of leaving it anchored to the
  // reference point it was scoped to before.
  const carouselCinemas = useMemo(
    () =>
      selectCuratedCarouselCinemas(
        cinemas,
        currentScope ?? GERMANY_CENTER_COORDS,
        notabilityScores,
      ),
    [cinemas, currentScope, notabilityScores],
  );

  const carouselIdsKey = useMemo(
    () => carouselCinemas.map((cinema) => cinema.id).join(","),
    [carouselCinemas],
  );

  useEffect(() => {
    let cancelled = false;
    const ids = carouselIdsKey ? carouselIdsKey.split(",") : [];

    fetchCinemaImages(ids)
      .then((data) => {
        if (!cancelled) setCarouselImages(data);
      })
      .catch(() => {
        if (!cancelled) setCarouselImages({});
      });

    return () => {
      cancelled = true;
    };
  }, [carouselIdsKey]);

  const selectedPin = useMemo(
    () => cinemas.find((cinema) => cinema.id === selectedCinemaId) ?? null,
    [cinemas, selectedCinemaId],
  );

  const displayedCinemaDetails =
    detailsResult?.id === selectedCinemaId ? detailsResult.data : null;
  const isLoadingDetails =
    selectedCinemaId !== null && detailsResult?.id !== selectedCinemaId;

  /**
   * Adds the format tag to the active filter set, or removes it if present.
   * Shared by the quick pills and the expanded "Alle Merkmale" panel so both
   * stay in sync off one array. Active tags are AND-combined in
   * `filterCinemas`: each extra tag narrows the result, it never widens it.
   *
   * Uses a functional update so two fast clicks in the same frame can't both
   * read the same stale array and lose one toggle. Stable identity (no deps),
   * so passing it down doesn't re-render memoized children.
   */
  const toggleSignatureTag = useCallback((tag: string) => {
    setActiveSignatureTags((current) =>
      current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag],
    );
  }, []);

  /**
   * Same toggle as `toggleSignatureTag`, for the amenity/accessibility keys
   * under "Praktische Filter". Kept as a separate array because
   * `filterCinemas` checks them with a different predicate
   * (`cinemaHasPracticalFeature`) than the format tags. Also AND-combined.
   */
  const togglePracticalKey = useCallback((key: string) => {
    setActivePracticalKeys((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    );
  }, []);

  /**
   * Typing only updates the text filter — the reference point never moves
   * until the search is explicitly submitted (Enter), so a partial city
   * name never auto-jumps the map mid-keystroke.
   *
   * Also re-arms the text filter (`isQueryResolved = false`): after a
   * submitted search the text is ignored as a filter, and any edit means the
   * user is typing a new query that should filter again. The previous
   * geocode error is cleared because it referred to the old text.
   */
  const handleSearchQueryChange = useCallback((query: string) => {
    setSearchQuery(query);
    setIsQueryResolved(false);
    setGeocodeError(null);
  }, []);

  /**
   * The single place a typed query is turned into a location: local city
   * match first, Nominatim (via `/api/geocode`) second, an inline error last.
   * On success the query is marked resolved so it stops acting as a text
   * filter, and the result becomes the reference point.
   *
   * Takes an optional override so a clicked autocomplete suggestion can
   * submit immediately with its own value — `searchQuery` wouldn't be
   * up to date yet within the same event if we only read the state.
   *
   * Edge cases:
   * - Empty / whitespace-only input, or a lookup already in flight: no-op.
   * - A second Nominatim lookup within `GEOCODE_COOLDOWN_MS` returns without
   *   any feedback (no error, no spinner). Local matches skip the cooldown.
   * - `geocodeCity` returns null on a non-OK response, but a network failure
   *   rejects the `fetch` — that rejection is not caught here, so
   *   `isGeocoding` would stay `true` and keep the input disabled.
   */
  const handleSearchSubmit = useCallback(async (queryOverride?: string) => {
    const trimmed = (queryOverride ?? searchQuery).trim();
    if (!trimmed || isGeocoding) return;

    // a) Fuzzy-match against city names already in our own data — no
    // external call, works offline, and covers typos/partial input.
    const localMatch = findMatchingCityInData(trimmed, cinemas);
    if (localMatch) {
      setGeocodeError(null);
      setIsQueryResolved(true);
      applyReferencePoint({
        latitude: localMatch.latitude,
        longitude: localMatch.longitude,
        label: localMatch.name,
        source: "override",
      });
      return;
    }

    // b) Fall back to Nominatim, but only if the local dataset has nothing —
    // and only if we're past the client-side cooldown.
    const now = Date.now();
    if (now - lastGeocodeAtRef.current < GEOCODE_COOLDOWN_MS) return;
    lastGeocodeAtRef.current = now;

    setIsGeocoding(true);
    const result = await geocodeCity(trimmed);
    setIsGeocoding(false);

    if (result) {
      setGeocodeError(null);
      setIsQueryResolved(true);
      applyReferencePoint({
        latitude: result.latitude,
        longitude: result.longitude,
        label: result.label,
        source: "override",
      });
      return;
    }

    // c) Neither resolved — say so, don't silently no-op.
    setGeocodeError("Ort nicht gefunden");
  }, [searchQuery, isGeocoding, cinemas, applyReferencePoint]);

  // Up to 5 city names for the live autocomplete dropdown, drawn from the
  // same local dataset `findMatchingCityInData` already uses — no extra
  // network calls, and only while there's something to match against.
  const citySuggestions = useMemo(
    () => (searchQuery.trim() ? suggestCityNames(searchQuery, cinemas) : []),
    [searchQuery, cinemas],
  );

  /**
   * Selecting a suggestion both fills the input and acts as if Enter was
   * pressed — unlike typing, which only live-filters until submitted.
   *
   * Passes `cityName` straight into `handleSearchSubmit` because the
   * `setSearchQuery` above hasn't taken effect yet in this event. The
   * `isQueryResolved = false` write is immediately superseded by the submit
   * on success; it only sticks if the submit bails (e.g. lookup in flight).
   */
  const handleSelectCitySuggestion = useCallback(
    (cityName: string) => {
      setSearchQuery(cityName);
      setIsQueryResolved(false);
      setGeocodeError(null);
      handleSearchSubmit(cityName);
    },
    [handleSearchSubmit],
  );

  /**
   * Popular-city pill handler, behaving as a toggle.
   *
   * - Pill not active: writes the city name into the search box (so the user
   *   sees what's applied) but marks it resolved, so it doesn't also act as
   *   a "name contains Berlin" text filter; then applies the city's fixed
   *   coordinates — no geocoding needed.
   * - Pill already active: reverts to the IP-resolved location by clearing
   *   only the override, and drops the area filter and search text that
   *   belonged to that city.
   *
   * "Active" is derived from the override's label, so a typed search that
   * resolves to the same name (e.g. "Berlin") also lights up the pill and a
   * click on it toggles off. `isQueryResolved` is left `true` on toggle-off;
   * harmless, since the query is emptied at the same time.
   */
  const handleSelectCity = useCallback(
    (city: PopularCity) => {
      if (activeCityName === city.name) {
        // Toggle off: clear only the override, reverting to the IP-resolved
        // location — the rest of the app state (filters, search text) stays.
        clearReferencePointOverride();
        setAreaFilter(null);
        setSearchQuery("");
        setGeocodeError(null);
        return;
      }

      setGeocodeError(null);
      setSearchQuery(city.name);
      setIsQueryResolved(true);
      applyReferencePoint({
        latitude: city.latitude,
        longitude: city.longitude,
        label: city.name,
        source: "override",
      });
    },
    [activeCityName, clearReferencePointOverride, applyReferencePoint],
  );

  /**
   * One-shot precise fix, written into the same shared reference point a city
   * search sets — not a parallel "user location" concept.
   *
   * Edge cases:
   * - Re-entrant clicks while the browser prompt is open are ignored.
   * - Denied / unsupported / timeout (10 s) / unavailable: only
   *   `locationError` is set; `fetchPreciseLocation` never throws, so
   *   `isLocating` always resets.
   * - On success the search text is cleared — it described a place the user
   *   is no longer looking at.
   */
  const handleUsePreciseLocation = useCallback(async () => {
    if (isLocating) return;

    setIsLocating(true);
    setLocationError(null);
    const result = await fetchPreciseLocation();
    setIsLocating(false);

    if (!result.ok) {
      // Denial/unavailability is surfaced inline and nothing else changes —
      // the existing IP or searched reference point stays exactly as it was.
      setLocationError(PRECISE_LOCATION_ERRORS[result.reason]);
      return;
    }

    setSearchQuery("");
    setGeocodeError(null);
    applyReferencePoint({
      latitude: result.location.latitude,
      longitude: result.location.longitude,
      label: "Dein Standort",
      source: "precise",
    });
  }, [isLocating, applyReferencePoint]);

  /**
   * ✕ on the "Auf Kartenbereich eingegrenzt" chip. Scope falls back to the
   * reference point (or none), so the list re-sorts around it; the map does
   * not move, and the "search this area" button reappears if the viewport is
   * still far from that anchor.
   */
  const clearAreaFilter = useCallback(() => setAreaFilter(null), []);

  /**
   * On mobile, opening a cinema (pin or list item) lifts the sheet to "full"
   * for the detail view; going back lands on "half" so the list is visible.
   *
   * Selecting changes `selectedCinemaId`, which drives both the details fetch
   * effect and `MapView`'s fly-to. Re-selecting the same id is a no-op for
   * both (no state change), apart from the sheet snap on mobile.
   */
  const handleSelectCinema = useCallback(
    (id: string) => {
      setSelectedCinemaId(id);
      if (isMobile) setSheetSnap("full");
    },
    [isMobile],
  );

  /**
   * "Zurück" from the detail view. Leaves `detailsResult` in place: it is
   * keyed by id, so it simply stops matching and is never shown stale — and
   * re-opening the same cinema shows it instantly while the refetch runs.
   * The map camera stays where the selection put it.
   */
  const clearSelection = useCallback(() => {
    setSelectedCinemaId(null);
    if (isMobile) setSheetSnap("half");
  }, [isMobile]);

  /**
   * "Search this area" is offered from the map regardless of whether the
   * detail view is currently showing — clicking it while a cinema is open
   * closes the detail view and returns to the (now area-filtered) list,
   * rather than silently applying a filter behind a panel that can't show it.
   *
   * The reference point is kept: its dot stays on the map, and clearing the
   * area filter falls back to it. The box centroid becomes
   * the new `currentScope`, so the map's drift anchor moves with it and the
   * button hides until the user pans away again.
   */
  const handleSearchThisArea = useCallback((bounds: MapBounds) => {
    setAreaFilter(bounds);
    setSelectedCinemaId(null);
  }, []);

  return (
    <div ref={rootRef} className="absolute inset-0">
      <MapView
        cinemas={filteredCinemas}
        selectedCinema={selectedPin}
        onSelectCinema={handleSelectCinema}
        referencePoint={referencePoint}
        areaAnchor={currentScope}
        onSearchThisArea={handleSearchThisArea}
        sheetHeight={sheetHeight}
        // At "full" the map is just a context strip; a floating button
        // there would sit on top of the sheet's drag handle.
        hideAreaButton={isMobile === true && sheetSnap === "full"}
      />

      {isMobile === true && (
        <MobileSheet
          availableHeight={availableHeight}
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
        >
          {selectedCinemaId ? (
            <MobileDetailPanel
              cinema={displayedCinemaDetails}
              isLoading={isLoadingDetails}
              onBack={clearSelection}
            />
          ) : (
            <MobileListPanel
              snap={sheetSnap}
              cinemas={listCinemas}
              isLoading={isLoadingCinemas}
              loadError={loadError}
              searchQuery={searchQuery}
              onSearchQueryChange={handleSearchQueryChange}
              onSearchSubmit={handleSearchSubmit}
              citySuggestions={citySuggestions}
              onSelectCitySuggestion={handleSelectCitySuggestion}
              isGeocoding={isGeocoding}
              geocodeError={geocodeError}
              activeSignatureTags={activeSignatureTags}
              onToggleSignatureTag={toggleSignatureTag}
              activePracticalKeys={activePracticalKeys}
              onTogglePracticalKey={togglePracticalKey}
              activeCityName={activeCityName}
              onSelectCity={handleSelectCity}
              carouselCinemas={carouselCinemas}
              carouselImages={carouselImages}
              listHeading={listHeading}
              sortMode={sortMode}
              onSortModeChange={setSortMode}
              selectedCinemaId={selectedCinemaId}
              onSelectCinema={handleSelectCinema}
              onSearchFocus={() => setSheetSnap((s) => (s === "peek" ? "half" : s))}
              onExpandFilters={() => setSheetSnap("full")}
            />
          )}
        </MobileSheet>
      )}

      {isMobile === false && (
        <div className="absolute top-4 bottom-4 left-4 z-20">
        {selectedCinemaId ? (
          <CinemaDetailView
            cinema={displayedCinemaDetails}
            isLoading={isLoadingDetails}
            onBack={clearSelection}
          />
        ) : (
          <CinemaListCard
            cinemas={listCinemas}
            isLoading={isLoadingCinemas}
            loadError={loadError}
            searchQuery={searchQuery}
            onSearchQueryChange={handleSearchQueryChange}
            onSearchSubmit={handleSearchSubmit}
            citySuggestions={citySuggestions}
            onSelectCitySuggestion={handleSelectCitySuggestion}
            isGeocoding={isGeocoding}
            geocodeError={geocodeError}
            onUsePreciseLocation={handleUsePreciseLocation}
            isLocating={isLocating}
            locationError={locationError}
            isPreciseLocationActive={referencePoint?.source === "precise"}
            isAreaFilterActive={areaFilter !== null}
            onClearAreaFilter={clearAreaFilter}
            activeSignatureTags={activeSignatureTags}
            onToggleSignatureTag={toggleSignatureTag}
            activePracticalKeys={activePracticalKeys}
            onTogglePracticalKey={togglePracticalKey}
            activeCityName={activeCityName}
            onSelectCity={handleSelectCity}
            carouselCinemas={carouselCinemas}
            carouselImages={carouselImages}
            listHeading={listHeading}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            selectedCinemaId={selectedCinemaId}
            onSelectCinema={handleSelectCinema}
          />
        )}
        </div>
      )}
    </div>
  );
}
