import type { FeatureCollection } from "geojson";
import type { WaterIndexEntry } from "@/lib/types";

const SAMPLE_LAKES: Array<{ name: string; lng: number; lat: number; areaHa: number }> =
  [
    { name: "Wood Lake", lng: -119.35, lat: 50.05, areaHa: 500 },
    { name: "Okanagan Lake", lng: -119.5, lat: 49.78, areaHa: 35100 },
    { name: "Shuswap Lake", lng: -119.3, lat: 50.85, areaHa: 31000 },
    { name: "Paul Lake", lng: -120.12, lat: 50.72, areaHa: 280 },
    { name: "Rolley Lake", lng: -122.35, lat: 49.22, areaHa: 120 },
    { name: "Langford Lake", lng: -123.52, lat: 48.45, areaHa: 95 },
    { name: "Williston Lake", lng: -123.5, lat: 55.8, areaHa: 176000 },
    { name: "Kootenay Lake", lng: -117.0, lat: 49.5, areaHa: 40000 },
    // Lower Mainland urban lakes (always merged; BC FWA source)
    { name: "Burnaby Lake", lng: -122.9458, lat: 49.2431, areaHa: 27.5 },
    // BC FWA "Green Timber Lake" is a different lake near Prince George; Surrey lake is curated below
    {
      name: "Green Timbers Lake",
      lng: -122.8194,
      lat: 49.1807,
      areaHa: 17,
    },
    { name: "Lafarge Lake", lng: -122.7889, lat: 49.2865, areaHa: 4.3 },
    { name: "Deer Lake", lng: -122.9726, lat: 49.2361, areaHa: 30.5 },
    { name: "Como Lake", lng: -122.8581, lat: 49.2601, areaHa: 4.6 },
    { name: "Rice Lake", lng: -123.0137, lat: 49.3566, areaHa: 2.6 },
    { name: "Sasamat Lake", lng: -122.857, lat: 49.316, areaHa: 45.6 },
    { name: "Lost Lagoon", lng: -123.141, lat: 49.294, areaHa: 16.4 },
  ];

/** Small placeholder ring (~250 m) — only for offline sample fallback, not map polygons */
function lakePolygon(lng: number, lat: number) {
  const dLng = 0.002;
  const dLat = 0.0015;
  return {
    type: "Polygon" as const,
    coordinates: [
      [
        [lng - dLng, lat - dLat],
        [lng + dLng, lat - dLat],
        [lng + dLng, lat + dLat],
        [lng - dLng, lat + dLat],
        [lng - dLng, lat - dLat],
      ],
    ],
  };
}

export function getSampleLakesGeojson(): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: SAMPLE_LAKES.map((l, i) => ({
      type: "Feature",
      properties: {
        name: l.name,
        areaHa: l.areaHa,
        waterbodyKey: i + 1,
        objectId: i + 1,
      },
      geometry: lakePolygon(l.lng, l.lat),
    })),
  };
}

export function getSampleWatersIndex(): WaterIndexEntry[] {
  return SAMPLE_LAKES.map((l, i) => ({
    id: `lake-${i + 1}`,
    name: l.name,
    lat: l.lat,
    lng: l.lng,
    areaHa: l.areaHa,
    type: "lake" as const,
  }));
}

/** Surrey Green Timbers Lake — not correctly named/located in BC Freshwater Atlas */
const GREEN_TIMBERS_ALIASES = new Set([
  "green timbers lake",
  "green timber lake",
]);

function isWrongInteriorGreenTimber(name: string, lat: number): boolean {
  return name.toLowerCase() === "green timber lake" && lat > 50.5;
}

/**
 * Replaces mislocated BC FWA "Green Timber Lake" (Interior) and applies Surrey coords.
 */
export function applyCuratedLakeCorrections<
  T extends { name: string; lat: number; lng: number; areaHa?: number },
>(entries: T[]): T[] {
  const curated = getSampleWatersIndex().find(
    (e) => e.name === "Green Timbers Lake",
  );
  if (!curated) return entries;

  const filtered = entries.filter(
    (e) => !isWrongInteriorGreenTimber(e.name, e.lat),
  );

  const matchIdx = filtered.findIndex((e) =>
    GREEN_TIMBERS_ALIASES.has(e.name.toLowerCase()),
  );

  const base = matchIdx >= 0 ? filtered[matchIdx]! : curated;
  const corrected = {
    ...base,
    name: curated.name,
    lat: curated.lat,
    lng: curated.lng,
    areaHa: curated.areaHa,
  } as T;

  if (matchIdx >= 0) {
    filtered[matchIdx] = corrected;
    return filtered;
  }

  return [...filtered, corrected];
}
