"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Source,
  Layer,
  NavigationControl,
  MapRef,
} from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerCount } from "maplibre-gl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  GERMANY_BOUNDS,
  GERMANY_CENTER,
  GERMANY_MAX_ZOOM,
  GERMANY_MIN_ZOOM,
} from "@/lib/germanyBounds";
import {
  getVisibleViewport,
  type MapInsets,
  type VisibleViewport,
} from "@/lib/mapBounds";
import { cn } from "@/lib/utils";
import { useAppliedUiTheme } from "@/hooks/useMapTheme";
import { MAP_THEMES, type MapTheme } from "@/lib/mapThemes";
import type { CinemaMapPin, MapPlace } from "@/types/cinema";
import type { FeatureCollection, Point } from "geojson";
import type {
  ExpressionSpecification,
  TransformStyleFunction,
} from "maplibre-gl";

// Set worker count once globally at the module level
setWorkerCount(4);

/** Regional/city-level zoom used when flying to a place. */
const PLACE_ZOOM = 11;

/** Camera for a selected cinema in the flat styles. */
const CINEMA_ZOOM = 13;
/**
 * The same in the 3D style: tilted, and close enough for its buildings to show
 * (they start at zoom 14).
 */
const CINEMA_ZOOM_3D = 15;
const CINEMA_PITCH_3D = 60;

/** Sources declared below; their layers have to survive a style switch. */
const APP_SOURCES = new Set([
  "user-location-label-source",
  "cinemas-source",
  "cinema-hover-source",
  "user-location-dot-source",
]);

/**
 * `setStyle` replaces the whole style, including what we added on top of it.
 * This copies our sources and layers into the incoming style, keeping their
 * order, so pins and labels stay put while the base map changes.
 */
const keepAppLayers: TransformStyleFunction = (previous, next) => {
  if (!previous) return next;
  return {
    ...next,
    sources: {
      ...next.sources,
      ...Object.fromEntries(
        Object.entries(previous.sources).filter(([id]) => APP_SOURCES.has(id)),
      ),
    },
    layers: [
      ...next.layers,
      ...previous.layers.filter(
        (layer) => "source" in layer && APP_SOURCES.has(layer.source),
      ),
    ],
  };
};

/**
 * `moveend` already fires once per gesture, but inertia/momentum panning and
 * repeated wheel zooms fire it in bursts — this coalesces those into one
 * bounds read instead of recomputing the overlay on every intermediate stop.
 */
const BOUNDS_DEBOUNCE_MS = 250;

/** Labels only appear once zoomed in far enough to be legible. */
const LABEL_MIN_ZOOM = 9.5;

const LOCATION_DOT_RADIUS = 6;
const LOCATION_HALO_MIN_RADIUS = LOCATION_DOT_RADIUS;
const LOCATION_HALO_MAX_RADIUS = 18;
const LOCATION_PULSE_MS = 1500;
const LOCATION_COLORS = {
  // Theme token, resolved at runtime (see getThemeColor). The theme's
  // secondary accent (cyan) is stored in --destructive.
  ip: "var(--destructive)",
  precise: "#34d399",
};

/** Half the toggle button's width plus a gap, to keep it clear of the panel. */
const TOGGLE_CLEARANCE = 128;

/** Height of the mobile map attribution while it is still expanded. */
const ATTRIBUTION_CLEARANCE = 64;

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
 * Text drawn next to the location dot. The fixed wording makes it clear how
 * much to trust the position: an IP lookup is often off by kilometres, while
 * "Dein Standort" is a GPS-grade fix. The IP city name is left out on purpose;
 * it could read as more precise than the lookup is.
 */
function locationLabel(place: MapPlace): string {
  return place.source === "ip" ? "Ungefährer Standort" : "Dein Standort";
}

/** Freeform tags that mean a small-gauge film format (8mm has three names). */
const SMALL_GAUGE_TAGS = new Set(["16mm", "8mm", "super 8"]);

type PinFormat = "imax" | "70mm" | "35mm" | "film" | "standard";

/**
 * Which icon family a cinema gets. IMAX wins, then 70mm, 35mm and the
 * small-gauge tags (16mm/8mm/Super 8). The latter have no icon of their own
 * yet and reuse the generic film icon.
 */
function pinFormat(
  cinema: Pick<CinemaMapPin, "has_imax" | "has_70mm" | "has_35mm" | "tags">,
): PinFormat {
  if (cinema.has_imax) return "imax";
  if (cinema.has_70mm) return "70mm";
  if (cinema.has_35mm) return "35mm";
  if (
    (cinema.tags ?? []).some((tag) =>
      SMALL_GAUGE_TAGS.has(tag.trim().toLowerCase()),
    )
  ) {
    return "film";
  }
  return "standard";
}

const PIN_ICONS = [
  { name: "default_small", url: "/map/default_small.svg", width: 16, height: 16 },
  { name: "film_small", url: "/map/film_small.svg", width: 16, height: 16 },
  { name: "70mm_small", url: "/map/70mm_small.svg", width: 16, height: 16 },
  { name: "imax_small", url: "/map/imax_small.svg", width: 16, height: 16 },
  { name: "default_large", url: "/map/default_large.svg", width: 32, height: 24 },
  { name: "film_large", url: "/map/film_large.svg", width: 32, height: 32 },
  { name: "70mm_large", url: "/map/70mm_large.svg", width: 32, height: 32 },
  { name: "35mm_large", url: "/map/35mm_large.svg", width: 32, height: 32 },
  { name: "imax_large", url: "/map/imax_large.svg", width: 32, height: 22 },
];

/** Small icons below zoom 10, large ones from there on. */
const PIN_ICON_IMAGE: ExpressionSpecification = [
  "step",
  ["zoom"],
  [
    "case",
    ["==", ["get", "format"], "70mm"], "70mm_small",
    // 35mm and the small gauges share the small film icon.
    ["in", ["get", "format"], ["literal", ["35mm", "film"]]], "film_small",
    ["==", ["get", "format"], "imax"], "imax_small",
    "default_small",
  ],
  10,
  [
    "case",
    ["==", ["get", "format"], "70mm"], "70mm_large",
    ["==", ["get", "format"], "35mm"], "35mm_large",
    ["==", ["get", "format"], "film"], "film_large",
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
  mapTheme: MapTheme;
  cinemas: CinemaMapPin[];
  selectedCinema: CinemaMapPin | null;
  onSelectCinema: (id: string) => void;
  /** Place to fly to; a new object flies there again. */
  mapTarget: MapPlace | null;
  /** The visitor's position (IP or precise), drawn as a dot. */
  userLocation: MapPlace | null;
  /** What the side panel or bottom sheet hides of the map. */
  insets: MapInsets;
  /** Called once the visible area has settled after a move or layout change. */
  onViewportChange: (viewport: VisibleViewport) => void;
  listFollowsMap: boolean;
  onToggleListFollowsMap: () => void;
  /** Mark the point distances are measured from. */
  showCenterDot: boolean;
  /**
   * Mobile only: visible height (px) of the bottom sheet covering the map.
   * Undefined on desktop, where the panel sits beside the map.
   */
  sheetHeight?: number;
  /** The sheet leaves only a sliver of map: hide the button and the dot. */
  isMapCovered?: boolean;
}

export default function MapView({
  mapTheme,
  cinemas,
  selectedCinema,
  onSelectCinema,
  mapTarget,
  userLocation,
  insets,
  onViewportChange,
  listFollowsMap,
  onToggleListFollowsMap,
  showCenterDot,
  sheetHeight,
  isMapCovered = false,
}: MapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const { styleUrl, tilted } = MAP_THEMES[mapTheme];
  // The <Map> only gets the style it started with: later switches go through
  // `setStyle` below, which can carry our layers over.
  const [initialStyleUrl] = useState(styleUrl);
  const appliedStyleRef = useRef(initialStyleUrl);
  // Re-renders once the palette has changed, so the colors below are re-read.
  useAppliedUiTheme();
  const labelPaint = {
    "text-color": resolveColor("var(--map-label)"),
    "text-halo-color": resolveColor("var(--map-label-halo)"),
    "text-halo-width": 1.5,
    "text-halo-blur": 2,
  };
  // The pulse animation must not start before `load`: it dirties the style
  // every frame, which keeps the map from ever reporting itself as loaded.
  const [mapLoaded, setMapLoaded] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | number | null>(null);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
    };
  }, []);

  // Read inside the camera effects below without re-running them on snap changes.
  const sheetHeightRef = useRef(sheetHeight);
  const insetsRef = useRef(insets);
  useEffect(() => {
    sheetHeightRef.current = sheetHeight;
    insetsRef.current = insets;
  }, [sheetHeight, insets]);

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

  const reportViewport = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const container = map.getContainer();
    const viewport = getVisibleViewport(
      { width: container.clientWidth, height: container.clientHeight },
      insetsRef.current,
      (point) => map.unproject(point),
    );
    if (viewport) onViewportChange(viewport);
  }, [onViewportChange]);

  // The panel or sheet changing size moves the visible area without moving the
  // map, so no `moveend` fires for it.
  useEffect(() => {
    if (mapLoaded) reportViewport();
  }, [mapLoaded, insets, reportViewport]);

  const cancelViewportReport = useCallback(() => {
    if (boundsTimerRef.current) clearTimeout(boundsTimerRef.current);
  }, []);

  /**
   * Reports the visible area after every camera move, whether by the user, a
   * `flyTo` or a container resize; never while the map is still being dragged.
   * Bursts of `moveend` (inertia, repeated wheel zoom) are coalesced.
   */
  const handleMoveEnd = useCallback(() => {
    cancelViewportReport();
    boundsTimerRef.current = setTimeout(reportViewport, BOUNDS_DEBOUNCE_MS);
  }, [cancelViewportReport, reportViewport]);

  // 1. Convert cinema pins to GeoJSON
  // Picks one pin format per cinema, highest priority first:
  // imax > 70mm > 35mm > film (16mm / 8mm / Super 8 tags) > standard.
  const geojson = useMemo<FeatureCollection<Point>>(() => {
    return {
      type: "FeatureCollection",
      features: cinemas.map((cinema) => {
        const format = pinFormat(cinema);
        const sortPriority =
          format === "imax" ? 2 : format === "standard" ? 0 : 1;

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

  const locationGeojson = useMemo<FeatureCollection<Point>>(
    () => ({
      type: "FeatureCollection",
      features: userLocation
        ? [
            {
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [userLocation.longitude, userLocation.latitude],
              },
              properties: { label: locationLabel(userLocation) },
            },
          ]
        : [],
    }),
    [userLocation]
  );
  const isApproximate = userLocation?.source === "ip";
  const locationColor = resolveColor(
    isApproximate ? LOCATION_COLORS.ip : LOCATION_COLORS.precise,
  );

  // Pulse ring around the approximate location (GL equivalent of animate-ping).
  useEffect(() => {
    if (!isApproximate || !mapLoaded) return;
    let frame = 0;
    const tick = (now: number) => {
      const map = mapRef.current?.getMap();
      if (map?.getLayer("user-location-halo")) {
        const t = (now % LOCATION_PULSE_MS) / LOCATION_PULSE_MS;
        map.setPaintProperty(
          "user-location-halo",
          "circle-radius",
          LOCATION_HALO_MIN_RADIUS + t * (LOCATION_HALO_MAX_RADIUS - LOCATION_HALO_MIN_RADIUS)
        );
        map.setPaintProperty("user-location-halo", "circle-opacity", 0.6 * (1 - t));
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

    const addIcon = ({ name, url, width, height }: (typeof PIN_ICONS)[number]) => {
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
    };

    PIN_ICONS.forEach(addIcon);
    // Should a style switch ever rebuild from scratch, the images are gone:
    // load them again when a layer asks.
    map.on("styleimagemissing", ({ id }) => {
      const icon = PIN_ICONS.find((entry) => entry.name === id);
      if (icon) addIcon(icon);
    });
  };


  // Read by the camera effect without re-running it on a style switch.
  const tiltedRef = useRef(tilted);
  useEffect(() => {
    tiltedRef.current = tilted;
  }, [tilted]);

  // Switch the base map, and tilt or flatten the camera to match.
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map || !mapLoaded || appliedStyleRef.current === styleUrl) return;
    appliedStyleRef.current = styleUrl;
    map.setStyle(styleUrl, { transformStyle: keepAppLayers });

    if (!tilted) {
      if (map.getPitch() || map.getBearing()) map.easeTo({ pitch: 0, bearing: 0 });
    } else if (selectedCinema) {
      map.easeTo({
        center: [selectedCinema.longitude, selectedCinema.latitude],
        zoom: Math.max(map.getZoom(), CINEMA_ZOOM_3D),
        pitch: CINEMA_PITCH_3D,
        padding: {
          top: 0,
          right: 0,
          bottom: sheetHeightRef.current ?? 0,
          left: insetsRef.current.left,
        },
      });
    }
  }, [styleUrl, tilted, mapLoaded, selectedCinema]);

  // 3. Handle camera transition on selected cinema change. Waits for `load`: a
  // shared link can have its cinema selected before the map is there.
  useEffect(() => {
    if (!selectedCinema || !mapLoaded || !mapRef.current) return;

    mapRef.current.flyTo({
      center: [selectedCinema.longitude, selectedCinema.latitude],
      zoom: Math.max(
        mapRef.current.getZoom(),
        tiltedRef.current ? CINEMA_ZOOM_3D : CINEMA_ZOOM,
      ),
      pitch: tiltedRef.current ? CINEMA_PITCH_3D : 0,
      // Aim at the part of the map the panel or sheet leaves uncovered.
      padding: {
        top: 0,
        right: 0,
        bottom: sheetHeightRef.current ?? 0,
        left: insetsRef.current.left,
      },
      duration: 600,
      essential: true,
    });
  }, [selectedCinema, mapLoaded]);

  // 3b. Fly to a chosen place (IP lookup, city, search, precise location) at a
  // city/regional zoom level. Skipped while a cinema is selected so it doesn't
  // fight the camera transition above. The ref makes each target fly once, even
  // if it arrives before the map has loaded.
  const flownTargetRef = useRef<MapPlace | null>(null);
  useEffect(() => {
    if (!mapTarget || !mapLoaded || flownTargetRef.current === mapTarget) return;
    flownTargetRef.current = mapTarget;
    if (selectedCinema) return;

    mapRef.current?.flyTo({
      center: [mapTarget.longitude, mapTarget.latitude],
      zoom: PLACE_ZOOM,
      pitch: 0,
      // Same area as the reference point, so the target lands on the dot.
      padding: { top: 0, right: 0, ...insetsRef.current },
      duration: 800,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapTarget, mapLoaded]);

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
    // mapLoaded: a linked cinema can be selected before the source exists.
  }, [hoveredId, selectedId, mapLoaded]);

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
        mapStyle={initialStyleUrl}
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
        onMoveStart={() => {
          clearHover();
          cancelViewportReport();
        }}
        onLoad={handleMapLoad}
        onMoveEnd={handleMoveEnd}
      >
        {/* Built-in Navigation Controls */}
        {sheetHeight === undefined && (
          // Controls are created once, hence the key. The compass (reset to
          // north-up and flat) is only needed where the camera tilts.
          <NavigationControl
            key={tilted ? "3d" : "flat"}
            position="bottom-right"
            showCompass={tilted}
            visualizePitch
          />
        )}

        {/* Location label — declared before the cinema layers so it is
            placed after (= loses collisions to) the cinema labels. */}
        {userLocation && (
          <Source id="user-location-label-source" type="geojson" data={locationGeojson}>
            <Layer
              id="user-location-label"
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
                ...labelPaint,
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
                ...labelPaint,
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
                ...labelPaint,
              }}
            />
          </Source>

        {/* Location dot — last, so it is drawn above the cinema pins.
            Circle layers never take part in label collision. To swap in a
            custom icon later, replace the "user-location-dot" layer. */}
        {userLocation && (
          <Source id="user-location-dot-source" type="geojson" data={locationGeojson}>
            <Layer
              id="user-location-halo"
              type="circle"
              paint={{
                "circle-color": locationColor,
                "circle-radius": LOCATION_HALO_MIN_RADIUS,
                "circle-opacity": isApproximate ? 0.6 : 0,
              }}
            />
            <Layer
              id="user-location-dot"
              type="circle"
              paint={{
                "circle-color": locationColor,
                "circle-radius": LOCATION_DOT_RADIUS,
                "circle-stroke-color": resolveColor("var(--map-dot-stroke)"),
                "circle-stroke-width": 2,
              }}
            />
          </Source>
        )}
      </Map>

      {/* The reference point: the middle of the uncovered part of the map. A
          hollow ring, so it can't be mistaken for a (filled) cinema pin. */}
      {showCenterDot && mapLoaded && !isMapCovered && (
        <div
          aria-hidden
          data-testid="center-dot"
          className="pointer-events-none absolute z-10 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.55),inset_0_0_0_1px_rgb(0_0_0/0.55)]"
          style={{
            left: `calc(50% + ${insets.left / 2}px)`,
            top: `calc(50% - ${insets.bottom / 2}px)`,
          }}
        >
          <span className="size-2 rounded-full bg-primary ring-1 ring-black/55" />
        </div>
      )}

      {/* Sits below the list panel's z-20 so it can never cover it. */}
      {!isMapCovered && (
        <div
          // On mobile it floats above the sheet and the (required) map
          // attribution (Google/Apple Maps convention); on desktop it stays at the top centre of the map,
          // moving right of the panel, and below the style switch, when the
          // window is too narrow for that.
          style={
            sheetHeight === undefined
              ? { left: `max(50%, ${insets.left + TOGGLE_CLEARANCE}px)` }
              : { bottom: sheetHeight + ATTRIBUTION_CLEARANCE }
          }
          className={cn(
            "absolute z-10 -translate-x-1/2",
            sheetHeight === undefined
              ? "top-4 max-[960px]:top-18"
              : "left-1/2 transition-[bottom] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]",
          )}
        >
          <Button
            variant={listFollowsMap ? "default" : "outline"}
            aria-pressed={listFollowsMap}
            onClick={onToggleListFollowsMap}
            className={cn(
              "h-9 gap-2 rounded-full px-4 shadow-lg",
              !listFollowsMap &&
                "border-border bg-card/90 text-foreground backdrop-blur-xl hover:bg-card dark:border-border dark:bg-card/90 dark:hover:bg-card",
            )}
          >
            {listFollowsMap ? (
              <>
                In diesem Kartenbereich
                <X aria-hidden />
              </>
            ) : (
              "Auf Kartenbereich begrenzen"
            )}
          </Button>
        </div>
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
