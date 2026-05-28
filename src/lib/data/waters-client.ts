import type { WaterIndexEntry } from "@/lib/types";

const CACHE_KEY = "fishbc-waters-index";

/** Load waters index from static assets (no server round-trip). */
export async function loadWatersIndexClient(): Promise<WaterIndexEntry[]> {
  if (typeof sessionStorage !== "undefined") {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) return JSON.parse(cached) as WaterIndexEntry[];
  }

  const res = await fetch("/data/waters/waters-index.json");
  if (!res.ok) return [];
  const index = (await res.json()) as WaterIndexEntry[];
  sessionStorage?.setItem(CACHE_KEY, JSON.stringify(index));
  return index;
}
