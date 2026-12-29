import type { Coordinates } from "./distance.ts";

/**
 * A map area's bounding box, in the same west/south/east/north order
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

/** Pixels of the map canvas hidden behind the side panel or the bottom sheet. */
export interface MapInsets {
  left: number;
  bottom: number;
}

/** The part of the map the user can actually see. */
export interface VisibleViewport {
  bounds: MapBounds;
  /** The geographic point under the middle of the uncovered rectangle. */
  center: Coordinates;
}

/**
 * Measures the uncovered rectangle of the map canvas by unprojecting its
 * screen corners, so panel and sheet don't count as "in view".
 *
 * With rotation or pitch (3D) the four points don't form an upright rectangle;
 * the bounds are then their bounding box, which also takes in a little of what
 * lies just off screen. `center` is always the point under the screen centre.
 *
 * Returns null when nothing is left uncovered (or the canvas has no size yet).
 */
export function getVisibleViewport(
  size: { width: number; height: number },
  insets: MapInsets,
  unproject: (point: [number, number]) => { lng: number; lat: number },
): VisibleViewport | null {
  const left = insets.left;
  const right = size.width;
  const top = 0;
  const bottom = size.height - insets.bottom;
  if (right <= left || bottom <= top) return null;

  const corners = [
    unproject([left, top]),
    unproject([right, top]),
    unproject([right, bottom]),
    unproject([left, bottom]),
  ];
  const lngs = corners.map((corner) => corner.lng);
  const lats = corners.map((corner) => corner.lat);
  const middle = unproject([(left + right) / 2, (top + bottom) / 2]);

  return {
    bounds: {
      west: Math.min(...lngs),
      south: Math.min(...lats),
      east: Math.max(...lngs),
      north: Math.max(...lats),
    },
    center: { latitude: middle.lat, longitude: middle.lng },
  };
}

/** Value equality, so an unchanged view doesn't re-filter and re-sort the list. */
export function isSameViewport(a: VisibleViewport, b: VisibleViewport): boolean {
  return (
    a.bounds.west === b.bounds.west &&
    a.bounds.south === b.bounds.south &&
    a.bounds.east === b.bounds.east &&
    a.bounds.north === b.bounds.north &&
    a.center.latitude === b.center.latitude &&
    a.center.longitude === b.center.longitude
  );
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
 * already loaded client-side for the map pins, so restricting the list to the
 * map is a plain range check over data we have — no extra Supabase round trip.
 */
export function filterByBounds<T>(
  items: T[],
  bounds: MapBounds,
  getCoords: (item: T) => Coordinates,
): T[] {
  return items.filter((item) => isWithinBounds(getCoords(item), bounds));
}
