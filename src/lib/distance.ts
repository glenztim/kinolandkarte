const EARTH_RADIUS_KM = 6371;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Great-circle distance between two points, in kilometers. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export interface DistanceRanked<T> {
  item: T;
  distanceKm: number;
}

/**
 * Sorts items by distance from `from` (ascending), cheap at ~1800 rows.
 * Returns the distance alongside each item so callers that display it (the
 * list) don't need to recompute what the sort already calculated.
 */
export function sortByDistance<T>(
  items: T[],
  from: Coordinates,
  getCoords: (item: T) => Coordinates,
): DistanceRanked<T>[] {
  return items
    .map((item) => ({ item, distanceKm: haversineKm(from, getCoords(item)) }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
