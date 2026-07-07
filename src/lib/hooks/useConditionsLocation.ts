"use client";

import { useCallback, useEffect, useState } from "react";
import { useMapRegion } from "@/lib/context/MapRegionContext";
import { nearestBcRegion } from "@/lib/constants/region-centers";
import { reverseGeocodePlace } from "@/lib/location/geocode";

export const CONDITIONS_LOCATION_STORAGE_KEY = "fishbc-conditions-location";

const GEO_OPTIONS: PositionOptions = {
  timeout: 2500,
  maximumAge: 300_000,
};

export type ConditionsLocationSource = "gps" | "search" | "map" | "fallback";

export interface ConditionsLocation {
  lat: number;
  lng: number;
  label: string;
  source: ConditionsLocationSource;
}

function persist(state: ConditionsLocation) {
  try {
    sessionStorage.setItem(CONDITIONS_LOCATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

function loadStored(): ConditionsLocation | null {
  try {
    const raw = sessionStorage.getItem(CONDITIONS_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      lat: number;
      lng: number;
      label: string;
      source?: ConditionsLocationSource | "manual";
    };
    if (parsed.source === "manual") {
      return { ...parsed, source: "search" };
    }
    if (
      parsed.source === "gps" ||
      parsed.source === "search" ||
      parsed.source === "map" ||
      parsed.source === "fallback"
    ) {
      return { lat: parsed.lat, lng: parsed.lng, label: parsed.label, source: parsed.source };
    }
    return null;
  } catch {
    /* ignore */
  }
  return null;
}

async function resolveLocationLabel(lat: number, lng: number): Promise<string> {
  const place = await reverseGeocodePlace(lng, lat);
  if (place) return place;
  return nearestBcRegion(lat, lng);
}

export function useConditionsLocation() {
  const { center } = useMapRegion();
  const [location, setLocation] = useState<ConditionsLocation | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const applyLocation = useCallback((next: ConditionsLocation) => {
    setLocation(next);
    persist(next);
  }, []);

  const setPick = useCallback(
    (
      pick: Pick<ConditionsLocation, "lat" | "lng" | "label"> & {
        source: "search" | "map";
      },
    ) => {
      setGpsError(null);
      applyLocation(pick);
    },
    [applyLocation],
  );

  const tryGps = useCallback(
    (): Promise<boolean> =>
      new Promise((resolve) => {
        if (!navigator.geolocation) {
          setGpsError("Location unavailable in this browser.");
          resolve(false);
          return;
        }

        setLocating(true);
        setGpsError(null);

        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lng = pos.coords.longitude;
            const label = await resolveLocationLabel(lat, lng);
            applyLocation({ lat, lng, label, source: "gps" });
            setLocating(false);
            resolve(true);
          },
          (err) => {
            const message =
              err.code === err.PERMISSION_DENIED
                ? "Location permission denied. Search or pick a spot on the map."
                : "Could not determine your location. Search or pick a spot on the map.";
            setGpsError(message);
            setLocating(false);
            resolve(false);
          },
          GEO_OPTIONS,
        );
      }),
    [applyLocation],
  );

  const refreshGps = useCallback(async () => {
    await tryGps();
  }, [tryGps]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const stored = loadStored();

      if (stored && (stored.source === "search" || stored.source === "map")) {
        if (!cancelled) {
          setLocation(stored);
          setLoading(false);
        }
        return;
      }

      const gpsOk = await tryGps();
      if (cancelled) return;

      if (!gpsOk) {
        if (stored) {
          setLocation(stored);
        } else {
          const lat = center[1];
          const lng = center[0];
          const label = await resolveLocationLabel(lat, lng);
          applyLocation({ lat, lng, label, source: "fallback" });
        }
      }

      if (!cancelled) setLoading(false);
    }

    init();
    return () => {
      cancelled = true;
    };
    // Mount-only: don't reset when the map pans.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    location,
    loading,
    locating,
    gpsError,
    setPick,
    refreshGps,
  };
}
