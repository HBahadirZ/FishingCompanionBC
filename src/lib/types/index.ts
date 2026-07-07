export interface StockingEvent {
  id: string;
  lake: string;
  region: string;
  species: string;
  count: number;
  date: string;
  directions?: string;
  regulationsUrl?: string;
  lat?: number;
  lng?: number;
}

export interface LastStockingInfo {
  lake: string;
  date: string;
  species: string;
  count: number;
  region: string;
}

export interface StockingResponse {
  events: StockingEvent[];
  lastUpdated: string;
  lastByLake?: Record<string, LastStockingInfo>;
  /** Total events in dataset (list may be truncated). */
  total?: number;
}

export interface StockingSummaryResponse {
  lastUpdated: string;
  lastByLake?: Record<string, LastStockingInfo>;
  total: number;
}

export interface RegulationZoneProperties {
  zoneType: "general" | "special" | "no-kill" | "closed";
  region: string;
  summary: string;
  pdfUrl?: string;
  season?: string;
  limit?: string;
  gear?: string;
  name?: string;
}

export interface WaterIndexEntry {
  id: string;
  name: string;
  lat: number;
  lng: number;
  areaHa?: number;
  type: "lake" | "river";
}

export interface Subscription {
  email: string;
  regions: string[];
  species: string[];
  token: string;
  createdAt: string;
}

export interface TideStation {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface TideEvent {
  time: string;
  height: number;
  type: "high" | "low";
}

export interface LogbookEntry {
  id?: number;
  date: string;
  locationText: string;
  lat?: number;
  lng?: number;
  waterBodyId?: string;
  waterBodyName?: string;
  species: string;
  count: number;
  sizeCm?: number;
  weightG?: number;
  gear?: string;
  weatherJson?: string;
  photoBlob?: Blob;
  notes?: string;
}

export interface MapPin {
  id?: number;
  label: string;
  lat: number;
  lng: number;
}

/** A persisted AI chat message. `message` holds the full AI SDK UIMessage JSON. */
export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant" | "system";
  createdAt: number;
  message: unknown;
}

export type EncounterLikelihood =
  | "Very High"
  | "High"
  | "Medium"
  | "Low"
  | "Rare";

export const ENCOUNTER_RANK: Record<EncounterLikelihood, number> = {
  "Very High": 5,
  High: 4,
  Medium: 3,
  Low: 2,
  Rare: 1,
};

export interface FishGuideSpeciesAtWater {
  name: string;
  bestSeason: string;
  encounter: EncounterLikelihood;
  tips: string;
}

export type FishGuideWaterType = "lake" | "river" | "tidal";

export interface FishGuideCoverage {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface FishGuideWater {
  id: string;
  name: string;
  type: FishGuideWaterType;
  region: string;
  regionLabel: string;
  lat?: number;
  lng?: number;
  watersIndexId?: string;
  species: FishGuideSpeciesAtWater[];
}

export interface FishGuideSpeciesWaterRef {
  waterId: string;
  waterName: string;
  waterType: FishGuideWaterType;
  region: string;
  regionLabel: string;
  lat?: number;
  lng?: number;
  bestSeason: string;
  encounter: EncounterLikelihood;
  tips: string;
}

export interface FishGuideSpeciesEntry {
  name: string;
  waters: FishGuideSpeciesWaterRef[];
}

export interface FishGuideData {
  version: number;
  generatedAt: string;
  legend: Record<EncounterLikelihood, string>;
  coverage?: FishGuideCoverage;
  waters: FishGuideWater[];
  bySpecies: FishGuideSpeciesEntry[];
}

export interface FishGuideQueryResponse {
  legend: FishGuideData["legend"];
  waters: FishGuideWater[];
  bySpecies: FishGuideSpeciesEntry[];
  anchor: { lat: number; lng: number };
  radiusKm: number;
}
