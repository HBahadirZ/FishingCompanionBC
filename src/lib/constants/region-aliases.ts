import { BC_REGIONS, type BCRegion } from "@/lib/constants/regions";

/** GoFishBC delivery-route labels mapped to BC macro-regions. */
const EVENT_REGION_TO_BC: Record<string, BCRegion> = {
  // Lower Mainland
  "FRASER VALLEY": "Lower Mainland",
  "Fraser Valley": "Lower Mainland",
  "CAPILANO R": "Lower Mainland",
  "CHEHALIS R": "Lower Mainland",
  "LITTLE CAMPBELL R": "Lower Mainland",
  "SOUTH ALOUETTE R": "Lower Mainland",
  "SEYMOUR R": "Lower Mainland",
  "VEDDER – CHILLIWACK R": "Lower Mainland",
  "VEDDER/STAVE R": "Lower Mainland",
  STUMP: "Lower Mainland",

  // Cariboo
  TYEE: "Cariboo",
  "BLACKWATER R": "Cariboo",
  "HORSEFLY R": "Cariboo",
  "CARP LAKE": "Cariboo",
  "FRASER R": "Cariboo",

  // Kootenay
  "LUSSIER R": "Kootenay",
  WHATSHAN: "Kootenay",
  "NORBURY CRK": "Kootenay",
  "OSILINKA R": "Kootenay",
  DEKA: "Kootenay",
  DRAGON: "Kootenay",
  SULPHUROUS: "Kootenay",

  // Omineca
  "HILL CRK": "Omineca",
  CONNOR: "Omineca",
  AYLMER: "Omineca",
  BRIDGE: "Omineca",
  HORNE: "Omineca",

  // Skeena
  "KITIMAT R": "Skeena",
  "QUATSE R": "Skeena",

  // Thompson-Nicola
  PENNASK: "Thompson-Nicola",
  "TAYLOR R": "Thompson-Nicola",

  // Vancouver Island
  "CLUXEWE R": "Vancouver Island",
  "OYSTER R": "Vancouver Island",
  "QUINSAM R": "Vancouver Island",

  // Okanagan
  "CHAPMAN CRK": "Okanagan",
  "PENTICTON CREEK": "Okanagan",
};

const BC_REGION_SET = new Set<string>(BC_REGIONS);

function normalizeEventRegion(eventRegion: string): string {
  const trimmed = eventRegion.trim();
  const mapped = EVENT_REGION_TO_BC[trimmed];
  if (mapped) return mapped;
  if (BC_REGION_SET.has(trimmed)) return trimmed;
  const lower = trimmed.toLowerCase();
  for (const bc of BC_REGIONS) {
    if (bc.toLowerCase() === lower) return bc;
  }
  return trimmed;
}

export function eventMatchesBcRegion(
  eventRegion: string,
  bcRegion: string,
): boolean {
  if (!bcRegion || bcRegion === "All") return true;
  const normalized = normalizeEventRegion(eventRegion);
  if (normalized.toLowerCase() === bcRegion.toLowerCase()) return true;
  return eventRegion.toLowerCase().includes(bcRegion.toLowerCase());
}
