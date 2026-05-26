import { readFile } from "fs/promises";
import path from "path";
import type { FeatureCollection } from "geojson";
import type { StockingEvent, TideStation, WaterIndexEntry } from "@/lib/types";
import { getSampleStockingEvents } from "@/lib/scrapers/gofishbc";

const PUBLIC = path.join(process.cwd(), "public", "data");

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function loadLakesGeojson(): Promise<FeatureCollection> {
  return readJson<FeatureCollection>(
    path.join(PUBLIC, "waters", "lakes.geojson"),
    { type: "FeatureCollection", features: [] },
  );
}

export async function loadRiversGeojson(): Promise<FeatureCollection> {
  return readJson<FeatureCollection>(
    path.join(PUBLIC, "waters", "rivers.geojson"),
    { type: "FeatureCollection", features: [] },
  );
}

export async function loadRegulationZones(): Promise<FeatureCollection> {
  return readJson<FeatureCollection>(
    path.join(PUBLIC, "regulations", "zones.geojson"),
    { type: "FeatureCollection", features: [] },
  );
}

export async function loadWatersIndex(): Promise<WaterIndexEntry[]> {
  return readJson<WaterIndexEntry[]>(
    path.join(PUBLIC, "waters", "waters-index.json"),
    [],
  );
}

export async function loadTideStations(): Promise<TideStation[]> {
  return readJson<TideStation[]>(
    path.join(PUBLIC, "tides", "stations.json"),
    getDefaultTideStations(),
  );
}

export async function loadStockingFallback(): Promise<StockingEvent[]> {
  return readJson<StockingEvent[]>(
    path.join(PUBLIC, "stocking.json"),
    getSampleStockingEvents(),
  );
}

function getDefaultTideStations(): TideStation[] {
  return [
    { id: "5cebf1e33d0f4a073c4bc23e", name: "Vancouver", lat: 49.28, lng: -123.12 },
    { id: "5cebf1df3d0f4a073c4bbb38", name: "Victoria", lat: 48.43, lng: -123.37 },
    { id: "5cebf1e03d0f4a073c4bc24e", name: "Prince Rupert", lat: 54.32, lng: -130.32 },
    { id: "5cebf1e13d0f4a073c4bc25e", name: "Campbell River", lat: 50.02, lng: -125.24 },
  ];
}
