import { normalizeStockingLakeKey } from "@/lib/data/stocking-summary";
import type { StockingEvent, WaterIndexEntry } from "@/lib/types";

const normalizeName = normalizeStockingLakeKey;

function findWater(
  lake: string,
  index: WaterIndexEntry[],
): WaterIndexEntry | undefined {
  const key = normalizeName(lake);
  if (!key) return undefined;

  const named = index.filter((w) => w.name && w.name !== "Unknown");
  const exact = named.find((w) => normalizeName(w.name) === key);
  if (exact) return exact;

  const contains = named.find(
    (w) =>
      normalizeName(w.name).includes(key) || key.includes(normalizeName(w.name)),
  );
  if (contains) return contains;

  return named.find((w) => {
    const wn = normalizeName(w.name);
    const a = key.split(" ")[0];
    return a.length >= 4 && (wn.startsWith(a) || key.startsWith(wn.split(" ")[0] ?? ""));
  });
}

export function enrichStockingWithCoordinates(
  events: StockingEvent[],
  index: WaterIndexEntry[],
): StockingEvent[] {
  if (!index.length) return events;

  return events.map((event) => {
    if (event.lat != null && event.lng != null) return event;
    const match = findWater(event.lake, index);
    if (!match) return event;
    return { ...event, lat: match.lat, lng: match.lng };
  });
}
