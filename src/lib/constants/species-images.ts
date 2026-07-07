import { slugifyFishGuideName } from "@/lib/data/fish-guide-aliases";

/** Species display name → canonical image slug (without extension). */
export const SPECIES_IMAGE_ALIASES: Record<string, string> = {
  "Black Crappie": "crappie-black",
  "Dolly Varden (sea-run)": "dolly-varden",
  Pumpkinseed: "pumpkinseed-bluegill",
  "Winter Steelhead": "steelhead",
  "White Sturgeon": "sturgeon",
  Sturgeon: "sturgeon",
};

export const SPECIES_IMAGE_FALLBACK = "/images/fish/_fallback.svg";

export function getSpeciesImageSlug(speciesName: string): string {
  const alias = SPECIES_IMAGE_ALIASES[speciesName];
  if (alias) return alias;
  return slugifyFishGuideName(speciesName);
}

export function getSpeciesImageSrc(speciesName: string): string {
  return `/images/fish/${getSpeciesImageSlug(speciesName)}.webp`;
}
