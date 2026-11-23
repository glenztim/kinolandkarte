export interface IpLocation {
  latitude: number;
  longitude: number;
  city: string | null;
}

interface IpApiResponse {
  latitude?: number;
  longitude?: number;
  city?: string;
  error?: boolean;
  reason?: string;
}

/**
 * One-shot IP-based location lookup. Returns null on any failure (network
 * error, rate limit, missing coordinates) so callers can fall back to the
 * Germany-wide default without surfacing an error to the user.
 */
export async function fetchIpLocation(): Promise<IpLocation | null> {
  try {
    const response = await fetch("https://ipapi.co/json/");
    if (!response.ok) return null;

    const data = (await response.json()) as IpApiResponse;
    if (
      data.error ||
      typeof data.latitude !== "number" ||
      typeof data.longitude !== "number"
    ) {
      return null;
    }

    return {
      latitude: data.latitude,
      longitude: data.longitude,
      city: data.city ?? null,
    };
  } catch {
    return null;
  }
}
