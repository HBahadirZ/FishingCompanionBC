import { point } from "@turf/helpers";
import distance from "@turf/distance";
import type {
  FishGuideData,
  FishGuideQueryResponse,
  FishGuideSpeciesEntry,
  FishGuideWater,
} from "@/lib/types";
import { matchFishGuideWater } from "@/lib/data/fish-guide-aliases";

export function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  return distance(point([lng1, lat1]), point([lng2, lat2]), {
    units: "kilometers",
  });
}

function waterWithinRadius(
  water: FishGuideWater,
  lat: number,
  lng: number,
  radiusKm: number,
): boolean {
  if (water.lat == null || water.lng == null) return false;
  return distanceKm(lat, lng, water.lat, water.lng) <= radiusKm;
}

function rebuildBySpecies(waters: FishGuideWater[]): FishGuideSpeciesEntry[] {
  const map = new Map<string, FishGuideSpeciesEntry>();

  for (const water of waters) {
    for (const sp of water.species) {
      let entry = map.get(sp.name);
      if (!entry) {
        entry = { name: sp.name, waters: [] };
        map.set(sp.name, entry);
      }
      entry.waters.push({
        waterId: water.id,
        waterName: water.name,
        waterType: water.type,
        region: water.region,
        regionLabel: water.regionLabel,
        lat: water.lat,
        lng: water.lng,
        bestSeason: sp.bestSeason,
        encounter: sp.encounter,
        tips: sp.tips,
      });
    }
  }

  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export interface FilterFishGuideOptions {
  lat: number;
  lng: number;
  radiusKm: number;
  name?: string;
}

export function filterFishGuideByLocation(
  data: FishGuideData,
  options: FilterFishGuideOptions,
): FishGuideQueryResponse {
  const { lat, lng, radiusKm, name } = options;

  let waters: FishGuideWater[];

  if (name?.trim()) {
    const matched = matchFishGuideWater(name.trim(), data.waters);
    waters =
      matched && waterWithinRadius(matched, lat, lng, radiusKm)
        ? [matched]
        : [];
  } else {
    waters = data.waters.filter((w) =>
      waterWithinRadius(w, lat, lng, radiusKm),
    );
  }

  waters = [...waters].sort((a, b) => {
    const da =
      a.lat != null && a.lng != null
        ? distanceKm(lat, lng, a.lat, a.lng)
        : Infinity;
    const db =
      b.lat != null && b.lng != null
        ? distanceKm(lat, lng, b.lat, b.lng)
        : Infinity;
    return da - db;
  });

  return {
    legend: data.legend,
    waters,
    bySpecies: rebuildBySpecies(waters),
    anchor: { lat, lng },
    radiusKm,
  };
}

export function sortSpeciesWatersByDistance(
  waters: FishGuideSpeciesEntry["waters"],
  lat: number,
  lng: number,
): FishGuideSpeciesEntry["waters"] {
  return [...waters].sort((a, b) => {
    const da =
      a.lat != null && a.lng != null
        ? distanceKm(lat, lng, a.lat, a.lng)
        : Infinity;
    const db =
      b.lat != null && b.lng != null
        ? distanceKm(lat, lng, b.lat, b.lng)
        : Infinity;
    return da - db;
  });
}
