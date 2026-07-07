"use client";

import { useEffect, useState } from "react";
import { useMapRegion } from "@/lib/context/MapRegionContext";

const GEO_OPTIONS: PositionOptions = {
  timeout: 2500,
  maximumAge: 300_000,
};

export interface GuideLocation {
  lat: number;
  lng: number;
  source: "gps" | "map";
}

export function useGuideLocation() {
  const { center } = useMapRegion();
  const [location, setLocation] = useState<GuideLocation | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const applyMapCenter = () => {
      if (cancelled) return;
      setLocation({
        lat: center[1],
        lng: center[0],
        source: "map",
      });
      setLoading(false);
    };

    if (!navigator.geolocation) {
      applyMapCenter();
      return () => {
        cancelled = true;
      };
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: "gps",
        });
        setLoading(false);
      },
      () => {
        applyMapCenter();
      },
      GEO_OPTIONS,
    );

    return () => {
      cancelled = true;
    };
  }, [center]);

  return { location, loading };
}
