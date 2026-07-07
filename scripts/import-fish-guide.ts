/**
 * Import BC fish guide from Excel → public/data/fish-guide.json
 * Run: npm run import:fish-guide
 */
import { readFile, writeFile, mkdir } from "fs/promises";
import path from "path";
import * as XLSX from "xlsx";
import type {
  EncounterLikelihood,
  FishGuideCoverage,
  FishGuideData,
  FishGuideSpeciesEntry,
  FishGuideWater,
  FishGuideWaterType,
} from "../src/lib/types";
import {
  FISH_GUIDE_LAKE_ALIASES,
  slugifyFishGuideName,
} from "../src/lib/data/fish-guide-aliases";

const ROOT = process.cwd();
const XLSX_PATH = path.join(
  ROOT,
  "data",
  "source",
  "BC_Fish_Guide_Complete.xlsx",
);
const ACCESS_POINTS_PATH = path.join(
  ROOT,
  "data",
  "source",
  "fish-guide-access-points.json",
);
const WATERS_INDEX_PATH = path.join(
  ROOT,
  "public",
  "data",
  "waters",
  "waters-index.json",
);
const OUT_PATH = path.join(ROOT, "public", "data", "fish-guide.json");

const REGION_SHEETS: { sheet: string; slug: string; label: string }[] = [
  { sheet: "Lower Mainland", slug: "lower-mainland", label: "Lower Mainland" },
  {
    sheet: "Vancouver Island",
    slug: "vancouver-island",
    label: "Vancouver Island",
  },
  {
    sheet: "Interior - Okanagan",
    slug: "interior-okanagan",
    label: "Interior — Okanagan",
  },
  {
    sheet: "Interior - Kootenay",
    slug: "interior-kootenay",
    label: "Interior — Kootenay",
  },
  {
    sheet: "Thompson - Cariboo",
    slug: "thompson-cariboo",
    label: "Thompson–Cariboo",
  },
  { sheet: "Northern BC", slug: "northern-bc", label: "Northern BC" },
  {
    sheet: "Tidal - Saltwater",
    slug: "tidal-saltwater",
    label: "Tidal & saltwater",
  },
];

const ENCOUNTER_RANK: Record<EncounterLikelihood, number> = {
  "Very High": 5,
  High: 4,
  Medium: 3,
  Low: 2,
  Rare: 1,
};

const VALID_ENCOUNTER = new Set<string>(Object.keys(ENCOUNTER_RANK));

function normalizeEncounter(raw: unknown): EncounterLikelihood {
  const s = String(raw ?? "Medium").trim();
  if (VALID_ENCOUNTER.has(s)) return s as EncounterLikelihood;
  return "Medium";
}

function parseWaterType(typeCell: unknown): FishGuideWaterType {
  const t = String(typeCell ?? "Lake").toLowerCase();
  if (t.includes("river")) return "river";
  if (t.includes("tidal") || t.includes("salt")) return "tidal";
  return "lake";
}

function parseLegendSheet(
  sheet: XLSX.WorkSheet,
): Partial<Record<EncounterLikelihood, string>> {
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
  });
  const legend: Partial<Record<EncounterLikelihood, string>> = {};
  for (const row of rows) {
    const label = row[0] != null ? String(row[0]).trim() : "";
    const desc = row[1] != null ? String(row[1]).trim() : "";
    if (VALID_ENCOUNTER.has(label) && desc) {
      legend[label as EncounterLikelihood] = desc;
    }
  }
  return legend;
}

interface WatersIndexEntry {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

type AccessPoints = Record<string, { lat: number; lng: number }>;

async function loadWatersIndex(): Promise<Map<string, WatersIndexEntry>> {
  try {
    const raw = await readFile(WATERS_INDEX_PATH, "utf-8");
    const entries = JSON.parse(raw) as WatersIndexEntry[];
    const map = new Map<string, WatersIndexEntry>();
    for (const e of entries) {
      map.set(e.name.toLowerCase(), e);
    }
    return map;
  } catch {
    console.warn("waters-index.json not found; lake coords will be omitted");
    return new Map();
  }
}

async function loadAccessPoints(): Promise<AccessPoints> {
  try {
    const raw = await readFile(ACCESS_POINTS_PATH, "utf-8");
    return JSON.parse(raw) as AccessPoints;
  } catch {
    console.warn("fish-guide-access-points.json not found");
    return {};
  }
}

function findLakeInIndex(
  waterName: string,
  index: Map<string, WatersIndexEntry>,
): WatersIndexEntry | undefined {
  const alias = FISH_GUIDE_LAKE_ALIASES[waterName] ?? waterName;
  const direct = index.get(alias.toLowerCase());
  if (direct) return direct;

  const base = alias.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
  const byBase = index.get(base);
  if (byBase) return byBase;

  for (const [key, entry] of index) {
    if (key.startsWith(base) || base.startsWith(key.split(" ")[0] ?? "")) {
      return entry;
    }
  }
  return undefined;
}

function resolveCoords(
  waterName: string,
  waterType: FishGuideWaterType,
  index: Map<string, WatersIndexEntry>,
  accessPoints: AccessPoints,
): { lat?: number; lng?: number; watersIndexId?: string } {
  const access = accessPoints[waterName];
  if (access) return { lat: access.lat, lng: access.lng };

  if (waterType === "lake") {
    const entry = findLakeInIndex(waterName, index);
    if (entry) {
      return {
        lat: entry.lat,
        lng: entry.lng,
        watersIndexId: entry.id,
      };
    }
  }

  return {};
}

function computeCoverage(waters: FishGuideWater[]): FishGuideCoverage | undefined {
  const withCoords = waters.filter(
    (w) => w.lat != null && w.lng != null,
  ) as (FishGuideWater & { lat: number; lng: number })[];
  if (!withCoords.length) return undefined;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const w of withCoords) {
    minLat = Math.min(minLat, w.lat);
    maxLat = Math.max(maxLat, w.lat);
    minLng = Math.min(minLng, w.lng);
    maxLng = Math.max(maxLng, w.lng);
  }
  return { minLat, maxLat, minLng, maxLng };
}

function buildBySpecies(waters: FishGuideWater[]): FishGuideSpeciesEntry[] {
  const map = new Map<string, FishGuideSpeciesEntry>();

  for (const water of waters) {
    for (const sp of water.species) {
      let entry = map.get(sp.name);
      if (!entry) {
        entry = { name: sp.name, waters: [] };
        map.set(sp.name, entry);
      }
      entry.waters.push({
        waterId: water.id,
        waterName: water.name,
        waterType: water.type,
        region: water.region,
        regionLabel: water.regionLabel,
        lat: water.lat,
        lng: water.lng,
        bestSeason: sp.bestSeason,
        encounter: sp.encounter,
        tips: sp.tips,
      });
    }
  }

  const result = [...map.values()];
  for (const entry of result) {
    entry.waters.sort((a, b) => {
      const dr = ENCOUNTER_RANK[b.encounter] - ENCOUNTER_RANK[a.encounter];
      if (dr !== 0) return dr;
      return a.waterName.localeCompare(b.waterName);
    });
  }
  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}

function parseRegionSheet(
  sheet: XLSX.WorkSheet,
  region: { slug: string; label: string },
  index: Map<string, WatersIndexEntry>,
  accessPoints: AccessPoints,
): FishGuideWater[] {
  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
  });

  const waters: FishGuideWater[] = [];
  let current: FishGuideWater | null = null;

  for (let i = 3; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const [waterCell, typeCell, speciesCell, seasonCell, encounterCell, tipsCell] =
      row;

    if (waterCell != null && String(waterCell).trim()) {
      const name = String(waterCell).trim();
      const type = parseWaterType(typeCell);
      const coords = resolveCoords(name, type, index, accessPoints);
      const id = slugifyFishGuideName(`${region.slug}-${name}`);
      current = {
        id,
        name,
        type,
        region: region.slug,
        regionLabel: region.label,
        ...coords,
        species: [],
      };
      waters.push(current);
    }

    if (!speciesCell || !String(speciesCell).trim() || !current) continue;

    current.species.push({
      name: String(speciesCell).trim(),
      bestSeason: String(seasonCell ?? "").trim(),
      encounter: normalizeEncounter(encounterCell),
      tips: String(tipsCell ?? "").trim(),
    });
  }

  return waters;
}

export async function importFishGuide(): Promise<FishGuideData> {
  const buf = await readFile(XLSX_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const legendSheet = wb.Sheets["Legend & Key"];

  const legendRaw = legendSheet ? parseLegendSheet(legendSheet) : {};
  const legend = {
    "Very High":
      legendRaw["Very High"] ??
      "Extremely reliable — stocked species, or vast abundant populations.",
    High:
      legendRaw.High ??
      "Regularly reported by anglers; good chance in correct season.",
    Medium:
      legendRaw.Medium ??
      "Seasonal or location-specific; requires some knowledge.",
    Low: legendRaw.Low ?? "Uncommon or requires skill to target.",
    Rare:
      legendRaw.Rare ??
      "Infrequently reported; incidental or specific conditions.",
  };

  const watersIndex = await loadWatersIndex();
  const accessPoints = await loadAccessPoints();
  const waters: FishGuideWater[] = [];

  for (const region of REGION_SHEETS) {
    const sheet = wb.Sheets[region.sheet];
    if (!sheet) {
      console.warn(`Missing sheet: ${region.sheet}`);
      continue;
    }
    waters.push(
      ...parseRegionSheet(sheet, region, watersIndex, accessPoints),
    );
  }

  const missingCoords = waters.filter((w) => w.lat == null || w.lng == null);
  if (missingCoords.length) {
    console.warn(
      `Fish guide: ${missingCoords.length} water(s) missing coordinates:`,
      missingCoords.map((w) => `${w.name} (${w.region})`).join(", "),
    );
  }

  const bySpecies = buildBySpecies(waters);
  const coverage = computeCoverage(waters);

  return {
    version: 2,
    generatedAt: new Date().toISOString(),
    legend,
    coverage,
    waters,
    bySpecies,
  };
}

async function main() {
  const data = await importFishGuide();
  await mkdir(path.dirname(OUT_PATH), { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(data, null, 2));
  console.log("Fish guide imported:", {
    waters: data.waters.length,
    speciesRows: data.waters.reduce((n, w) => n + w.species.length, 0),
    uniqueSpecies: data.bySpecies.length,
    withCoords: data.waters.filter((w) => w.lat != null).length,
    out: OUT_PATH,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
