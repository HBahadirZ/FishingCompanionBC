import { BC_REGIONS, type BCRegion } from "@/lib/constants/regions";

/** Representative [lng, lat] for weather/tide lookups when a region is chosen manually. */
export const BC_REGION_CENTERS: Record<
  BCRegion,
  { lng: number; lat: number }
> = {
  Cariboo: { lng: -122.14, lat: 52.13 },
  Kootenay: { lng: -117.29, lat: 49.49 },
  "Lower Mainland": { lng: -122.85, lat: 49.25 },
  Omineca: { lng: -122.75, lat: 53.92 },
  Skeena: { lng: -128.59, lat: 54.52 },
  "Thompson-Nicola": { lng: -120.33, lat: 50.67 },
  "Vancouver Island": { lng: -124.5, lat: 49.65 },
  Okanagan: { lng: -119.5, lat: 49.88 },
};

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function nearestBcRegion(lat: number, lng: number): BCRegion {
  let best: BCRegion = BC_REGIONS[0];
  let bestDist = Infinity;
  for (const region of BC_REGIONS) {
    const center = BC_REGION_CENTERS[region];
    const dist = haversineKm(lat, lng, center.lat, center.lng);
    if (dist < bestDist) {
      bestDist = dist;
      best = region;
    }
  }
  return best;
}
