import { point, featureCollection } from "@turf/helpers";
import nearestPoint from "@turf/nearest-point";
import distance from "@turf/distance";
import type { TideEvent, TideStation } from "@/lib/types";

const STATIONS_CACHE = "fishbc-tide-stations";
const TIDES_CACHE_PREFIX = "fishbc-tides-";

export async function loadTideStations(): Promise<TideStation[]> {
  if (typeof sessionStorage !== "undefined") {
    const c = sessionStorage.getItem(STATIONS_CACHE);
    if (c) return JSON.parse(c) as TideStation[];
  }
  const res = await fetch("/data/tides/stations.json");
  const stations = (await res.json()) as TideStation[];
  sessionStorage?.setItem(STATIONS_CACHE, JSON.stringify(stations));
  return stations;
}

export function findNearestStation(
  stations: TideStation[],
  lat: number,
  lng: number,
): { station: TideStation; distanceKm: number } | null {
  if (!stations.length) return null;
  const target = point([lng, lat]);
  const fc = featureCollection(
    stations.map((s) => point([s.lng, s.lat], { id: s.id, name: s.name })),
  );
  const nearest = nearestPoint(target, fc);
  const km = distance(target, nearest, { units: "kilometers" });
  const station = stations.find((s) => s.id === nearest.properties.id);
  if (!station) return null;
  return { station, distanceKm: km };
}

export async function fetchTides(
  stationId: string,
  from: string,
  to: string,
): Promise<TideEvent[]> {
  const cacheKey = `${TIDES_CACHE_PREFIX}${stationId}-${from.slice(0, 10)}`;
  if (typeof sessionStorage !== "undefined") {
    const c = sessionStorage.getItem(cacheKey);
    if (c) {
      const { data, at } = JSON.parse(c) as { data: TideEvent[]; at: number };
      if (Date.now() - at < 24 * 60 * 60 * 1000) return data;
    }
  }

  const res = await fetch(
    `/api/tides?stationId=${stationId}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
  const json = await res.json();
  const events = json.events as TideEvent[];

  sessionStorage?.setItem(
    cacheKey,
    JSON.stringify({ data: events, at: Date.now() }),
  );

  return events;
}
