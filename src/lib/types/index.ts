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

export interface StockingResponse {
  events: StockingEvent[];
  lastUpdated: string;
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
