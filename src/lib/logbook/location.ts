import { distanceKm } from "@/lib/data/fish-guide-query";
import { reverseGeocodePlace } from "@/lib/location/geocode";
import { fetchWeather } from "@/lib/weather/open-meteo";
import type { WaterIndexEntry } from "@/lib/types";

const GEO_OPTIONS: PositionOptions = {
  timeout: 2500,
  maximumAge: 300_000,
};

export interface CatchContext {
  lat: number;
  lng: number;
  locationText: string;
  water: WaterIndexEntry | null;
  weatherJson?: string;
}

export async function resolveCatchLocation(lat: number, lng: number): Promise<string> {
  const place = await reverseGeocodePlace(lng, lat);
  return place ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, GEO_OPTIONS);
  });
}

async function fetchWeatherJson(lat: number, lng: number): Promise<string | undefined> {
  try {
    const w = await fetchWeather(lat, lng);
    const h = w.hourly[0];
    return JSON.stringify({
      temp: h.temperatureC,
      wind: h.windSpeedKmh,
      cloud: h.cloudCover,
    });
  } catch {
    return undefined;
  }
}

/**
 * Resolve the full catch context from device GPS: coordinates, a human-readable
 * location label, the nearest known water body, and current weather.
 * Rejects if geolocation is unavailable or denied.
 */
export async function resolveCatchContext(
  waters: WaterIndexEntry[],
): Promise<CatchContext> {
  const pos = await getPosition();
  const lat = pos.coords.latitude;
  const lng = pos.coords.longitude;

  const [locationText, weatherJson] = await Promise.all([
    resolveCatchLocation(lat, lng),
    fetchWeatherJson(lat, lng),
  ]);

  return {
    lat,
    lng,
    locationText,
    water: findNearestWater(waters, lat, lng),
    weatherJson,
  };
}

export function findNearestWater(
  waters: WaterIndexEntry[],
  lat: number,
  lng: number,
  maxKm = 10,
): WaterIndexEntry | null {
  let best: WaterIndexEntry | null = null;
  let bestKm = Infinity;
  for (const w of waters) {
    const km = distanceKm(lat, lng, w.lat, w.lng);
    if (km <= maxKm && km < bestKm) {
      bestKm = km;
      best = w;
    }
  }
  return best;
}
