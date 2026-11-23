export interface GeocodeResult {
  latitude: number;
  longitude: number;
  label: string;
}

/**
 * Forward-geocodes a place name via our server-side `/api/geocode` proxy
 * (never called directly from the client — see that route for the
 * Nominatim usage-policy handling). Returns null on a 404 ("not found") or
 * any request failure.
 */
export async function geocodeCity(query: string): Promise<GeocodeResult | null> {
  const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
  if (!response.ok) return null;
  return (await response.json()) as GeocodeResult;
}
