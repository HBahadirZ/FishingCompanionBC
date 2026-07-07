import { describe, expect, it } from "vitest";
import {
  distanceKm,
  filterFishGuideByLocation,
  sortSpeciesWatersByDistance,
} from "./fish-guide-query";
import type { FishGuideData, FishGuideWater } from "@/lib/types";

const deerLake: FishGuideWater = {
  id: "lower-mainland-deer-lake-burnaby",
  name: "Deer Lake (Burnaby)",
  type: "lake",
  region: "lower-mainland",
  regionLabel: "Lower Mainland",
  lat: 49.24,
  lng: -122.97,
  species: [
    {
      name: "Rainbow Trout",
      bestSeason: "Spring",
      encounter: "High",
      tips: "Stocked regularly.",
    },
  ],
};

const skeenaRiver: FishGuideWater = {
  id: "northern-bc-skeena-river",
  name: "Skeena River",
  type: "river",
  region: "northern-bc",
  regionLabel: "Northern BC",
  lat: 54.417,
  lng: -128.583,
  species: [
    {
      name: "Chinook Salmon",
      bestSeason: "Jun–Aug",
      encounter: "High",
      tips: "Guided trips common.",
    },
  ],
};

const noCoordsLake: FishGuideWater = {
  id: "test-no-coords",
  name: "Mystery Lake",
  type: "lake",
  region: "test",
  regionLabel: "Test",
  species: [],
};

const baseData: FishGuideData = {
  version: 2,
  generatedAt: "2026-01-01T00:00:00.000Z",
  legend: {
    "Very High": "v",
    High: "h",
    Medium: "m",
    Low: "l",
    Rare: "r",
  },
  waters: [deerLake, skeenaRiver, noCoordsLake],
  bySpecies: [],
};

describe("distanceKm", () => {
  it("returns zero for the same point", () => {
    expect(distanceKm(49.24, -122.97, 49.24, -122.97)).toBe(0);
  });

  it("returns a large distance for far-apart points", () => {
    const km = distanceKm(49.24, -122.97, 54.417, -128.583);
    expect(km).toBeGreaterThan(500);
  });
});

describe("filterFishGuideByLocation", () => {
  it("includes only waters within radius", () => {
    const result = filterFishGuideByLocation(baseData, {
      lat: 49.24,
      lng: -122.97,
      radiusKm: 30,
    });
    expect(result.waters.map((w) => w.id)).toEqual([deerLake.id]);
  });

  it("excludes waters without coordinates", () => {
    const result = filterFishGuideByLocation(baseData, {
      lat: 49.24,
      lng: -122.97,
      radiusKm: 1000,
    });
    expect(result.waters.some((w) => w.id === noCoordsLake.id)).toBe(false);
  });

  it("returns a single named water when in radius", () => {
    const result = filterFishGuideByLocation(baseData, {
      lat: 49.24,
      lng: -122.97,
      radiusKm: 15,
      name: "Deer Lake",
    });
    expect(result.waters).toHaveLength(1);
    expect(result.waters[0]?.name).toBe(deerLake.name);
  });

  it("returns empty when named water is outside radius", () => {
    const result = filterFishGuideByLocation(baseData, {
      lat: 49.24,
      lng: -122.97,
      radiusKm: 15,
      name: "Skeena River",
    });
    expect(result.waters).toHaveLength(0);
  });
});

describe("sortSpeciesWatersByDistance", () => {
  it("sorts waters closest first", () => {
    const sorted = sortSpeciesWatersByDistance(
      [
        {
          waterId: skeenaRiver.id,
          waterName: skeenaRiver.name,
          waterType: "river",
          region: skeenaRiver.region,
          regionLabel: skeenaRiver.regionLabel,
          lat: skeenaRiver.lat,
          lng: skeenaRiver.lng,
          bestSeason: "",
          encounter: "High",
          tips: "",
        },
        {
          waterId: deerLake.id,
          waterName: deerLake.name,
          waterType: "lake",
          region: deerLake.region,
          regionLabel: deerLake.regionLabel,
          lat: deerLake.lat,
          lng: deerLake.lng,
          bestSeason: "",
          encounter: "High",
          tips: "",
        },
      ],
      49.24,
      -122.97,
    );
    expect(sorted[0]?.waterId).toBe(deerLake.id);
  });
});
