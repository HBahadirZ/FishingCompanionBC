import type { Feature, FeatureCollection } from "geojson";
import { applyCuratedLakeCorrections } from "@/lib/data/sample-waters";
import type { WaterIndexEntry } from "@/lib/types";

const DEFAULT_MIN_AREA_HA = 25;

export function lakeDisplayName(props: Record<string, unknown> | null): string {
  if (!props) return "Lake";
  const candidates = [
    props.name,
    props.GNIS_NAME_1,
    props.GNIS_NAME_2,
    props.LAKE_NAME,
  ];
  for (const c of candidates) {
    const s = String(c ?? "").trim();
    if (s && s !== "Unknown") return s;
  }
  return "Lake";
}

export function indexToPointGeojson(
  index: WaterIndexEntry[],
  minAreaHa = 0,
): FeatureCollection {
  const features: Feature[] = index
    .filter((w) => (w.areaHa ?? 0) >= minAreaHa || minAreaHa === 0)
    .map((w) => ({
      type: "Feature" as const,
      properties: {
        id: w.id,
        name: w.name,
        areaHa: w.areaHa,
        waterType: w.type,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [w.lng, w.lat],
      },
    }));

  return { type: "FeatureCollection", features };
}

export function lakesToPointGeojson(
  lakes: FeatureCollection,
  minAreaHa = DEFAULT_MIN_AREA_HA,
): FeatureCollection {
  const features: Feature[] = [];

  for (const f of lakes.features) {
    const areaHa = Number(f.properties?.areaHa ?? f.properties?.AREA_HA ?? 0);
    if (areaHa < minAreaHa) continue;

    const c = centroid(f.geometry);
    if (!c) continue;

    features.push({
      type: "Feature",
      properties: {
        id: f.properties?.objectId ?? f.properties?.OBJECTID,
        name: lakeDisplayName(f.properties as Record<string, unknown>),
        areaHa,
        waterType: "lake",
      },
      geometry: { type: "Point", coordinates: c },
    });
  }

  return { type: "FeatureCollection", features };
}

/** Drop curated / oversized placeholder boxes (not real lake outlines). */
export function stripPlaceholderLakePolygons(
  lakes: FeatureCollection,
): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lakes.features.filter((f) => {
      const objectId = String(f.properties?.objectId ?? "");
      if (objectId.startsWith("curated-")) return false;

      if (f.geometry.type !== "Polygon") return true;
      const ring = f.geometry.coordinates[0];
      if (!ring?.length) return true;

      let minLng = Infinity;
      let maxLng = -Infinity;
      let minLat = Infinity;
      let maxLat = -Infinity;
      for (const [lng, lat] of ring) {
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
      const spanLng = maxLng - minLng;
      const spanLat = maxLat - minLat;
      const areaHa = Number(f.properties?.areaHa ?? 0);

      // Small named lake with a huge axis-aligned box → synthetic placeholder
      if (areaHa < 500 && spanLng > 0.04 && spanLat > 0.025) return false;

      return true;
    }),
  };
}

export function filterPolygonsByBbox(
  lakes: FeatureCollection,
  bbox: [number, number, number, number],
  minAreaHa = 5,
): FeatureCollection {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const features = stripPlaceholderLakePolygons(lakes).features.filter((f) => {
    const areaHa = Number(f.properties?.areaHa ?? 0);
    if (areaHa < minAreaHa) return false;
    const c = centroid(f.geometry);
    if (!c) return false;
    const [lng, lat] = c;
    return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
  });

  return { type: "FeatureCollection", features };
}

function centroid(geometry: GeoJSON.Geometry | null | undefined): [number, number] | null {
  if (!geometry) return null;
  if (geometry.type === "Point") {
    return geometry.coordinates as [number, number];
  }
  if (geometry.type === "Polygon") {
    const ring = geometry.coordinates[0];
    if (!ring?.length) return null;
    let lng = 0;
    let lat = 0;
    for (const [x, y] of ring) {
      lng += x;
      lat += y;
    }
    return [lng / ring.length, lat / ring.length];
  }
  if (geometry.type === "MultiPolygon") {
    const poly = geometry.coordinates[0];
    if (!poly?.[0]?.length) return null;
    const ring = poly[0];
    let lng = 0;
    let lat = 0;
    for (const [x, y] of ring) {
      lng += x;
      lat += y;
    }
    return [lng / ring.length, lat / ring.length];
  }
  return null;
}

function indexEntryToPoint(w: WaterIndexEntry): Feature {
  return {
    type: "Feature",
    properties: {
      id: w.id,
      name: w.name,
      areaHa: w.areaHa,
      waterType: w.type,
    },
    geometry: {
      type: "Point",
      coordinates: [w.lng, w.lat],
    },
  };
}

export function mergeSamplePoints(
  points: FeatureCollection,
  sampleIndex: WaterIndexEntry[],
): FeatureCollection {
  const fromPoints: WaterIndexEntry[] = points.features.flatMap((f) => {
    if (f.geometry.type !== "Point") return [];
    const [lng, lat] = f.geometry.coordinates;
    return [
      {
        id: String(f.properties?.id ?? ""),
        name: String(f.properties?.name ?? ""),
        lat,
        lng,
        areaHa: Number(f.properties?.areaHa) || undefined,
        type: (f.properties?.waterType as "lake" | "river") ?? "lake",
      },
    ];
  });

  const merged = applyCuratedLakeCorrections([...fromPoints, ...sampleIndex]);
  const byName = new Map<string, Feature>();
  for (const entry of merged) {
    byName.set(entry.name.toLowerCase(), indexEntryToPoint(entry));
  }

  return {
    type: "FeatureCollection",
    features: [...byName.values()],
  };
}

export function bboxFromString(bbox: string | null): [number, number, number, number] | null {
  if (!bbox) return null;
  const parts = bbox.split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return null;
  return parts as [number, number, number, number];
}
