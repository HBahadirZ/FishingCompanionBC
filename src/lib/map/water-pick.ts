import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import pointToLineDistance from "@turf/point-to-line-distance";
import { lakeDisplayName } from "@/lib/data/waters-geo";
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  MultiPolygon,
  Polygon,
} from "geojson";

const RIVER_HIT_KM = 0.08;

export function normalizeWaterProperties(
  props: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...props,
    name: lakeDisplayName(props),
    areaHa: props.areaHa ?? props.AREA_HA,
  };
}

export function enrichFromPointIndex(
  props: Record<string, unknown>,
  points: FeatureCollection | null,
): Record<string, unknown> {
  if (!points || props.lastStockedDate) return props;

  const name = String(props.name ?? "").toLowerCase();
  if (!name) return props;

  const match = points.features.find((f) => {
    const pointName = String(f.properties?.name ?? "").toLowerCase();
    return (
      pointName === name ||
      pointName.includes(name.slice(0, 6)) ||
      name.includes(pointName.slice(0, 6))
    );
  });

  if (!match?.properties) return props;
  return { ...props, ...(match.properties as Record<string, unknown>) };
}

function isLakeFeature(f: Feature): boolean {
  if (f.properties?.waterType === "river") return false;
  return f.geometry.type === "Polygon" || f.geometry.type === "MultiPolygon";
}

function isRiverFeature(f: Feature): boolean {
  if (f.properties?.waterType === "river") return true;
  return (
    f.geometry.type === "LineString" || f.geometry.type === "MultiLineString"
  );
}

export function findWaterAtPoint(
  lng: number,
  lat: number,
  polygons: FeatureCollection,
): Feature | null {
  const clickPoint = point([lng, lat]);

  let bestLake: Feature | null = null;
  let bestLakeArea = Infinity;

  for (const feature of polygons.features) {
    if (!isLakeFeature(feature)) continue;
    if (
      !booleanPointInPolygon(
        clickPoint,
        feature as Feature<Polygon | MultiPolygon>,
      )
    )
      continue;

    const area = Number(
      feature.properties?.areaHa ?? feature.properties?.AREA_HA ?? Infinity,
    );
    if (area < bestLakeArea) {
      bestLakeArea = area;
      bestLake = feature;
    }
  }

  if (bestLake) return bestLake;

  let bestRiver: Feature | null = null;
  let bestRiverDistance = RIVER_HIT_KM;

  for (const feature of polygons.features) {
    if (!isRiverFeature(feature)) continue;
    const distance = pointToLineDistance(
      clickPoint,
      feature as Feature<LineString>,
      { units: "kilometers" },
    );
    if (distance <= bestRiverDistance) {
      bestRiverDistance = distance;
      bestRiver = feature;
    }
  }

  return bestRiver;
}

export function normalizePolygonCollection(
  fc: FeatureCollection,
): FeatureCollection {
  return {
    ...fc,
    features: fc.features.map((feature) => ({
      ...feature,
      properties: normalizeWaterProperties(
        (feature.properties ?? {}) as Record<string, unknown>,
      ),
    })),
  };
}
