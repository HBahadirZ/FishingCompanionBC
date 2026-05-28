import type { Feature, FeatureCollection } from "geojson";
import type { LastStockingInfo, StockingEvent } from "@/lib/types";

export function normalizeStockingLakeKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s+(lake|reservoir|pond|lagoon|creek)\s*$/i, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** GoFishBC waterbody codes → display name for waters index matching */
export function formatStockingLakeName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "Unknown";

  const titled = trimmed
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  if (/\b(lake|pond|reservoir|lagoon|creek)\b/i.test(titled)) {
    return titled;
  }

  return `${titled} Lake`;
}

export function aggregateLastStocking(
  events: StockingEvent[],
): Map<string, LastStockingInfo> {
  const byLake = new Map<string, LastStockingInfo>();

  for (const event of events) {
    const lake = formatStockingLakeName(event.lake);
    const key = normalizeStockingLakeKey(lake);
    if (!key) continue;

    const existing = byLake.get(key);
    if (!existing || event.date > existing.date) {
      byLake.set(key, {
        lake,
        date: event.date,
        species: event.species,
        count: event.count,
        region: event.region,
      });
    }
  }

  return byLake;
}

export function findLastStockingForWater(
  waterName: string,
  byLake: Map<string, LastStockingInfo>,
): LastStockingInfo | undefined {
  const key = normalizeStockingLakeKey(waterName);
  if (!key) return undefined;

  const exact = byLake.get(key);
  if (exact) return exact;

  for (const [k, info] of byLake) {
    if (k.includes(key) || key.includes(k)) return info;
  }

  return undefined;
}

export function formatStockingDateLabel(isoDate: string): string {
  const d = new Date(isoDate + "T12:00:00");
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function daysSinceStocking(isoDate: string): number {
  const d = new Date(isoDate + "T12:00:00");
  if (Number.isNaN(d.getTime())) return Infinity;
  return Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
}

export function enrichWaterPointsWithStocking(
  points: FeatureCollection,
  byLake: Map<string, LastStockingInfo>,
): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: points.features.map((f): Feature => {
      const name = String(f.properties?.name ?? "");
      const stocking = findLastStockingForWater(name, byLake);
      if (!stocking) return f;

      const stockedDaysAgo = daysSinceStocking(stocking.date);
      return {
        ...f,
        properties: {
          ...f.properties,
          lastStockedDate: stocking.date,
          lastStockedLabel: formatStockingDateLabel(stocking.date),
          lastStockedSpecies: stocking.species,
          lastStockedCount: stocking.count,
          stockedDaysAgo,
        },
      };
    }),
  };
}
