"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchIpLocation } from "@/lib/geolocation";
import type { ReferencePoint } from "@/types/cinema";

interface UseReferencePointResult {
  referencePoint: ReferencePoint | null;
  /** True once the IP lookup has settled (succeeded or failed). */
  isResolved: boolean;
  /** True while an override (city pill / search / geocode) is active. */
  isOverridden: boolean;
  setReferencePointOverride: (point: ReferencePoint) => void;
  /** Clears the override only — reverts to the IP-resolved location, if any. */
  clearReferencePointOverride: () => void;
}

/**
 * Resolves an approximate reference point via IP geolocation on mount, kept
 * separate from any override (a city pill, a local dataset match, or a
 * Nominatim geocoding result) so clearing the override reverts to the
 * IP-resolved location instead of losing it. Falls back to `null` if the IP
 * lookup fails, so callers can degrade to the Germany-wide/alphabetical view.
 */
export function useReferencePoint(): UseReferencePointResult {
  const [ipReferencePoint, setIpReferencePoint] = useState<ReferencePoint | null>(
    null,
  );
  const [overrideReferencePoint, setOverrideReferencePoint] =
    useState<ReferencePoint | null>(null);
  const [isResolved, setIsResolved] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchIpLocation().then((location) => {
      if (cancelled) return;

      if (location) {
        setIpReferencePoint({
          latitude: location.latitude,
          longitude: location.longitude,
          label: location.city ?? "Ungefährer Standort",
          source: "ip",
        });
      }
      setIsResolved(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const setReferencePointOverride = useCallback((point: ReferencePoint) => {
    setOverrideReferencePoint(point);
  }, []);

  const clearReferencePointOverride = useCallback(() => {
    setOverrideReferencePoint(null);
  }, []);

  return {
    referencePoint: overrideReferencePoint ?? ipReferencePoint,
    isResolved,
    isOverridden: overrideReferencePoint !== null,
    setReferencePointOverride,
    clearReferencePointOverride,
  };
}
