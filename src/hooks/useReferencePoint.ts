"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchIpLocation } from "@/lib/geolocation";
import { isSameViewport, type VisibleViewport } from "@/lib/mapBounds";
import type { Coordinates } from "@/lib/distance";
import type { MapPlace } from "@/types/cinema";

interface UseReferencePointResult {
  /** Where distances are measured from: the centre of the visible map area. */
  referencePoint: Coordinates | null;
  viewport: VisibleViewport | null;
  /** For the map: call whenever the visible area has settled. */
  reportViewport: (viewport: VisibleViewport) => void;
  /** Where the map should fly next; a new object means "fly again". */
  mapTarget: MapPlace | null;
  /** The visitor's own position, marked on the map. */
  userLocation: MapPlace | null;
  goTo: (place: MapPlace) => void;
  /** Drops the chosen place and returns to the IP-resolved location, if any. */
  clearDestination: () => void;
}

/**
 * The reference point is wherever the visible part of the map is centred; it is
 * never set directly. Choosing a place (IP lookup on mount, city pill, search,
 * precise location) only moves the map, and the reference point follows.
 */
export function useReferencePoint(): UseReferencePointResult {
  const [viewport, setViewport] = useState<VisibleViewport | null>(null);
  const [ipPlace, setIpPlace] = useState<MapPlace | null>(null);
  const [destination, setDestination] = useState<MapPlace | null>(null);
  const [preciseLocation, setPreciseLocation] = useState<MapPlace | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchIpLocation().then((location) => {
      if (cancelled || !location) return;

      setIpPlace({
        latitude: location.latitude,
        longitude: location.longitude,
        label: location.city ?? "Ungefährer Standort",
        source: "ip",
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const reportViewport = useCallback((next: VisibleViewport) => {
    setViewport((current) => (current && isSameViewport(current, next) ? current : next));
  }, []);

  const goTo = useCallback((place: MapPlace) => {
    setDestination(place);
    if (place.source === "precise") setPreciseLocation(place);
  }, []);

  const clearDestination = useCallback(() => setDestination(null), []);

  return {
    referencePoint: viewport?.center ?? null,
    viewport,
    reportViewport,
    mapTarget: destination ?? ipPlace,
    userLocation: preciseLocation ?? ipPlace,
    goTo,
    clearDestination,
  };
}
