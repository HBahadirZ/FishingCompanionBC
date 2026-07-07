/** Excel display name → waters-index.json lake name */
export const FISH_GUIDE_LAKE_ALIASES: Record<string, string> = {
  "Lafarge Lake (Coquitlam)": "Lafarge Lake",
  "Deer Lake (Burnaby)": "Deer Lake",
  "Burnaby Lake": "Burnaby Lake",
  "Buntzen Lake (Port Moody)": "Buntzen Lake",
  "Sasamat Lake (Port Moody)": "Sasamat Lake",
  "Alouette Lake (Golden Ears)": "Alouette Lake",
  "Como Lake (Coquitlam)": "Como Lake",
  "Cultus Lake (Chilliwack)": "Cultus Lake",
  "Pitt Lake": "Pitt Lake",
  "Hicks Lake (Sasquatch Park)": "Hicks Lake",
  "Harrison Lake": "Harrison Lake",
  "Cowichan Lake (VI)": "Cowichan Lake",
  "Sproat Lake (Port Alberni)": "Sproat Lake",
  "Buttle Lake (Strathcona)": "Buttle Lake",
  "Bamberton / Shawnigan Lake": "Shawnigan Lake",
  "Kootenay Lake (S. Okanagan area)": "Kootenay Lake",
  "Arrow Lakes (Upper & Lower)": "Arrow Lake",
  "108 Mile Lake / Bonaparte Lake": "Bonaparte Lake",
  "Williston Lake (Reservoir)": "Williston Lake",
  "Stuart Lake (Fort St. James)": "Stuart Lake",
  "Charlie Lake (Fort St. John)": "Charlie Lake",
  "Carp Lake (Central Interior)": "Carp Lake",
};

/** @deprecated Use fish-guide-access-points.json at import time */
export const FISH_GUIDE_RIVER_ACCESS: Record<
  string,
  { lat: number; lng: number }
> = {};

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
    const wLower = w.name.toLowerCase();
    if (
      wLower === lower ||
      alias === lower ||
      alias.startsWith(lower) ||
      lower.startsWith(alias.split(" ")[0] ?? "") ||
      wLower.startsWith(lower) ||
      lower.startsWith(wLower.split(" ")[0] ?? "")
    ) {
      return w;
    }
  }
  return undefined;
}
