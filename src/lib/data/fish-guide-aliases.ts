/** Excel display name → waters-index.json lake name */
export const FISH_GUIDE_LAKE_ALIASES: Record<string, string> = {
  "Lafarge Lake (Coquitlam)": "Lafarge Lake",
  "Deer Lake (Burnaby)": "Deer Lake",
  "Burnaby Lake": "Burnaby Lake",
  "Buntzen Lake (Port Moody/Anmore)": "Buntzen Lake",
  "Sasamat Lake (Port Moody)": "Sasamat Lake",
  "Alouette Lake (Golden Ears)": "Alouette Lake",
  "Como Lake (Coquitlam)": "Como Lake",
  "Cultus Lake (Chilliwack)": "Cultus Lake",
  "Pitt Lake (Pitt Meadows)": "Pitt Lake",
  "Hicks Lake (Sasquatch Park)": "Hicks Lake",
  "Alice Lake (Squamish)": "Alice Lake",
};

/** River access points for map flyTo (not in waters-index). */
export const FISH_GUIDE_RIVER_ACCESS: Record<
  string,
  { lat: number; lng: number }
> = {
  "Fraser River (Main Stem)": { lat: 49.157, lng: -122.31 },
  "Chilliwack / Vedder River": { lat: 49.104, lng: -121.958 },
  "Squamish River": { lat: 49.702, lng: -123.155 },
  "Stave River": { lat: 49.248, lng: -122.42 },
  "Coquitlam River": { lat: 49.278, lng: -122.835 },
  "Pitt River": { lat: 49.22, lng: -122.68 },
  "Chehalis River": { lat: 49.365, lng: -121.96 },
};

export function slugifyFishGuideName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Match a map/index water name to a fish guide entry. */
export function matchFishGuideWater<
  T extends { name: string; species: unknown[] },
>(mapName: string, waters: T[]): T | undefined {
  const lower = mapName.toLowerCase().trim();
  for (const w of waters) {
    const alias = (FISH_GUIDE_LAKE_ALIASES[w.name] ?? w.name).toLowerCase();
    if (
      w.name.toLowerCase() === lower ||
      alias === lower ||
      alias.startsWith(lower) ||
      lower.startsWith(alias.split(" ")[0] ?? "")
    ) {
      return w;
    }
  }
  return undefined;
}
