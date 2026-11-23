export interface PreciseLocation {
  latitude: number;
  longitude: number;
}

export type PreciseLocationFailure =
  | "unsupported"
  | "denied"
  | "unavailable"
  | "timeout";

export type PreciseLocationResult =
  | { ok: true; location: PreciseLocation }
  | { ok: false; reason: PreciseLocationFailure };

const TIMEOUT_MS = 10_000;

/**
 * One-shot precise location fix via `navigator.geolocation`.
 *
 * Deliberately `getCurrentPosition`, never `watchPosition`: this is an
 * explicit "where am I right now" upgrade of the reference point, not
 * continuous tracking, so there is no subscription to leak or revoke.
 *
 * Never throws — every failure comes back as a typed `reason` the caller can
 * turn into an inline message, so a denied permission can't block the app.
 */
export function fetchPreciseLocation(): Promise<PreciseLocationResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ ok: false, reason: "unsupported" });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          ok: true,
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        }),
      (error) => {
        const reason =
          error.code === error.PERMISSION_DENIED
            ? "denied"
            : error.code === error.TIMEOUT
              ? "timeout"
              : "unavailable";
        resolve({ ok: false, reason });
      },
      { enableHighAccuracy: true, timeout: TIMEOUT_MS, maximumAge: 0 },
    );
  });
}

export const PRECISE_LOCATION_ERRORS: Record<PreciseLocationFailure, string> = {
  unsupported: "Standortbestimmung wird von diesem Browser nicht unterstützt.",
  denied: "Standortzugriff wurde abgelehnt.",
  unavailable: "Standort konnte nicht ermittelt werden.",
  timeout: "Standortbestimmung hat zu lange gedauert.",
};
