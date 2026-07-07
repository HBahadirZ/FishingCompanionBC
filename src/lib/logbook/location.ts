import { distanceKm } from "@/lib/data/fish-guide-query";
import { reverseGeocodePlace } from "@/lib/location/geocode";
import type { WaterIndexEntry } from "@/lib/types";

export async function resolveCatchLocation(lat: number, lng: number): Promise<string> {
  const place = await reverseGeocodePlace(lng, lat);
  return place ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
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
