"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { fetchCinemaDetails, fetchCinemaImages, fetchMapCinemas } from "@/lib/api/cinemas";
import { geocodeCity } from "@/lib/api/geocode";
import { filterCinemas } from "@/lib/filterCinemas";
import { getExtraFilterOptions } from "@/lib/filterOptions";
import { findMatchingCityInData, suggestCityNames } from "@/lib/cityMatch";
import type { Coordinates } from "@/lib/distance";
import { buildCinemaList, LIST_FOLLOWS_MAP_DEFAULT } from "@/lib/listScope";
import {
  fetchPreciseLocation,
  PRECISE_LOCATION_ERRORS,
} from "@/lib/preciseLocation";
import { DEFAULT_LIST_SORT, type ListSortMode } from "@/lib/listSort";
import { computeNotabilityScores, selectCuratedCarouselCinemas } from "@/lib/notability";
import { GERMANY_CENTER } from "@/lib/germanyBounds";
import { useReferencePoint } from "@/hooks/useReferencePoint";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/useMediaQuery";
import { useElementHeight } from "@/hooks/useElementHeight";
import { useElementRightEdge } from "@/hooks/useElementRightEdge";
import { useMapTheme } from "@/hooks/useMapTheme";
import { useCinemaParam } from "@/hooks/useCinemaParam";
import { cinemaKey, findCinemaByKey } from "@/lib/cinemaLink";
import type { PopularCity } from "@/lib/popularCities";
import { CinemaListCard } from "@/components/map/CinemaListCard";
import { CinemaDetailView } from "@/components/map/CinemaDetailView";
import { MobileSheet, getSnapHeights, type SheetSnap } from "@/components/map/MobileSheet";
import { MobileListPanel } from "@/components/map/MobileListPanel";
import { MobileDetailPanel } from "@/components/map/MobileDetailPanel";
import { MapThemeToggle } from "@/components/map/MapThemeToggle";
import type {
  CinemaDetails,
  CinemaImage,
  CinemaMapPin,
  MapPlace,
} from "@/types/cinema";

const MapView = dynamic(() => import("./MapView"), { ssr: false });

const GERMANY_CENTER_COORDS = {
  latitude: GERMANY_CENTER[0],
  longitude: GERMANY_CENTER[1],
};

/** Client-side guard against accidental bursts of Nominatim requests. */
const GEOCODE_COOLDOWN_MS = 1000;

export function MapExplorer() {
  // null until the media query is known (server + hydration): render no panel
  // for that frame rather than flashing the wrong layout.
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [rootRef, availableHeight] = useElementHeight();
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");
  const [mapTheme, setMapTheme] = useMapTheme();
  const snapHeights = getSnapHeights(availableHeight);
  const sheetHeight = isMobile ? snapHeights[sheetSnap] : undefined;
  const [panelRef, panelRightEdge] = useElementRightEdge();
  // What the panel or sheet hides of the map. At "full" only a sliver of map is
  // left, so the visible area stays the one of "half": opening the list all the
  // way must not shrink it to the cinemas in that sliver.
  const insetLeft = isMobile === false ? panelRightEdge : 0;
  const insetBottom = sheetHeight === undefined ? 0 : Math.min(sheetHeight, snapHeights.half);
  const mapInsets = useMemo(
    () => ({ left: insetLeft, bottom: insetBottom }),
    [insetLeft, insetBottom],
  );

  const [cinemas, setCinemas] = useState<CinemaMapPin[]>([]);
  const [isLoadingCinemas, setIsLoadingCinemas] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Which cinema is open lives in the URL (`?kino=`), see useCinemaParam.
  const { openKey, openCinema, closeCinema } = useCinemaParam();
  const selectedPin = useMemo(() => findCinemaByKey(cinemas, openKey), [cinemas, openKey]);
  const selectedCinemaId = selectedPin?.id ?? null;
  // A link names its cinema before the pins that resolve it have arrived.
  const isResolvingLink = openKey !== null && isLoadingCinemas;
  /** The cinema this page was opened with, until the visitor picks a place. */
  const [linkedKey, setLinkedKey] = useState(openKey);

  // The sheet follows the open cinema, however it was opened or closed: a tap,
  // a shared link or Back/Forward.
  const sheetCinema = isMobile ? openKey : null;
  const [lastSheetCinema, setLastSheetCinema] = useState<string | null>(null);
  if (sheetCinema !== lastSheetCinema) {
    setLastSheetCinema(sheetCinema);
    if (isMobile) setSheetSnap(sheetCinema ? "full" : "half");
  }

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

  /** Whether the list only shows what is in the visible map area. */
  const [listFollowsMap, setListFollowsMap] = useState(LIST_FOLLOWS_MAP_DEFAULT);
  /**
   * The carousel stays put while the map is panned. It is centred on the last
   * place the map was sent to, or on the view in which the user switched the
   * area restriction on (this field).
   */
  const [carouselPin, setCarouselPin] = useState<Coordinates | null>(null);

  const {
    referencePoint,
    viewport,
    reportViewport,
    mapTarget,
    userLocation,
    goTo,
    clearDestination,
  } = useReferencePoint();
  const activeCityName = mapTarget?.source === "override" ? mapTarget.label : null;

  /**
   * Sends the map somewhere (city pill, search, precise fix); the list and the
   * distances follow the view. Re-applying the active place flies there again.
   */
  const goToPlace = useCallback(
    (place: MapPlace) => {
      setCarouselPin(null);
      setLinkedKey(null);
      goTo(place);
    },
    [goTo],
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

  const extraFilterOptions = useMemo(() => getExtraFilterOptions(cinemas), [cinemas]);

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

  const listBounds = listFollowsMap ? (viewport?.bounds ?? null) : null;
  // Distance is computed once here (by the sort) and reused for display in
  // the list — never recomputed per row.
  const { rows: listCinemas, count: listCount } = useMemo(
    () =>
      buildCinemaList({
        cinemas: filteredCinemas,
        bounds: listBounds,
        referencePoint,
        sortMode,
        selected: selectedPin,
      }),
    [filteredCinemas, listBounds, referencePoint, sortMode, selectedPin],
  );

  // The active sort is shown by the "Sortieren nach" dropdown, so the heading
  // only says what the list contains.
  const listTitle = listBounds ? "Kinos in diesem Bereich" : "Alle Kinos";
  const listHeading =
    isLoadingCinemas || loadError
      ? listTitle
      : `${listTitle} (${listCount.toLocaleString("de-DE")})`;
  const isAreaEmpty = listBounds !== null && filteredCinemas.length > 0;
  // Moving the map re-fills or re-orders the list, so it starts at the top
  // again; a list of everything in another order is left where it is.
  const scrollResetKey = listFollowsMap || sortMode === "distance" ? referencePoint : null;

  // Notability depends only on the full corpus, not on the reference point —
  // computed once per dataset load.
  const notabilityScores = useMemo(
    () => computeNotabilityScores(cinemas),
    [cinemas],
  );

  // Curated carousel: deliberately not tied to the live map centre, see
  // `carouselPin`. After a shared link it surrounds that cinema rather than the
  // visitor's IP area, which the map never flew to.
  const linkedCinema = useMemo(
    () => findCinemaByKey(cinemas, linkedKey),
    [cinemas, linkedKey],
  );
  const chosenPlace = mapTarget?.source === "ip" ? null : mapTarget;
  const carouselCenter: Coordinates =
    carouselPin ?? chosenPlace ?? linkedCinema ?? mapTarget ?? GERMANY_CENTER_COORDS;
  const carouselCinemas = useMemo(
    () =>
      selectCuratedCarouselCinemas(
        cinemas,
        carouselCenter,
        notabilityScores,
      ),
    [cinemas, carouselCenter, notabilityScores],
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

  // An unknown `?kino=` ends up as "not loading, no details": the detail view
  // then says the cinema could not be loaded.
  const displayedCinemaDetails =
    detailsResult?.id === selectedCinemaId ? detailsResult.data : null;
  const isLoadingDetails =
    isResolvingLink ||
    (selectedCinemaId !== null && detailsResult?.id !== selectedCinemaId);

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
   * filter, and the map flies to the result.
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
      goToPlace({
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
      goToPlace({
        latitude: result.latitude,
        longitude: result.longitude,
        label: result.label,
        source: "override",
      });
      return;
    }

    // c) Neither resolved — say so, don't silently no-op.
    setGeocodeError("Ort nicht gefunden");
  }, [searchQuery, isGeocoding, cinemas, goToPlace]);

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
   * - Pill already active: sends the map back to the IP-resolved location and
   *   drops the search text that belonged to that city.
   *
   * "Active" is derived from the destination's label, so a typed search that
   * resolves to the same name (e.g. "Berlin") also lights up the pill and a
   * click on it toggles off. `isQueryResolved` is left `true` on toggle-off;
   * harmless, since the query is emptied at the same time.
   */
  const handleSelectCity = useCallback(
    (city: PopularCity) => {
      if (activeCityName === city.name) {
        // Toggle off: back to the IP-resolved location — the rest of the app
        // state (filters) stays.
        clearDestination();
        setCarouselPin(null);
        setLinkedKey(null);
        setSearchQuery("");
        setGeocodeError(null);
        return;
      }

      setGeocodeError(null);
      setSearchQuery(city.name);
      setIsQueryResolved(true);
      goToPlace({
        latitude: city.latitude,
        longitude: city.longitude,
        label: city.name,
        source: "override",
      });
    },
    [activeCityName, clearDestination, goToPlace],
  );

  /**
   * One-shot precise fix: marks the position and flies there.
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
      // the map and the IP marker stay exactly as they were.
      setLocationError(PRECISE_LOCATION_ERRORS[result.reason]);
      return;
    }

    setSearchQuery("");
    setGeocodeError(null);
    goToPlace({
      latitude: result.location.latitude,
      longitude: result.location.longitude,
      label: "Dein Standort",
      source: "precise",
    });
  }, [isLocating, goToPlace]);

  /**
   * Opens a cinema (pin, list or carousel) by putting it in the URL, which
   * drives the details fetch and `MapView`'s fly-to. Re-selecting the open one
   * changes neither; on mobile it still lifts the sheet back to "full".
   */
  const handleSelectCinema = useCallback(
    (id: string) => {
      const cinema = cinemas.find((entry) => entry.id === id);
      if (!cinema) return;
      openCinema(cinemaKey(cinema));
      if (isMobile) setSheetSnap("full");
    },
    [cinemas, openCinema, isMobile],
  );

  /** The empty state's way out: list every cinema again. */
  const showAllCinemas = useCallback(() => {
    setListFollowsMap(false);
    setCarouselPin(null);
  }, []);

  /**
   * The button on the map. Switching the restriction on also re-centres the
   * carousel here and closes an open detail view, so the list it filters is
   * actually on screen.
   */
  const toggleListFollowsMap = useCallback(() => {
    if (listFollowsMap) {
      showAllCinemas();
      return;
    }
    setListFollowsMap(true);
    setCarouselPin(referencePoint);
    closeCinema();
  }, [listFollowsMap, referencePoint, showAllCinemas, closeCinema]);

  return (
    <div ref={rootRef} className="absolute inset-0">
      <MapView
        mapTheme={mapTheme}
        cinemas={filteredCinemas}
        selectedCinema={selectedPin}
        onSelectCinema={handleSelectCinema}
        // Held back while a link is resolving, so the IP location doesn't
        // pull the map elsewhere first.
        mapTarget={isResolvingLink ? null : mapTarget}
        userLocation={userLocation}
        insets={mapInsets}
        onViewportChange={reportViewport}
        listFollowsMap={listFollowsMap}
        onToggleListFollowsMap={toggleListFollowsMap}
        // Only meaningful while distances order the list, and it would sit on
        // top of the selected cinema's pin.
        showCenterDot={sortMode === "distance" && selectedCinemaId === null}
        sheetHeight={sheetHeight}
        // At "full" the map is just a context strip; a floating button
        // there would sit on top of the sheet's drag handle.
        isMapCovered={isMobile === true && sheetSnap === "full"}
      />

      <div className="absolute top-4 right-4 z-20">
        <MapThemeToggle value={mapTheme} onChange={setMapTheme} />
      </div>

      {isMobile === true && (
        <MobileSheet
          availableHeight={availableHeight}
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
        >
          {openKey ? (
            <MobileDetailPanel
              cinema={displayedCinemaDetails}
              isLoading={isLoadingDetails}
              onBack={closeCinema}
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
              extraFilterOptions={extraFilterOptions}
              activeSignatureTags={activeSignatureTags}
              onToggleSignatureTag={toggleSignatureTag}
              activePracticalKeys={activePracticalKeys}
              onTogglePracticalKey={togglePracticalKey}
              activeCityName={activeCityName}
              onSelectCity={handleSelectCity}
              carouselCinemas={carouselCinemas}
              carouselImages={carouselImages}
              listHeading={listHeading}
              isAreaEmpty={isAreaEmpty}
              onShowAllCinemas={showAllCinemas}
              scrollResetKey={scrollResetKey}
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
        <div ref={panelRef} className="absolute top-4 bottom-4 left-4 z-20">
        {openKey ? (
          <CinemaDetailView
            cinema={displayedCinemaDetails}
            isLoading={isLoadingDetails}
            onBack={closeCinema}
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
            isPreciseLocationActive={mapTarget?.source === "precise"}
            isAreaEmpty={isAreaEmpty}
            onShowAllCinemas={showAllCinemas}
            scrollResetKey={scrollResetKey}
            extraFilterOptions={extraFilterOptions}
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
