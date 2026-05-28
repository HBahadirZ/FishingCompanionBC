/**
 * Import Lower Mainland fish guide from Excel → public/data/fish-guide.json
 * Run: tsx scripts/import-fish-guide.ts
 */
import { readFile, writeFile, mkdir } from "fs/promises";
import path from "path";
import * as XLSX from "xlsx";
import type {
  EncounterLikelihood,
  FishGuideData,
  FishGuideSpeciesEntry,
  FishGuideWater,
} from "../src/lib/types";
import {
  FISH_GUIDE_LAKE_ALIASES,
  FISH_GUIDE_RIVER_ACCESS,
  slugifyFishGuideName,
} from "../src/lib/data/fish-guide-aliases";

const ROOT = process.cwd();
const XLSX_PATH = path.join(
  ROOT,
  "data",
  "source",
  "LowerMainland_Fish_Guide.xlsx",
);
const WATERS_INDEX_PATH = path.join(
  ROOT,
  "public",
  "data",
  "waters",
  "waters-index.json",
);
const OUT_PATH = path.join(ROOT, "public", "data", "fish-guide.json");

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

function parseLegend(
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

function resolveCoords(
  waterName: string,
  waterType: string,
  index: Map<string, WatersIndexEntry>,
): { lat?: number; lng?: number; watersIndexId?: string } {
  if (waterType.toLowerCase() === "river") {
    const pt = FISH_GUIDE_RIVER_ACCESS[waterName];
    if (pt) return { lat: pt.lat, lng: pt.lng };
    return {};
  }
  const alias = FISH_GUIDE_LAKE_ALIASES[waterName] ?? waterName;
  const entry = index.get(alias.toLowerCase());
  if (!entry) return {};
  return { lat: entry.lat, lng: entry.lng, watersIndexId: entry.id };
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

export async function importFishGuide(): Promise<FishGuideData> {
  const buf = await readFile(XLSX_PATH);
  const wb = XLSX.read(buf, { type: "buffer" });
  const guideSheet = wb.Sheets["Fish Species Guide"];
  const legendSheet = wb.Sheets["Legend & Notes"];
  if (!guideSheet) throw new Error("Missing sheet: Fish Species Guide");

  const legendRaw = legendSheet ? parseLegend(legendSheet) : {};
  const legend = {
    "Very High":
      legendRaw["Very High"] ??
      "Very easy to find; reliable in season.",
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

  const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(
    guideSheet,
    { header: 1, defval: null },
  );

  const watersIndex = await loadWatersIndex();
  const waters: FishGuideWater[] = [];
  let current: FishGuideWater | null = null;

  for (let i = 3; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const [waterCell, typeCell, speciesCell, seasonCell, encounterCell, tipsCell] =
      row;

    if (waterCell != null && String(waterCell).trim()) {
      const name = String(waterCell).trim();
      const type =
        String(typeCell ?? "Lake").toLowerCase() === "river" ? "river" : "lake";
      const coords = resolveCoords(name, type, watersIndex);
      current = {
        id: slugifyFishGuideName(name),
        name,
        type,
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

  const bySpecies = buildBySpecies(waters);

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    legend,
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
    out: OUT_PATH,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
