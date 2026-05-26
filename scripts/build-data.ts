/**
 * Fetches BC fishable waters, regulation zones, and tide stations.
 * Run: npm run build:data
 */
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSampleStockingEvents } from "../src/lib/scrapers/gofishbc";

const LAKES_URL =
  "https://delivery.maps.gov.bc.ca/arcgis/rest/services/whse/bcgw_pub_whse_basemapping/MapServer/20/query";
// FWA Rivers (linear) — layer index on basemapping MapServer
const RIVERS_URL =
  "https://delivery.maps.gov.bc.ca/arcgis/rest/services/whse/bcgw_pub_whse_basemapping/MapServer/24/query";

const OUT = path.join(process.cwd(), "public", "data");
const PAGE_SIZE = 1000;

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
    outFields: "GNIS_NAME_1,AREA_HA,WATERBODY_KEY,OBJECTID,FWA_WATERSHED_CODE",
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

async function fetchAllFeatures(baseUrl: string) {
  const features: ArcGISResponse["features"] = [];
  let offset = 0;
  let exceeded = true;
  const maxPages = process.env.FULL_BC_FETCH === "1" ? 500 : 3;

  while (exceeded && offset / PAGE_SIZE < maxPages) {
    console.log(`Fetching offset ${offset}...`);
    const page = await fetchLayer(baseUrl, offset);
    features.push(...(page.features ?? []));
    exceeded = !!page.exceededTransferLimit;
    offset += PAGE_SIZE;
    if (!page.features?.length) break;
  }

  return features;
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
    lakeFeatures = await fetchAllFeatures(LAKES_URL);
    console.log(`Lakes: ${lakeFeatures.length} features`);
  } catch (e) {
    console.warn("Lake fetch failed, using sample:", e);
    lakeFeatures = getSampleLakeFeatures();
  }

  try {
    riverFeatures = await fetchAllFeatures(RIVERS_URL);
    console.log(`Rivers: ${riverFeatures.length} features`);
  } catch (e) {
    console.warn("River fetch failed, using empty:", e);
  }

  const lakes = {
    type: "FeatureCollection" as const,
    features: lakeFeatures.map((f) => ({
      type: "Feature" as const,
      properties: {
        name: f.properties?.GNIS_NAME_1 ?? "Unknown",
        areaHa: f.properties?.AREA_HA,
        waterbodyKey: f.properties?.WATERBODY_KEY,
        objectId: f.properties?.OBJECTID,
      },
      geometry: f.geometry,
    })),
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
    if (!name) continue;
    index.push({
      id: `lake-${f.properties.objectId ?? index.length}`,
      name,
      lat: c[1],
      lng: c[0],
      areaHa: Number(f.properties.areaHa) || undefined,
      type: "lake",
    });
  }

  await writeFile(path.join(OUT, "waters", "lakes.geojson"), JSON.stringify(lakes));
  await writeFile(path.join(OUT, "waters", "rivers.geojson"), JSON.stringify(rivers));
  await writeFile(path.join(OUT, "waters", "waters-index.json"), JSON.stringify(index));

  const zones = getSampleRegulationZones();
  await writeFile(path.join(OUT, "regulations", "zones.geojson"), JSON.stringify(zones));

  const stations = await fetchTideStations();
  await writeFile(path.join(OUT, "tides", "stations.json"), JSON.stringify(stations));

  await writeFile(
    path.join(OUT, "stocking.json"),
    JSON.stringify(getSampleStockingEvents()),
  );

  console.log("Data build complete:", {
    lakes: lakes.features.length,
    rivers: rivers.features.length,
    index: index.length,
  });
}

function getSampleLakeFeatures(): ArcGISResponse["features"] {
  const lakes = [
    { name: "Wood Lake", lng: -119.35, lat: 50.05 },
    { name: "Okanagan Lake", lng: -119.5, lat: 49.78 },
    { name: "Shuswap Lake", lng: -119.3, lat: 50.85 },
    { name: "Paul Lake", lng: -120.12, lat: 50.72 },
    { name: "Rolley Lake", lng: -122.35, lat: 49.22 },
    { name: "Langford Lake", lng: -123.52, lat: 48.45 },
    { name: "Williston Lake", lng: -123.5, lat: 55.8 },
    { name: "Kootenay Lake", lng: -117.0, lat: 49.5 },
  ];
  return lakes.map((l, i) => ({
    properties: { GNIS_NAME_1: l.name, AREA_HA: 500, OBJECTID: i + 1 },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [l.lng - 0.05, l.lat - 0.03],
          [l.lng + 0.05, l.lat - 0.03],
          [l.lng + 0.05, l.lat + 0.03],
          [l.lng - 0.05, l.lat + 0.03],
          [l.lng - 0.05, l.lat - 0.03],
        ],
      ],
    } as GeoJSON.Polygon,
  }));
}

function getSampleRegulationZones() {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {
          zoneType: "general",
          region: "Okanagan",
          summary: "General regulations apply",
          season: "Open year-round",
          limit: "5 trout/day",
          gear: "Single barbless hook",
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-119.8, 49.5],
              [-118.8, 49.5],
              [-118.8, 50.2],
              [-119.8, 50.2],
              [-119.8, 49.5],
            ],
          ],
        },
      },
      {
        type: "Feature",
        properties: {
          zoneType: "special",
          region: "Lower Mainland",
          summary: "Special size limits",
          season: "Apr 1 - Oct 31",
          limit: "2 trout/day",
          gear: "Artificial fly only",
        },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [-123.2, 49.0],
              [-122.0, 49.0],
              [-122.0, 49.5],
              [-123.2, 49.5],
              [-123.2, 49.0],
            ],
          ],
        },
      },
    ],
  };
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
