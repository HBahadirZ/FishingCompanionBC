import { tool } from "ai";
import { z } from "zod";
import { loadFishGuide } from "@/lib/data/load-fish-guide";
import {
  filterFishGuideByLocation,
  distanceKm,
} from "@/lib/data/fish-guide-query";
import { loadWatersIndex } from "@/lib/data/load-static";
import { searchWaters } from "@/lib/data/search-waters";
import { loadStockingEvents } from "@/lib/data/load-stocking";
import { loadTideStations } from "@/lib/data/load-static";
import { findNearestStation } from "@/lib/tides/client";
import { getSolunarPeriod } from "@/lib/scoring/solunar";
import {
  computeFactorScores,
  computeCompositeScore,
  scoreLabel,
} from "@/lib/scoring/composite";
import type { TideEvent } from "@/lib/types";
import { ENCOUNTER_RANK } from "@/lib/types";

const IWLS_BASE = "https://api-iwls.dfo-mpo.gc.ca/api/v1";

/** Server-side Open-Meteo fetch (the client helper uses sessionStorage). */
async function fetchWeatherServer(lat: number, lng: number) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: "pressure_msl,temperature_2m,windspeed_10m,cloudcover",
    forecast_days: "2",
    timezone: "auto",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
    next: { revalidate: 1800 },
  });
  if (!res.ok) throw new Error("Weather fetch failed");
  const json = await res.json();
  const h = json.hourly;
  return (h.time as string[]).map((t, i) => ({
    time: t,
    pressureMsl: h.pressure_msl[i] as number,
    temperatureC: h.temperature_2m[i] as number,
    windSpeedKmh: h.windspeed_10m[i] as number,
    cloudCover: h.cloudcover[i] as number,
  }));
}

/** Server-side tide hi/lo fetch from DFO IWLS. */
async function fetchTidesServer(
  stationId: string,
  from: string,
  to: string,
): Promise<TideEvent[]> {
  try {
    const url = `${IWLS_BASE}/stations/${stationId}/data?time-series-code=wlp-hilo&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) throw new Error(`IWLS ${res.status}`);
    const data = (await res.json()) as Array<{
      eventDate: string;
      value: number;
    }>;
    return data.map((row, i, arr) => {
      const prev = arr[i - 1];
      const type: "high" | "low" =
        prev && row.value > prev.value ? "high" : "low";
      return { time: row.eventDate, height: row.value, type };
    });
  } catch {
    return [];
  }
}

export const fishingTools = {
  getFishGuide: tool({
    description:
      "Get species that can be caught near a location in BC, with best seasons, encounter likelihood, and angling tips. Use for questions about what fish live where, when to target them, and how. Requires coordinates (use geocodePlace first if the user names a place).",
    inputSchema: z.object({
      lat: z.number().describe("Latitude in decimal degrees"),
      lng: z.number().describe("Longitude in decimal degrees"),
      radiusKm: z
        .number()
        .optional()
        .describe("Search radius in km (default 50)"),
      waterName: z
        .string()
        .optional()
        .describe("Optional specific lake/river name to match"),
    }),
    execute: async ({ lat, lng, radiusKm, waterName }) => {
      const data = await loadFishGuide();
      const result = filterFishGuideByLocation(data, {
        lat,
        lng,
        radiusKm: radiusKm ?? 50,
        name: waterName,
      });
      const waters = result.waters.slice(0, 12).map((w) => ({
        name: w.name,
        type: w.type,
        region: w.regionLabel,
        distanceKm:
          w.lat != null && w.lng != null
            ? Math.round(distanceKm(lat, lng, w.lat, w.lng))
            : null,
        topSpecies: [...w.species]
          .sort((a, b) => ENCOUNTER_RANK[b.encounter] - ENCOUNTER_RANK[a.encounter])
          .slice(0, 6)
          .map((s) => ({
            species: s.name,
            bestSeason: s.bestSeason,
            encounter: s.encounter,
            tips: s.tips,
          })),
      }));
      return {
        anchor: { lat, lng },
        radiusKm: result.radiusKm,
        waterCount: result.waters.length,
        waters,
        note:
          waters.length === 0
            ? "No fish guide entries found within the radius. Try a larger radiusKm or a different location."
            : undefined,
      };
    },
  }),

  searchWaters: tool({
    description:
      "Search BC lakes and rivers by name to get their coordinates and type. Use when the user names a specific water body and you need its location.",
    inputSchema: z.object({
      query: z.string().describe("Full or partial water body name"),
    }),
    execute: async ({ query }) => {
      const index = await loadWatersIndex();
      const results = searchWaters(index, query, 8);
      return {
        results: results.map((r) => ({
          name: r.name,
          type: r.type,
          lat: r.lat,
          lng: r.lng,
        })),
        note:
          results.length === 0
            ? "No matching water bodies found."
            : undefined,
      };
    },
  }),

  getStocking: tool({
    description:
      "Get recent fish stocking (hatchery release) events for BC waters. Optionally filter by lake/water name, region code, and/or species (all partial, case-insensitive). Region values are internal water/hatchery codes (e.g. 'FRASER VALLEY', 'VEDDER \u2013 CHILLIWACK R'), not broad region names, so prefer filtering by species or lake name. Use for questions about which waters were recently stocked or where to find stocked trout.",
    inputSchema: z.object({
      lake: z
        .string()
        .optional()
        .describe("Lake or water name to filter by (partial match)"),
      region: z
        .string()
        .optional()
        .describe("Region/water code to filter by (partial match)"),
      species: z
        .string()
        .optional()
        .describe("Species name to filter by (partial match)"),
      limit: z
        .number()
        .optional()
        .describe("Max events to return (default 15)"),
    }),
    execute: async ({ lake, region, species, limit }) => {
      const events = await loadStockingEvents();
      const l = lake?.toLowerCase();
      const r = region?.toLowerCase();
      const s = species?.toLowerCase();
      const filtered = events
        .filter((e) => (l ? e.lake.toLowerCase().includes(l) : true))
        .filter((e) => (r ? e.region.toLowerCase().includes(r) : true))
        .filter((e) => (s ? e.species.toLowerCase().includes(s) : true))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, limit ?? 15)
        .map((e) => ({
          lake: e.lake,
          region: e.region,
          species: e.species,
          count: e.count,
          date: e.date,
        }));
      if (filtered.length === 0) {
        const availableRegions = [...new Set(events.map((e) => e.region))]
          .sort()
          .slice(0, 40);
        return {
          events: [],
          availableRegions,
          note: "No stocking events matched the filters. availableRegions lists the region/water codes present in the dataset; suggest one of these or try a species filter.",
        };
      }
      return { events: filtered };
    },
  }),

  geocodePlace: tool({
    description:
      "Resolve a BC place name (town, region, lake, landmark) to coordinates. Use this first when the user mentions a location by name so other tools can be called with lat/lng.",
    inputSchema: z.object({
      query: z.string().describe("Place name to geocode"),
    }),
    execute: async ({ query }) => {
      const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      const trimmed = query.trim();
      if (!token || trimmed.length < 2) {
        return { results: [], note: "Geocoding unavailable." };
      }
      try {
        const url = new URL(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json`,
        );
        url.searchParams.set("access_token", token);
        url.searchParams.set("bbox", "-139.06,48.30,-114.03,60.00");
        url.searchParams.set("country", "CA");
        url.searchParams.set("types", "address,poi,place,locality,neighborhood");
        url.searchParams.set("limit", "5");
        const res = await fetch(url.toString());
        if (!res.ok) return { results: [], note: "Geocoding failed." };
        const data = (await res.json()) as {
          features?: Array<{
            text?: string;
            place_name?: string;
            center?: [number, number];
          }>;
        };
        const results = (data.features ?? [])
          .filter((f) => f.center?.length === 2)
          .map((f) => ({
            label: f.place_name ?? f.text ?? "Location",
            lat: f.center![1],
            lng: f.center![0],
          }));
        return {
          results,
          note: results.length === 0 ? "No matching places found." : undefined,
        };
      } catch {
        return { results: [], note: "Geocoding failed." };
      }
    },
  }),

  getConditions: tool({
    description:
      "Get a fishing suitability assessment for a location: weather (pressure, wind, temperature, cloud), solunar period, and an overall 0-100 score. Set isTidal true for saltwater/tidal locations to include tide phase. Requires coordinates.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
      isTidal: z
        .boolean()
        .optional()
        .describe("True for saltwater/tidal locations (includes tides)"),
    }),
    execute: async ({ lat, lng, isTidal }) => {
      const hourly = await fetchWeatherServer(lat, lng);
      const now = new Date();
      let idx = hourly.findIndex((h) => new Date(h.time).getTime() >= now.getTime());
      if (idx < 1) idx = 1;
      const current = hourly[idx];
      const previous = hourly[idx - 1];

      let tideEvents: TideEvent[] | undefined;
      let tideStationName: string | undefined;
      if (isTidal) {
        const stations = await loadTideStations();
        const nearest = findNearestStation(stations, lat, lng);
        if (nearest) {
          tideStationName = nearest.station.name;
          const from = new Date(now.getTime() - 6 * 3600 * 1000).toISOString();
          const to = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
          tideEvents = await fetchTidesServer(nearest.station.id, from, to);
        }
      }

      const solunar = getSolunarPeriod(now, lat, lng);
      const factors = computeFactorScores({
        pressureMsl: current.pressureMsl,
        pressureMslPrevious: previous.pressureMsl,
        cloudCover: current.cloudCover,
        windSpeedKmh: current.windSpeedKmh,
        temperatureC: current.temperatureC,
        solunar,
        tideEvents,
        at: now,
        isInland: !isTidal,
      });
      const score = computeCompositeScore(factors);

      return {
        score,
        rating: scoreLabel(score),
        weather: {
          pressureMsl: Math.round(current.pressureMsl),
          pressureTrend:
            current.pressureMsl > previous.pressureMsl
              ? "rising"
              : current.pressureMsl < previous.pressureMsl
                ? "falling"
                : "steady",
          temperatureC: Math.round(current.temperatureC),
          windSpeedKmh: Math.round(current.windSpeedKmh),
          cloudCoverPct: Math.round(current.cloudCover),
        },
        solunar,
        tide: tideEvents?.length
          ? {
              station: tideStationName,
              next: tideEvents
                .filter((e) => new Date(e.time).getTime() >= now.getTime())
                .slice(0, 4)
                .map((e) => ({
                  time: e.time,
                  type: e.type,
                  heightM: Math.round(e.height * 100) / 100,
                })),
            }
          : undefined,
      };
    },
  }),

  getTides: tool({
    description:
      "Get upcoming high and low tide times for the nearest DFO tide station to a coastal BC location. Requires coordinates.",
    inputSchema: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
    execute: async ({ lat, lng }) => {
      const stations = await loadTideStations();
      const nearest = findNearestStation(stations, lat, lng);
      if (!nearest) {
        return { note: "No tide station found near this location." };
      }
      const now = new Date();
      const from = new Date(now.getTime() - 3 * 3600 * 1000).toISOString();
      const to = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
      const events = await fetchTidesServer(nearest.station.id, from, to);
      return {
        station: nearest.station.name,
        distanceKm: Math.round(nearest.distanceKm),
        events: events.slice(0, 12).map((e) => ({
          time: e.time,
          type: e.type,
          heightM: Math.round(e.height * 100) / 100,
        })),
        note:
          events.length === 0
            ? "Tide predictions are temporarily unavailable for this station."
            : undefined,
      };
    },
  }),
};
