import { haversineKm, type Coordinates } from "@/lib/distance";

/**
 * A map viewport's bounding box, in the same west/south/east/north order
 * MapLibre's `LngLatBounds` exposes.
 *
 * No antimeridian wrapping is handled here: the map is hard-constrained to
 * `GERMANY_BOUNDS`, so west is always numerically smaller than east.
 */
export interface MapBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export function isWithinBounds(point: Coordinates, bounds: MapBounds): boolean {
  return (
    point.latitude >= bounds.south &&
    point.latitude <= bounds.north &&
    point.longitude >= bounds.west &&
    point.longitude <= bounds.east
  );
}

/**
 * Bounding-box filter run in memory. The full cinema corpus (~1,800 rows) is
 * already loaded client-side for the distance sort, so an area search is a
 * plain range check over data we have — no extra Supabase round trip.
 */
export function filterByBounds<T>(
  items: T[],
  bounds: MapBounds,
  getCoords: (item: T) => Coordinates,
): T[] {
  return items.filter((item) => isWithinBounds(getCoords(item), bounds));
}

export function boundsCenter(bounds: MapBounds): Coordinates {
  return {
    latitude: (bounds.south + bounds.north) / 2,
    longitude: (bounds.west + bounds.east) / 2,
  };
}

/** Half the viewport's north–south span, in km — its "radius" at this zoom. */
export function boundsRadiusKm(bounds: MapBounds): number {
  const center = boundsCenter(bounds);
  return haversineKm(center, { latitude: bounds.north, longitude: center.longitude });
}

/**
 * Whether the viewport has drifted far enough from `anchor` to be showing a
 * meaningfully different area — the trigger for offering "search this area".
 *
 * The threshold is a fraction of the viewport's own radius rather than a
 * fixed distance, because a fixed one is meaningless across zoom levels: 20km
 * is an imperceptible nudge at country zoom and several screens at street
 * zoom. Scaling to the viewport keeps "the user panned away" consistent at
 * every zoom, and keeps trivial nudges from surfacing the button.
 */
export function hasDriftedFrom(
  bounds: MapBounds,
  anchor: Coordinates,
  threshold: number,
): boolean {
  const radiusKm = boundsRadiusKm(bounds);
  if (radiusKm === 0) return false;
  return haversineKm(boundsCenter(bounds), anchor) / radiusKm > threshold;
}
