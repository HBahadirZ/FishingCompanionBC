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

export type WaterDisplayMode = "circle" | "highlight";

export interface UserPreferences {
  stockingRegion: string;
  showLastStockedOnMap: boolean;
  waterDisplayMode: WaterDisplayMode;
}

interface UserPreferencesContextValue extends UserPreferences {
  setStockingRegion: (region: string) => void;
  setShowLastStockedOnMap: (show: boolean) => void;
  setWaterDisplayMode: (mode: WaterDisplayMode) => void;
}

const defaultPreferences: UserPreferences = {
  stockingRegion: "All",
  showLastStockedOnMap: true,
  waterDisplayMode: "circle",
};

const UserPreferencesContext =
  createContext<UserPreferencesContextValue | null>(null);

const STORAGE_KEY = "fishbc-user-preferences";

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<UserPreferences>(defaultPreferences);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserPreferences>;
        setPrefs({ ...defaultPreferences, ...parsed });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setStockingRegion = useCallback(
    (stockingRegion: string) => {
      setPrefs((prev) => {
        const next = { ...prev, stockingRegion };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const setShowLastStockedOnMap = useCallback(
    (showLastStockedOnMap: boolean) => {
      setPrefs((prev) => {
        const next = { ...prev, showLastStockedOnMap };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const setWaterDisplayMode = useCallback(
    (waterDisplayMode: WaterDisplayMode) => {
      setPrefs((prev) => {
        const next = { ...prev, waterDisplayMode };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [],
  );

  const value = useMemo(
    () => ({
      ...prefs,
      setStockingRegion,
      setShowLastStockedOnMap,
      setWaterDisplayMode,
    }),
    [prefs, setStockingRegion, setShowLastStockedOnMap, setWaterDisplayMode],
  );

  return (
    <UserPreferencesContext.Provider value={value}>
      {children}
    </UserPreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const ctx = useContext(UserPreferencesContext);
  if (!ctx) {
    throw new Error(
      "useUserPreferences must be used within UserPreferencesProvider",
    );
  }
  return ctx;
}
