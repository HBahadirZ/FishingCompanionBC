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
export type MeasurementUnits = "imperial" | "metric";

export interface UserPreferences {
  showLastStockedOnMap: boolean;
  waterDisplayMode: WaterDisplayMode;
  aiIdentifyEnabled: boolean;
  measurementUnits: MeasurementUnits;
}

interface UserPreferencesContextValue extends UserPreferences {
  setShowLastStockedOnMap: (show: boolean) => void;
  setWaterDisplayMode: (mode: WaterDisplayMode) => void;
  setAiIdentifyEnabled: (enabled: boolean) => void;
  setMeasurementUnits: (units: MeasurementUnits) => void;
}

const defaultPreferences: UserPreferences = {
  showLastStockedOnMap: true,
  waterDisplayMode: "highlight",
  aiIdentifyEnabled: true,
  measurementUnits: "imperial",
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
        const parsed = JSON.parse(raw) as Partial<UserPreferences> & {
          stockingRegion?: string;
        };
        setPrefs({
          showLastStockedOnMap:
            parsed.showLastStockedOnMap ?? defaultPreferences.showLastStockedOnMap,
          waterDisplayMode:
            parsed.waterDisplayMode ?? defaultPreferences.waterDisplayMode,
          aiIdentifyEnabled:
            parsed.aiIdentifyEnabled ?? defaultPreferences.aiIdentifyEnabled,
          measurementUnits:
            parsed.measurementUnits ?? defaultPreferences.measurementUnits,
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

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

  const setAiIdentifyEnabled = useCallback(
    (aiIdentifyEnabled: boolean) => {
      setPrefs((prev) => {
        const next = { ...prev, aiIdentifyEnabled };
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

  const setMeasurementUnits = useCallback(
    (measurementUnits: MeasurementUnits) => {
      setPrefs((prev) => {
        const next = { ...prev, measurementUnits };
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
      setShowLastStockedOnMap,
      setWaterDisplayMode,
      setAiIdentifyEnabled,
      setMeasurementUnits,
    }),
    [prefs, setShowLastStockedOnMap, setWaterDisplayMode, setAiIdentifyEnabled, setMeasurementUnits],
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
