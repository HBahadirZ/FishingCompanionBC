import type { EncounterLikelihood } from "@/lib/types";

export function encounterBadgeVariant(
  encounter: EncounterLikelihood,
): "encounterVeryHigh" | "encounterHigh" | "encounterMedium" | "encounterLow" | "encounterRare" {
  switch (encounter) {
    case "Very High":
      return "encounterVeryHigh";
    case "High":
      return "encounterHigh";
    case "Medium":
      return "encounterMedium";
    case "Low":
      return "encounterLow";
    case "Rare":
      return "encounterRare";
  }
}
