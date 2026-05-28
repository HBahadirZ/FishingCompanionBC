/**
 * Fetches BC fishable waters, regulation zones, and tide stations.
 * Run: npm run build:data
 */
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { lakeDisplayName } from "../src/lib/data/waters-geo";
import {
  applyCuratedLakeCorrections,
  getSampleLakesGeojson,
  getSampleWatersIndex,
} from "../src/lib/data/sample-waters";
import { getSampleStockingEvents } from "../src/lib/scrapers/gofishbc";

const LAKES_URL =
  "https://delivery.maps.gov.bc.ca/arcgis/rest/services/whse/bcgw_pub_whse_basemapping/MapServer/20/query";
// Freshwater Atlas Rivers (linear)
const RIVERS_URL =
  "https://delivery.maps.gov.bc.ca/arcgis/rest/services/whse/bcgw_pub_whse_basemapping/MapServer/17/query";

/** Regional envelopes [minLng, minLat, maxLng, maxLat] — urban & popular fishing areas */
const REGIONAL_BBOXES: Array<{ label: string; bbox: [number, number, number, number] }> =
  [
    { label: "Lower Mainland", bbox: [-123.35, 49.0, -122.0, 49.55] },
    { label: "Fraser Valley", bbox: [-122.75, 48.85, -121.35, 49.55] },
    { label: "Okanagan", bbox: [-120.5, 49.0, -118.75, 50.5] },
    { label: "Victoria", bbox: [-123.75, 48.35, -123.2, 48.55] },
    { label: "Vancouver Island", bbox: [-125.0, 48.8, -123.2, 50.2] },
    { label: "Thompson-Nicola", bbox: [-121.5, 50.3, -119.2, 51.5] },
  ];

const OUT = path.join(process.cwd(), "public", "data");
const PAGE_SIZE = 50;

interface ArcGISResponse {
  features: Array<{
    properties: Record<string, unknown>;
    geometry: GeoJSON.Geometry;
  }>;
  exceededTransferLimit?: boolean;
}

async function fetchLayer(
  baseUrl: string,
  offset: number,
): Promise<ArcGISResponse> {
  const params = new URLSearchParams({
    where: "1=1",
    orderByFields: "AREA_HA DESC",
    outFields:
      "GNIS_NAME_1,GNIS_NAME_2,AREA_HA,WATERBODY_KEY,OBJECTID,FWA_WATERSHED_CODE",
    returnGeometry: "true",
    f: "geojson",
    resultOffset: String(offset),
    resultRecordCount: String(PAGE_SIZE),
    outSR: "4326",
  });
  const res = await fetch(`${baseUrl}?${params}`);
  if (!res.ok) throw new Error(`ArcGIS ${res.status}`);
  return res.json() as Promise<ArcGISResponse>;
}

const MIN_LAKE_AREA_HA = 25;
const REGIONAL_MIN_LAKE_HA = 3;
const TARGET_LAKE_COUNT = process.env.FULL_BC_FETCH === "1" ? 50_000 : 1200;
const REGIONAL_LAKE_CAP = 400;
const REGIONAL_RIVER_CAP = 300;

function featureObjectId(f: ArcGISResponse["features"][0]): number | string {
  const id = f.properties?.OBJECTID ?? f.properties?.objectId;
  if (id === undefined || id === null || id === "") return "";
  return typeof id === "number" || typeof id === "string" ? id : String(id);
}

function mergeByObjectId(
  target: Map<string | number, ArcGISResponse["features"][0]>,
  incoming: ArcGISResponse["features"],
) {
  for (const f of incoming) {
    const id = featureObjectId(f);
    if (id === "") continue;
    target.set(id, f);
  }
}

async function fetchAllFeatures(baseUrl: string, minAreaHa = MIN_LAKE_AREA_HA) {
  const features: ArcGISResponse["features"] = [];
  let offset = 0;
  let exceeded = true;
  const maxPages = process.env.FULL_BC_FETCH === "1" ? 500 : 24;

  while (exceeded && offset / PAGE_SIZE < maxPages) {
    console.log(`Fetching offset ${offset}...`);
    const page = await fetchLayer(baseUrl, offset);
    const pageFeatures = page.features ?? [];
    for (const f of pageFeatures) {
      const area = Number(f.properties?.AREA_HA ?? 0);
      if (area >= minAreaHa) features.push(f);
    }
    exceeded = !!page.exceededTransferLimit;
    offset += PAGE_SIZE;
    if (!pageFeatures.length) break;
    if (features.length >= TARGET_LAKE_COUNT) break;
  }

  return features;
}

async function fetchInBbox(
  baseUrl: string,
  bbox: [number, number, number, number],
  options: {
    minAreaHa: number;
    maxFeatures: number;
    where?: string;
    label: string;
  },
): Promise<ArcGISResponse["features"]> {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const features: ArcGISResponse["features"] = [];
  let offset = 0;

  while (features.length < options.maxFeatures) {
    const where =
      options.where ??
      `AREA_HA >= ${options.minAreaHa}`;
    const params = new URLSearchParams({
      where,
      geometry: `${minLng},${minLat},${maxLng},${maxLat}`,
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields:
        "GNIS_NAME_1,GNIS_NAME_2,AREA_HA,WATERBODY_KEY,OBJECTID,FWA_WATERSHED_CODE",
      returnGeometry: "true",
      f: "geojson",
      resultOffset: String(offset),
      resultRecordCount: String(PAGE_SIZE),
      outSR: "4326",
    });
    const res = await fetch(`${baseUrl}?${params}`);
    if (!res.ok) throw new Error(`ArcGIS ${res.status} (${options.label})`);
    const page = (await res.json()) as ArcGISResponse;
    const pageFeatures = page.features ?? [];
    for (const f of pageFeatures) {
      const area = Number(f.properties?.AREA_HA ?? 0);
      if (area >= options.minAreaHa) features.push(f);
    }
    offset += PAGE_SIZE;
    if (!pageFeatures.length || !page.exceededTransferLimit) break;
  }

  console.log(`  ${options.label}: ${features.length} features`);
  return features.slice(0, options.maxFeatures);
}

function centroid(geometry: GeoJSON.Geometry): [number, number] | null {
  if (geometry.type === "Point") return geometry.coordinates as [number, number];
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
  return null;
}

async function main() {
  await mkdir(path.join(OUT, "waters"), { recursive: true });
  await mkdir(path.join(OUT, "regulations"), { recursive: true });
  await mkdir(path.join(OUT, "tides"), { recursive: true });

  let lakeFeatures: ArcGISResponse["features"] = [];
  let riverFeatures: ArcGISResponse["features"] = [];

  try {
    const lakeMap = new Map<string | number, ArcGISResponse["features"][0]>();
    console.log("Fetching province-wide lakes (largest first)...");
    mergeByObjectId(lakeMap, await fetchAllFeatures(LAKES_URL));
    console.log("Fetching regional lakes (includes urban & smaller waters)...");
    for (const { label, bbox } of REGIONAL_BBOXES) {
      try {
        const regional = await fetchInBbox(LAKES_URL, bbox, {
          minAreaHa: REGIONAL_MIN_LAKE_HA,
          maxFeatures: REGIONAL_LAKE_CAP,
          label: `${label} lakes`,
        });
        mergeByObjectId(lakeMap, regional);
      } catch (err) {
        console.warn(`  ${label} lakes skipped:`, err);
      }
    }
    lakeFeatures = [...lakeMap.values()];
    console.log(`Lakes: ${lakeFeatures.length} features (deduped)`);
  } catch (e) {
    console.warn("Lake fetch failed, using sample:", e);
    lakeFeatures = getSampleLakesGeojson().features.map((f, i) => ({
      properties: {
        GNIS_NAME_1: f.properties?.name,
        AREA_HA: f.properties?.areaHa,
        WATERBODY_KEY: f.properties?.waterbodyKey,
        OBJECTID: f.properties?.objectId ?? i + 1,
      },
      geometry: f.geometry,
    }));
  }

  try {
    const riverMap = new Map<string | number, ArcGISResponse["features"][0]>();
    console.log("Fetching regional rivers...");
    for (const { label, bbox } of REGIONAL_BBOXES) {
      try {
        const regional = await fetchInBbox(RIVERS_URL, bbox, {
          minAreaHa: 0,
          maxFeatures: REGIONAL_RIVER_CAP,
          where: "GNIS_NAME_1 IS NOT NULL",
          label: `${label} rivers`,
        });
        mergeByObjectId(riverMap, regional);
      } catch (err) {
        console.warn(`  ${label} rivers skipped:`, err);
      }
    }
    riverFeatures = [...riverMap.values()];
    console.log(`Rivers: ${riverFeatures.length} features (deduped)`);
  } catch (e) {
    console.warn("River fetch failed, using empty:", e);
  }

  const lakeFeatureList = lakeFeatures
    .filter((f) => {
      const name = lakeDisplayName(f.properties ?? {});
      const c = centroid(f.geometry);
      if (
        name.toLowerCase() === "green timber lake" &&
        c &&
        c[1] > 50.5
      ) {
        return false;
      }
      return true;
    })
    .map((f) => ({
      type: "Feature" as const,
      properties: {
        name: lakeDisplayName(f.properties ?? {}),
        areaHa: f.properties?.AREA_HA,
        waterbodyKey: f.properties?.WATERBODY_KEY,
        objectId: f.properties?.OBJECTID,
      },
      geometry: f.geometry,
    }));

  // Curated urban lakes (e.g. Green Timbers) use point-only entries in the index — no placeholder polygons.

  const lakes = {
    type: "FeatureCollection" as const,
    features: lakeFeatureList,
  };

  const rivers = {
    type: "FeatureCollection" as const,
    features: riverFeatures.map((f) => ({
      type: "Feature" as const,
      properties: {
        name: f.properties?.GNIS_NAME_1 ?? "Unknown",
        areaHa: f.properties?.AREA_HA,
        waterbodyKey: f.properties?.WATERBODY_KEY,
      },
      geometry: f.geometry,
    })),
  };

  const index: Array<{
    id: string;
    name: string;
    lat: number;
    lng: number;
    areaHa?: number;
    type: "lake" | "river";
  }> = [];

  for (const f of lakes.features) {
    const c = centroid(f.geometry);
    if (!c) continue;
    const name = String(f.properties.name ?? "");
    index.push({
      id: `lake-${f.properties.objectId ?? index.length}`,
      name: name && name !== "Lake" ? name : `Lake ${index.length + 1}`,
      lat: c[1],
      lng: c[0],
      areaHa: Number(f.properties.areaHa) || undefined,
      type: "lake",
    });
  }

  for (const sample of getSampleWatersIndex()) {
    if (!index.some((i) => i.name === sample.name)) {
      index.push(sample);
    }
  }
  const finalIndex = applyCuratedLakeCorrections(index);

  await writeFile(path.join(OUT, "waters", "lakes.geojson"), JSON.stringify(lakes));
  await writeFile(path.join(OUT, "waters", "rivers.geojson"), JSON.stringify(rivers));
  await writeFile(
    path.join(OUT, "waters", "waters-index.json"),
    JSON.stringify(finalIndex),
  );

  const zones = { type: "FeatureCollection" as const, features: [] };
  await writeFile(path.join(OUT, "regulations", "zones.geojson"), JSON.stringify(zones));

  const stations = await fetchTideStations();
  await writeFile(path.join(OUT, "tides", "stations.json"), JSON.stringify(stations));

  let stockingEvents = getSampleStockingEvents();
  try {
    const { fetchStockingEvents } = await import("../src/lib/scrapers/gofishbc");
    const { events } = await fetchStockingEvents();
    if (events.length > 0) stockingEvents = events;
    console.log(`Stocking: ${stockingEvents.length} events`);
  } catch (e) {
    console.warn("Stocking fetch failed, using sample:", e);
  }
  await writeFile(
    path.join(OUT, "stocking.json"),
    JSON.stringify(stockingEvents),
  );

  try {
    const { importFishGuide } = await import("./import-fish-guide");
    const fishGuide = await importFishGuide();
    await writeFile(
      path.join(OUT, "fish-guide.json"),
      JSON.stringify(fishGuide, null, 2),
    );
    console.log(
      `Fish guide: ${fishGuide.waters.length} waters, ${fishGuide.bySpecies.length} species`,
    );
  } catch (e) {
    console.warn("Fish guide import failed:", e);
  }

  console.log("Data build complete:", {
    lakes: lakes.features.length,
    rivers: rivers.features.length,
    index: finalIndex.length,
  });
}

async function fetchTideStations() {
  try {
    const res = await fetch(
      "https://api-iwls.dfo-mpo.gc.ca/api/v1/stations?latitude-min=48&latitude-max=60&longitude-min=-140&longitude-max=-120",
    );
    if (!res.ok) throw new Error("stations fetch failed");
    const data = (await res.json()) as Array<{
      id: string;
      officialName?: string;
      latitude: number;
      longitude: number;
    }>;
    return data.slice(0, 80).map((s) => ({
      id: s.id,
      name: s.officialName ?? "Station",
      lat: s.latitude,
      lng: s.longitude,
    }));
  } catch {
    return [
      { id: "5cebf1e33d0f4a073c4bc23e", name: "Vancouver", lat: 49.28, lng: -123.12 },
      { id: "5cebf1df3d0f4a073c4bbb38", name: "Victoria", lat: 48.43, lng: -123.37 },
    ];
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
