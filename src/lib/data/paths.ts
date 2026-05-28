import path from "path";

export const DATA_DIR = path.join(process.cwd(), "data");
export const PUBLIC_DATA_DIR = path.join(process.cwd(), "public", "data");

export const PATHS = {
  lakesGeojson: path.join(PUBLIC_DATA_DIR, "waters", "lakes.geojson"),
  riversGeojson: path.join(PUBLIC_DATA_DIR, "waters", "rivers.geojson"),
  watersIndex: path.join(PUBLIC_DATA_DIR, "waters", "waters-index.json"),
  regulationZones: path.join(PUBLIC_DATA_DIR, "regulations", "zones.geojson"),
  tideStations: path.join(PUBLIC_DATA_DIR, "tides", "stations.json"),
  stockingFallback: path.join(PUBLIC_DATA_DIR, "stocking.json"),
  fishGuide: path.join(PUBLIC_DATA_DIR, "fish-guide.json"),
};
