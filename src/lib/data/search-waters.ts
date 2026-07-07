import type { WaterIndexEntry } from "@/lib/types";

export interface WaterSearchResult {
  id: string;
  name: string;
  lat: number;
  lng: number;
  type: "lake" | "river";
  kind: "water";
}

export function searchWaters(
  waters: WaterIndexEntry[],
  query: string,
  limit = 8,
): WaterSearchResult[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const matches = waters.filter((w) => w.name.toLowerCase().includes(q));

  matches.sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();
    const aStarts = aName.startsWith(q) ? 0 : 1;
    const bStarts = bName.startsWith(q) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    return aName.localeCompare(bName);
  });

  return matches.slice(0, limit).map((w) => ({
    id: w.id,
    name: w.name,
    lat: w.lat,
    lng: w.lng,
    type: w.type,
    kind: "water" as const,
  }));
}
