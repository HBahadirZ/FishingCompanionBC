"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface MapRegionState {
  center: [number, number];
  zoom: number;
  regionLabel?: string;
}

interface MapRegionContextValue extends MapRegionState {
  setRegion: (state: Partial<MapRegionState>) => void;
}

const defaultState: MapRegionState = {
  center: [-125.0, 54.0],
  zoom: 5,
  regionLabel: "BC",
};

const MapRegionContext = createContext<MapRegionContextValue | null>(null);

export const MAP_REGION_STORAGE_KEY = "fishbc-map-region";

export function MapRegionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MapRegionState>(defaultState);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(MAP_REGION_STORAGE_KEY);
      if (raw) setState(JSON.parse(raw) as MapRegionState);
    } catch {
      /* ignore */
    }
  }, []);

  const setRegion = useCallback((partial: Partial<MapRegionState>) => {
    setState((prev) => {
      const next = { ...prev, ...partial };
      try {
        sessionStorage.setItem(MAP_REGION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ ...state, setRegion }),
    [state, setRegion],
  );

  return (
    <MapRegionContext.Provider value={value}>
      {children}
    </MapRegionContext.Provider>
  );
}

export function useMapRegion() {
  const ctx = useContext(MapRegionContext);
  if (!ctx) throw new Error("useMapRegion must be used within MapRegionProvider");
  return ctx;
}
