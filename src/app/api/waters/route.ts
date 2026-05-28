import { NextRequest, NextResponse } from "next/server";
import {
  bboxFromString,
  filterPolygonsByBbox,
  indexToPointGeojson,
  lakesToPointGeojson,
  mergeSamplePoints,
} from "@/lib/data/waters-geo";
import {
  loadLakesGeojson,
  loadRiversGeojson,
  loadWatersIndex,
} from "@/lib/data/load-static";
import { getLastStockingByLake } from "@/lib/data/load-stocking";
import {
  applyCuratedLakeCorrections,
  getSampleWatersIndex,
} from "@/lib/data/sample-waters";
import { enrichWaterPointsWithStocking } from "@/lib/data/stocking-summary";
import type { Feature, FeatureCollection } from "geojson";

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? "points";
  const bboxParam = req.nextUrl.searchParams.get("bbox");
  const bbox = bboxFromString(bboxParam);

  if (type === "polygons") {
    const lakes = await loadLakesGeojson();
    const minArea = Number(req.nextUrl.searchParams.get("minArea") ?? "5");
    let fc: FeatureCollection = lakes;

    if (bbox) {
      fc = filterPolygonsByBbox(lakes, bbox, minArea);
    } else {
      fc = {
        type: "FeatureCollection",
        features: lakes.features.filter(
          (f) => Number(f.properties?.areaHa ?? 0) >= minArea,
        ),
      };
    }

    const rivers = await loadRiversGeojson();
    const features: Feature[] = [
      ...fc.features.map((f) => ({
        ...f,
        properties: { ...f.properties, waterType: "lake" },
      })),
      ...rivers.features.map((f) => ({
        ...f,
        properties: { ...f.properties, waterType: "river" },
      })),
    ];

    return NextResponse.json(
      { type: "FeatureCollection", features },
      { headers: { "Cache-Control": "public, s-maxage=86400" } },
    );
  }

  const index = await loadWatersIndex();
  const minArea = Number(req.nextUrl.searchParams.get("minArea") ?? "3");

  const correctedIndex = applyCuratedLakeCorrections(index);
  let points = indexToPointGeojson(correctedIndex, minArea);
  if (points.features.length < 20) {
    const lakes = await loadLakesGeojson();
    points = lakesToPointGeojson(lakes, minArea);
  }
  if (points.features.length === 0) {
    points = indexToPointGeojson(getSampleWatersIndex(), 0);
  }
  points = mergeSamplePoints(points, getSampleWatersIndex());

  const lastByLake = await getLastStockingByLake();
  points = enrichWaterPointsWithStocking(points, lastByLake);

  if (bbox) {
    const [minLng, minLat, maxLng, maxLat] = bbox;
    points = {
      type: "FeatureCollection",
      features: points.features.filter((f) => {
        if (f.geometry.type !== "Point") return false;
        const [lng, lat] = f.geometry.coordinates;
        return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
      }),
    };
  }

  return NextResponse.json(points, {
    headers: { "Cache-Control": "public, s-maxage=86400" },
  });
}
