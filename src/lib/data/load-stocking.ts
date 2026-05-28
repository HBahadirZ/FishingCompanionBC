import { clearCachedLoad } from "@/lib/data/file-cache";
import { loadStockingFallback } from "@/lib/data/load-static";
import { aggregateLastStocking } from "@/lib/data/stocking-summary";
import { getSampleStockingEvents } from "@/lib/scrapers/gofishbc";
import { kvGet } from "@/lib/redis";
import type { LastStockingInfo, StockingEvent } from "@/lib/types";

const KV_KEY = "stocking:current";

let eventsCache: StockingEvent[] | null = null;
let aggregateCache: Map<string, LastStockingInfo> | null = null;
let loadPromise: Promise<StockingEvent[]> | null = null;

/** Ensure React list keys stay unique when legacy 12-char hashes collide. */
export function ensureUniqueStockingIds(events: StockingEvent[]): StockingEvent[] {
  const seen = new Set<string>();
  return events.map((event, index) => {
    let { id } = event;
    if (seen.has(id)) {
      id = `${id}-${index}`;
    }
    seen.add(id);
    return id === event.id ? event : { ...event, id };
  });
}

/** Call after cron or build updates stocking data in Redis / on disk. */
export function invalidateStockingCache() {
  eventsCache = null;
  aggregateCache = null;
  loadPromise = null;
  clearCachedLoad("stocking.json");
}

/** Stocking events from Redis or static file (no live scrape, no geocoding pass). */
export async function loadStockingEvents(): Promise<StockingEvent[]> {
  if (eventsCache) return eventsCache;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    let events = await kvGet<StockingEvent[]>(KV_KEY);

    if (!events?.length) {
      events = await loadStockingFallback();
    }
    if (!events?.length) {
      events = getSampleStockingEvents();
    }

    eventsCache = ensureUniqueStockingIds(events);
    aggregateCache = aggregateLastStocking(eventsCache);
    return eventsCache;
  })();

  try {
    return await loadPromise;
  } finally {
    loadPromise = null;
  }
}

export async function getLastStockingByLake(): Promise<
  Map<string, LastStockingInfo>
> {
  if (aggregateCache) return aggregateCache;
  await loadStockingEvents();
  return aggregateCache ?? new Map();
}
