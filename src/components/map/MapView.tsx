"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Source,
  Layer,
  NavigationControl,
  MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerCount } from "maplibre-gl";
import { Search } from "lucide-react";
import {
  GERMANY_BOUNDS,
  GERMANY_CENTER,
  GERMANY_MAX_ZOOM,
  GERMANY_MIN_ZOOM,
} from "@/lib/germanyBounds";
import { hasDriftedFrom, type MapBounds } from "@/lib/mapBounds";
import type { Coordinates } from "@/lib/distance";
import type { CinemaMapPin, ReferencePoint } from "@/types/cinema";
import type { FeatureCollection, Point } from "geojson";
import type { ExpressionSpecification } from "maplibre-gl";

// Set worker count once globally at the module level
setWorkerCount(4);

/** Regional/city-level zoom used when flying to a resolved reference point. */
const REFERENCE_POINT_ZOOM = 11;

/**
 * `moveend` already fires once per gesture, but inertia/momentum panning and
 * repeated wheel zooms fire it in bursts — this coalesces those into one
 * bounds read instead of recomputing the overlay on every intermediate stop.
 */
const BOUNDS_DEBOUNCE_MS = 250;

/**
 * How far the viewport must drift from the anchor, as a fraction of its own
 * radius, before "search this area" is offered. ~0.35 means the anchor has
 * moved roughly a third of the way to the edge of the view — enough to be
 * looking somewhere else, not so little that a nudge surfaces the button.
 */
const AREA_DRIFT_THRESHOLD = 0.35;

/** Labels only appear once zoomed in far enough to be legible. */
const LABEL_MIN_ZOOM = 9.5;

const REFERENCE_DOT_RADIUS = 6;
const REFERENCE_HALO_MIN_RADIUS = REFERENCE_DOT_RADIUS;
const REFERENCE_HALO_MAX_RADIUS = 18;
const REFERENCE_PULSE_MS = 1500;
const REFERENCE_DOT_STROKE = "#141414"; // matches --background
const REFERENCE_COLORS: Record<ReferencePoint["source"], string> = {
  // Theme token, resolved at runtime (see getThemeColor). The theme's
  // secondary accent (cyan) is stored in --destructive.
  ip: "var(--destructive)",
  precise: "#34d399",
  override: "#38bdf8",
};

/**
 * GL paint can't read CSS variables, so resolve "var(--x)" via the DOM.
 *
 * Exists so map colors can follow the theme tokens in globals.css instead of
 * duplicating hex values here.
 *
 * Edge cases:
 * - Non-`var()` values (plain hex) pass through unchanged.
 * - Only the bare `var(--name)` form is recognised; `var(--x, fallback)`
 *   also passes through unchanged and would be an invalid GL color.
 * - Server render (no `document`): returned as-is. MapView is client-only,
 *   so this is a guard rather than a real path.
 * - Undefined or empty custom property: falls back to `#42BFDD`.
 * - Read once per render, so a runtime theme switch only shows up after the
 *   next re-render.
 */
function resolveColor(value: string): string {
  const match = value.match(/^var\((--[\w-]+)\)$/);
  if (!match || typeof document === "undefined") return value;
  return (
    getComputedStyle(document.documentElement).getPropertyValue(match[1]).trim() ||
    "#42BFDD"
  );
}

/**
 * Text drawn next to the reference dot. Fixed wording for the two automatic
 * sources makes it clear how much to trust the dot's position: an IP lookup
 * is often off by kilometres, while "Dein Standort" is a GPS-grade fix.
 *
 * For `"ip"` this ignores `point.label`, even though `useReferencePoint`
 * stores the resolved city name there; a city name on the dot could read as
 * more precise than the lookup is. Overrides (city pill, search) show their
 * own label.
 */
function referenceLabel(point: ReferencePoint): string {
  if (point.source === "ip") return "Ungefährer Standort";
  if (point.source === "precise") return "Dein Standort";
  return point.label;
}

/** Small icons below zoom 10, large ones from there on. */
const PIN_ICON_IMAGE: ExpressionSpecification = [
  "step",
  ["zoom"],
  [
    "case",
    ["==", ["get", "format"], "analog"], "film_small",
    ["==", ["get", "format"], "imax"], "imax_small",
    "default_small",
  ],
  10,
  [
    "case",
    ["==", ["get", "format"], "analog"], "film_large",
    ["==", ["get", "format"], "imax"], "imax_large",
    "default_large",
  ],
];

/**
 * Zoom-interpolated pin size; the hovered variant is the enlarged one.
 *
 * Exists as a factory so the base layer and the hover overlay share one size
 * curve and can't drift apart. Values are `icon-size` multipliers of the
 * image's CSS size (already normalised via `pixelRatio` in `handleMapLoad`).
 * The 9.9 → 10 stop pair makes a deliberate jump: at zoom 10
 * `PIN_ICON_IMAGE` swaps small icons for large ones, and the size has to
 * step with it rather than interpolate across the swap.
 */
const pinSize = (hovered: boolean): ExpressionSpecification => [
  "interpolate",
  ["linear"],
  ["zoom"],
  4.5, hovered ? 0.5 : 0.4,
  9.9, hovered ? 0.875 : 0.7,
  10, hovered ? 1.25 : 1.1,
  14, hovered ? 1.55 : 1.4,
];

interface MapViewProps {
  cinemas: CinemaMapPin[];
  selectedCinema: CinemaMapPin | null;
  onSelectCinema: (id: string) => void;
  referencePoint: ReferencePoint | null;
  /**
   * What the currently displayed results are scoped to — the active area
   * filter's center, or the reference point. Panning away from it is what
   * offers "search this area".
   */
  areaAnchor: Coordinates | null;
  onSearchThisArea: (bounds: MapBounds) => void;
  /**
   * Mobile only: visible height (px) of the bottom sheet covering the map.
   * Undefined on desktop, where the panel sits beside the map.
   */
  sheetHeight?: number;
  hideAreaButton?: boolean;
}

export default function MapView({
  cinemas,
  selectedCinema,
  onSelectCinema,
  referencePoint,
  areaAnchor,
  onSearchThisArea,
  sheetHeight,
  hideAreaButton = false,
}: MapViewProps) {
  const mapRef = useRef<MapRef>(null);
  // The pulse animation must not start before `load`: it dirties the style
  // every frame, which keeps the map from ever reporting itself as loaded.
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | number | null>(null);
  /** Last user-driven viewport; null while the camera is app-controlled. */
  const [viewBounds, setViewBounds] = useState<MapBounds | null>(null);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
    };
  }, []);

  // Read inside the camera effects below without re-running them on snap changes.
  const sheetHeightRef = useRef(sheetHeight);
  useEffect(() => {
    sheetHeightRef.current = sheetHeight;
  }, [sheetHeight]);

  // Single source of truth for canvas sizing: anything that changes the map
  // container's box (window resize/rotation, panel or sheet layout, a web-font
  // swap reflowing the page) triggers one resize here. The sheet overlays the
  // map without resizing it, so snap changes need no separate call.
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapReady, setMapReady] = useState(false);
  useEffect(() => {
    const node = containerRef.current;
    if (!node || !mapReady) return;
    const resize = () => mapRef.current?.resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    // The map may have measured its container before fonts/layout settled.
    resize();
    document.fonts.ready.then(resize);
    return () => observer.disconnect();
  }, [mapReady]);

  /**
   * Records the viewport the user has moved to, which is what
   * "Diesen Bereich durchsuchen" would search.
   *
   * Edge cases:
   * - App-driven camera moves (`flyTo` from a selection or reference point)
   *   have no `originalEvent`; they clear `viewBounds` so the button never
   *   appears for a view the user didn't choose.
   * - Bursts of `moveend` (inertia, repeated wheel zoom) are coalesced by
   *   restarting a 250 ms timer; only the last stop is read.
   * - Bounds are read from the map when the timer fires, not from the event,
   *   so they reflect the final settled viewport.
   */
  const handleMoveEnd = useCallback((event: ViewStateChangeEvent) => {
    if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);

    // A move with no originalEvent is the app placing the camera (flyTo to a
    // new reference point or a selected cinema), not the user exploring —
    // drop any pending offer rather than re-arming it against a viewport the
    // user didn't choose.
    if (!event.originalEvent) {
      setViewBounds(null);
      return;
    }

    const map = event.target;
    boundsTimerRef.current = setTimeout(() => {
      const bounds = map.getBounds();
      setViewBounds({
        west: bounds.getWest(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        north: bounds.getNorth(),
      });
    }, BOUNDS_DEBOUNCE_MS);
  }, []);

  const canSearchArea =
    viewBounds !== null &&
    (areaAnchor === null ||
      hasDriftedFrom(viewBounds, areaAnchor, AREA_DRIFT_THRESHOLD));

  // 1. Convert cinema pins to GeoJSON
  // Categorizes formats: combines 35mm and 70mm as "analog", IMAX as "imax", rest as "standard"
  const geojson = useMemo<FeatureCollection<Point>>(() => {
    return {
      type: "FeatureCollection",
      features: cinemas.map((cinema) => {
        const isAnalog = cinema.has_70mm || (cinema as any).has_35mm;
        const format = cinema.has_imax
          ? "imax"
          : isAnalog
            ? "analog"
            : "standard";

        const sortPriority = cinema.has_imax ? 2 : isAnalog ? 1 : 0;

        return {
          type: "Feature",
          id: cinema.id,
          geometry: {
            type: "Point",
            coordinates: [cinema.longitude, cinema.latitude],
          },
          properties: {
            id: cinema.id,
            name: cinema.name,
            format,
            sortPriority,
          },
        };
      }),
    };
  }, [cinemas]);

  const referenceGeojson = useMemo<FeatureCollection<Point>>(
    () => ({
      type: "FeatureCollection",
      features: referencePoint
        ? [
            {
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [referencePoint.longitude, referencePoint.latitude],
              },
              properties: { label: referenceLabel(referencePoint) },
            },
          ]
        : [],
    }),
    [referencePoint]
  );
  const referenceColor = referencePoint
    ? resolveColor(REFERENCE_COLORS[referencePoint.source])
    : "#000000";
  const isApproximate = referencePoint?.source === "ip";

  // Pulse ring around the approximate location (GL equivalent of animate-ping).
  useEffect(() => {
    if (!isApproximate || !mapLoaded) return;
    let frame = 0;
    const tick = (now: number) => {
      const map = mapRef.current?.getMap();
      if (map?.getLayer("reference-halo")) {
        const t = (now % REFERENCE_PULSE_MS) / REFERENCE_PULSE_MS;
        map.setPaintProperty(
          "reference-halo",
          "circle-radius",
          REFERENCE_HALO_MIN_RADIUS + t * (REFERENCE_HALO_MAX_RADIUS - REFERENCE_HALO_MIN_RADIUS)
        );
        map.setPaintProperty("reference-halo", "circle-opacity", 0.6 * (1 - t));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isApproximate, mapLoaded]);

  const selectedId = selectedCinema?.id ?? null;
  const hoverGeojson = useMemo<FeatureCollection<Point>>(() => {
    const features = geojson.features
      .filter((f) => f.properties?.id === hoveredId || f.properties?.id === selectedId)
      .map((f) => ({
        ...f,
        properties: { ...f.properties, hovered: f.properties?.id === hoveredId },
      }));
    return { type: "FeatureCollection", features };
  }, [geojson, hoveredId, selectedId]);

  // 2. Load all 6 SVG icon variants into MapLibre GPU memory
  /**
   * One-time setup on the map's `load` event: flips the two readiness flags
   * (pulse animation, resize observer) and registers the pin icons that
   * `PIN_ICON_IMAGE` refers to by name.
   *
   * Icons are rasterised at `devicePixelRatio × 3` and registered with a
   * matching `pixelRatio`, so they stay sharp at the largest hover size
   * instead of being upscaled from a 1× bitmap. Each SVG is fitted into its
   * box by its own aspect ratio, so non-square icons aren't stretched.
   *
   * Edge cases:
   * - Images load asynchronously, so pins of a given type are invisible
   *   until their icon arrives (MapLibre skips symbols with missing images).
   * - The `hasImage` guard skips a name that is already registered on this
   *   map instance, since `addImage` throws on duplicates.
   * - No `onerror`: a missing SVG leaves that pin type invisible, silently.
   * - DPR is read once; moving the window to a screen with a different DPR
   *   does not re-rasterise.
   */
  const handleMapLoad = (event: maplibregl.MapLibreEvent) => {
    const map = event.target;
    setMapLoaded(true);
    setMapReady(true);

    const dpr = window.devicePixelRatio || 1;
    // Upsample factor so WebGL textures remain crisp when icon-size reaches 1.75x
    const renderScale = 3; 

    const icons = [
      { name: "default_small", url: "/map/default_small.svg", width: 16, height: 16 },
      { name: "film_small", url: "/map/film_small.svg", width: 16, height: 16 },
      { name: "imax_small", url: "/map/imax_small.svg", width: 16, height: 16 },
      { name: "default_large", url: "/map/default_large.svg", width: 32, height: 24 },
      { name: "film_large", url: "/map/film_large.svg", width: 32, height: 32 },
      { name: "imax_large", url: "/map/imax_large.svg", width: 32, height: 22 },
    ];

    icons.forEach(({ name, url, width, height }) => {
      const img = new Image();
      img.onload = () => {
        if (map.hasImage(name)) return;
        // width/height are the icon's bounding box in CSS px. The SVGs carry
        // explicit intrinsic sizes, so natural* is the same in every engine;
        // fit the icon into the box by that ratio. Handing maplibre an image
        // whose box ratio differs from the SVG's would stretch it (ovals).
        const fit = Math.min(width / img.naturalWidth, height / img.naturalHeight);
        const scale = fit * dpr * renderScale;
        img.width = Math.round(img.naturalWidth * scale);
        img.height = Math.round(img.naturalHeight * scale);
        // High pixelRatio shrinks the dense texture back to crisp CSS dimensions
        map.addImage(name, img, { pixelRatio: dpr * renderScale });
      };
      img.src = url;
    });
  };

  // 3. Handle camera transition on selected cinema change
  useEffect(() => {
    if (!selectedCinema || !mapRef.current) return;

    mapRef.current.flyTo({
      center: [selectedCinema.longitude, selectedCinema.latitude],
      zoom: Math.max(mapRef.current.getZoom(), 13),
      // Aim at the part of the map the sheet leaves uncovered.
      padding: { bottom: sheetHeightRef.current ?? 0 },
      duration: 600,
      essential: true,
    });
  }, [selectedCinema]);

  // 3b. Fly to the reference point (IP lookup or a picked city) at a
  // city/regional zoom level. Skipped while a cinema is selected so it
  // doesn't fight the camera transition above.
  useEffect(() => {
    if (!referencePoint || selectedCinema || !mapRef.current) return;

    mapRef.current.flyTo({
      center: [referencePoint.longitude, referencePoint.latitude],
      zoom: REFERENCE_POINT_ZOOM,
      padding: { bottom: sheetHeightRef.current ?? 0 },
      duration: 800,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referencePoint]);

  // 4. Handle GPU vector layer clicks
  /**
   * Pin click → select that cinema. Only layers listed in
   * `interactiveLayerIds` populate `event.features`, so a click on the base
   * map or a label does nothing (it does not deselect).
   *
   * The hover overlay is interactive too, so clicking the enlarged hovered
   * pin works even though the base pin under it is hidden. With overlapping
   * pins, the topmost feature (`features[0]`) wins.
   */
  const handleMapClick = (event: any) => {
    const feature = event.features && event.features[0];
    if (feature && feature.properties?.id) {
      onSelectCinema(feature.properties.id);
    }
  };

  /**
   * Drives pin hover: pointer cursor plus `hoveredId`, which feeds both the
   * enlarged overlay (`hoverGeojson`) and the feature-state effect.
   *
   * Fires on every pointer move over the map, so state is only written when
   * the hovered id actually changes; otherwise each mouse move would
   * re-render the component and rebuild `hoverGeojson`. Not memoised: it
   * reads the current `hoveredId` from the render it was created in.
   */
  const handleMouseMove = (event: maplibregl.MapLayerMouseEvent) => {
    const feature = event.features && event.features[0];
    const map = mapRef.current?.getMap();

    if (!map) return;

    if (feature && feature.properties?.id) {
      map.getCanvas().style.cursor = "pointer";
      if (hoveredId !== feature.properties.id) {
        setHoveredId(feature.properties.id);
      }
    } else if (hoveredId !== null) {
      map.getCanvas().style.cursor = "";
      setHoveredId(null);
    }
  };

  /**
   * Resets cursor and hover. Runs on mouse leave (no `mousemove` fires once
   * the pointer is off the canvas, so the last hover would otherwise stick)
   * and on move start (panning or flying moves pins out from under a still
   * cursor, leaving the hover attached to the wrong spot).
   */
  const clearHover = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map) {
      map.getCanvas().style.cursor = "";
    }
    setHoveredId(null);
  }, []);

  const handleMouseLeave = clearHover;

  // Mirror hover/selection into feature-state (paint-only, so no re-layout).
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !map.getSource("cinemas-source")) return;

    const set = (id: string | number | null, state: Record<string, boolean>) => {
      if (id !== null) map.setFeatureState({ source: "cinemas-source", id }, state);
    };
    set(hoveredId, { hover: true, focus: true });
    set(selectedId, { focus: true });
    return () => {
      if (!map.getSource("cinemas-source")) return;
      set(hoveredId, { hover: false, focus: false });
      set(selectedId, { focus: false });
    };
  }, [hoveredId, selectedId]);

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full ${sheetHeight === undefined ? "" : "map-sheet-inset"}`}
      style={{ "--map-bottom-inset": `${sheetHeight ?? 0}px` } as React.CSSProperties}
    >
      <Map
        ref={mapRef}
        fadeDuration={0}
        initialViewState={{
          longitude: GERMANY_CENTER[1],
          latitude: GERMANY_CENTER[0],
          zoom: 6.5,
        }}
        minZoom={GERMANY_MIN_ZOOM}
        maxZoom={GERMANY_MAX_ZOOM}
        maxBounds={GERMANY_BOUNDS}
        style={{ width: "100%", height: "100%" }}
        mapStyle="https://tiles.openfreemap.org/styles/dark"
        // Appends to the required OpenStreetMap/MapLibre attribution text
        // already shown by the style, rather than adding a second overlay.
        attributionControl={{
          customAttribution: [
            '<a href="/impressum">Impressum</a>',
            '<a href="/datenschutz">Datenschutz</a>',
          ],
        }}
        // The hover overlay must stay interactive: the base pin is hidden
        // under it, and losing the hit would flip hover off (flicker).
        interactiveLayerIds={["cinema-pins", "cinema-pins-hover"]}
        onClick={handleMapClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onMoveStart={clearHover}
        onLoad={handleMapLoad}
        onMoveEnd={handleMoveEnd}
      >
        {/* Built-in Navigation Controls */}
        {sheetHeight === undefined && (
          <NavigationControl position="bottom-right" showCompass={false} />
        )}

        {/* Reference point label — declared before the cinema layers so it is
            placed after (= loses collisions to) the cinema labels. */}
        {referencePoint && (
          <Source id="reference-label-source" type="geojson" data={referenceGeojson}>
            <Layer
              id="reference-label"
              type="symbol"
              minzoom={LABEL_MIN_ZOOM}
              layout={{
                "text-field": ["get", "label"],
                "text-font": ["Noto Sans Bold"],
                "text-size": ["interpolate", ["linear"], ["zoom"], LABEL_MIN_ZOOM, 10, 14, 12],
                "text-variable-anchor": ["top", "bottom", "right", "left"],
                // em: dot radius + stroke + gap
                "text-radial-offset": 1.3,
                "text-justify": "auto",
                "text-allow-overlap": false,
                "text-ignore-placement": false,
                "text-padding": 2,
              }}
              paint={{
                "text-color": "#ffffff",
                "text-halo-color": "#000000",
                "text-halo-width": 1.5,
                "text-halo-blur": 2,
              }}
            />
          </Source>
        )}

        {/* Cinema GeoJSON Data Source */}
          <Source id="cinemas-source" type="geojson" data={geojson} promoteId="id">
          
            {/* 1. LABELS — collision enabled. Lowest in the stack: placement
                runs top-down, so the pin layer above claims its space first
                and labels dodge the pins as well as each other. */}
            <Layer
              id="cinema-labels"
              type="symbol"
              minzoom={LABEL_MIN_ZOOM}
              layout={{
                // Lower keys are placed first: IMAX/analog win collisions.
                "symbol-sort-key": ["*", -1, ["get", "sortPriority"]],
                "text-field": ["get", "name"],
                "text-font": ["Noto Sans Bold"],
                "text-size": ["interpolate", ["linear"], ["zoom"], LABEL_MIN_ZOOM, 10, 14, 12],
                "text-variable-anchor": ["right", "left", "top", "bottom"],
                // Offsets (in em) clear the icon's half-width plus a gap; the
                // jump at zoom 10 matches the small->large icon switch.
                "text-radial-offset": ["step", ["zoom"], 1.0, 10, 2.2],
                "text-justify": "auto",
                "text-allow-overlap": false,
                "text-ignore-placement": false,
                "text-padding": 2,
              }}
              paint={{
                "text-color": "#ffffff",
                "text-halo-color": "#000000",
                "text-halo-width": 1.5,
                "text-halo-blur": 2,
                // Hovered/selected cinemas get their own always-on label below.
                "text-opacity": ["case", ["boolean", ["feature-state", "focus"], false], 0, 1],
              }}
            />

            {/* 2. PINS — always visible; they still reserve space for labels. */}
            <Layer
              id="cinema-pins"
              type="symbol"
              layout={{
                "symbol-sort-key": ["get", "sortPriority"],
                "icon-allow-overlap": true,
                "icon-ignore-placement": false,
                "icon-image": PIN_ICON_IMAGE,
                "icon-size": pinSize(false),
              }}
              paint={{
                // The enlarged overlay takes over while hovered.
                "icon-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0, 1],
              }}
            />
          </Source>

          {/* 3. HOVER OVERLAY — a one-feature source, so hovering never
              touches the main source or re-runs label placement. */}
          <Source id="cinema-hover-source" type="geojson" data={hoverGeojson}>
            <Layer
              id="cinema-pins-hover"
              type="symbol"
              layout={{
                "icon-allow-overlap": true,
                "icon-ignore-placement": true,
                "icon-image": PIN_ICON_IMAGE,
                "icon-size": pinSize(true),
              }}
              filter={["==", ["get", "hovered"], true]}
            />
            {/* Focus label: hovered + selected cinema, never collision-hidden. */}
            <Layer
              id="cinema-focus-label"
              type="symbol"
              layout={{
                "text-field": ["get", "name"],
                "text-font": ["Noto Sans Bold"],
                "text-size": 12,
                "text-anchor": "right",
                "text-justify": "right",
                "text-radial-offset": ["step", ["zoom"], 1.0, 10, 2.5],
                "text-variable-anchor": ["right", "left", "top", "bottom"],
                "text-allow-overlap": true,
                "text-ignore-placement": true,
              }}
              paint={{
                "text-color": "#ffffff",
                "text-halo-color": "#000000",
                "text-halo-width": 1.5,
                "text-halo-blur": 2,
              }}
            />
          </Source>

        {/* Reference point dot — last, so it is drawn above the cinema pins.
            Circle layers never take part in label collision. To swap in a
            custom icon later, replace the "reference-dot" layer. */}
        {referencePoint && (
          <Source id="reference-dot-source" type="geojson" data={referenceGeojson}>
            <Layer
              id="reference-halo"
              type="circle"
              paint={{
                "circle-color": referenceColor,
                "circle-radius": REFERENCE_HALO_MIN_RADIUS,
                "circle-opacity": referencePoint.source === "ip" ? 0.6 : 0,
              }}
            />
            <Layer
              id="reference-dot"
              type="circle"
              paint={{
                "circle-color": referenceColor,
                "circle-radius": REFERENCE_DOT_RADIUS,
                "circle-stroke-color": REFERENCE_DOT_STROKE,
                "circle-stroke-width": 2,
              }}
            />
          </Source>
        )}
      </Map>

      {/* Sits below the list panel's z-20 so it can never cover it. */}
      {canSearchArea && !hideAreaButton && (
        <button
          type="button"
          onClick={() => onSearchThisArea(viewBounds)}
          // On mobile it floats just above the sheet (Google/Apple Maps
          // convention); on desktop it stays at the top of the map.
          style={sheetHeight === undefined ? undefined : { bottom: sheetHeight + 16 }}
          className={`animate-in fade-in absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-card/90 px-4 py-2 text-sm font-medium text-foreground shadow-lg backdrop-blur-xl hover:bg-card ${
            sheetHeight === undefined
              ? "slide-in-from-top-2 top-4 transition-colors duration-200"
              : "slide-in-from-bottom-2 transition-[bottom,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          }`}
        >
          <Search className="size-4" />
          Diesen Bereich durchsuchen
        </button>
      )}
    </div>
  );
}

/**  "use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import L from "leaflet";
import "@maplibre/maplibre-gl-leaflet";
import {
  MapContainer,
  Marker,
  ZoomControl,
  useMap,
} from "react-leaflet";
import {
  GERMANY_BOUNDS,
  GERMANY_CENTER,
  GERMANY_MAX_ZOOM,
  GERMANY_MIN_ZOOM,
} from "@/lib/germanyBounds";
import { getCinemaIcon } from "@/components/map/cinemaIcon";
import type { CinemaMapPin } from "@/types/cinema";
import { setWorkerCount } from 'maplibre-gl';

interface MapViewProps {
  cinemas: CinemaMapPin[];
  selectedCinema: CinemaMapPin | null;
  onSelectCinema: (id: string) => void;
}

// Custom wrapper to bridge MapLibre GL layer into React-Leaflet's context
function MapLibreVectorLayer() {
  const map = useMap();
  const layerRef = useRef<ReturnType<typeof L.maplibreGL> | null>(null);

  setWorkerCount(4); 

  useEffect(() => {
    // Adds the MapLibre layer using OpenFreeMap's dark theme vector tiles
    const vectorLayer = (L as any).maplibreGL({
      style: "https://tiles.openfreemap.org/styles/dark",
    });
    layerRef.current = vectorLayer;

    vectorLayer.addTo(map);

    setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      // Removing a maplibre-gl Map before its style has finished loading
      // leaks its WebGL context instead of releasing it. React (Strict
      // Mode in dev) mounts/cleans up/remounts this effect synchronously,
      // so without this guard two contexts briefly coexist and the
      // browser force-evicts one, killing tile rendering permanently.
      if (layerRef.current !== vectorLayer) return;

      const glMap = vectorLayer.getMaplibreMap?.();
      const removeLayer = () => {
        if (layerRef.current === vectorLayer) map.removeLayer(vectorLayer);
      };

      if (glMap && !glMap.loaded()) {
        glMap.once("load", removeLayer);
      } else {
        removeLayer();
      }
    };
  }, [map]);

  return null;
}

function FlyToSelected({ cinema }: { cinema: CinemaMapPin | null }) {
  const map = useMap();

  useEffect(() => {
    if (!cinema) return;
    map.flyTo([cinema.latitude, cinema.longitude], Math.max(map.getZoom(), 11), {
      duration: 0.6,
    });
  }, [cinema, map]);

  return null;
}

export default function MapView({
  cinemas,
  selectedCinema,
  onSelectCinema,
}: MapViewProps) {
  return (
    <MapContainer
      center={GERMANY_CENTER}
      zoom={GERMANY_MIN_ZOOM}
      minZoom={GERMANY_MIN_ZOOM}
      maxZoom={GERMANY_MAX_ZOOM}
      maxBounds={GERMANY_BOUNDS}
      maxBoundsViscosity={1}
      zoomControl={false}
      className="relative z-0 h-full w-full"
    >
      <MapLibreVectorLayer />
      
      <ZoomControl position="bottomright" />
      <FlyToSelected cinema={selectedCinema} />
      {cinemas.map((cinema) => (
        <Marker
          key={cinema.id}
          position={[cinema.latitude, cinema.longitude]}
          icon={getCinemaIcon(cinema.id === selectedCinema?.id)}
          eventHandlers={{
            click: () => onSelectCinema(cinema.id),
          }}
        />
      ))}
    </MapContainer>
  );
} */
