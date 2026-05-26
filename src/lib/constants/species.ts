export const STOCKING_SPECIES = [
  "Rainbow Trout",
  "Kokanee",
  "Brook Trout",
  "Brown Trout",
  "Cutthroat Trout",
  "Bull Trout",
  "Steelhead",
  "Bass",
  "Char",
] as const;

export type StockingSpecies = (typeof STOCKING_SPECIES)[number];
