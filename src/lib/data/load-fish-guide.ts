import { readFile } from "fs/promises";
import type { FishGuideData, FishGuideWater } from "@/lib/types";
import { matchFishGuideWater } from "@/lib/data/fish-guide-aliases";
import { PATHS } from "@/lib/data/paths";

let cached: FishGuideData | null = null;

export async function loadFishGuide(): Promise<FishGuideData> {
  if (cached) return cached;
  const filePath = PATHS.fishGuide;
  const raw = await readFile(filePath, "utf-8");
  cached = JSON.parse(raw) as FishGuideData;
  return cached;
}

export function findFishGuideWaterByName(
  data: FishGuideData,
  waterName: string,
): FishGuideWater | undefined {
  return matchFishGuideWater(waterName, data.waters);
}
