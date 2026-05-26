import { NextRequest, NextResponse } from "next/server";
import { loadRegulationZones } from "@/lib/data/load-static";
import type { FeatureCollection } from "geojson";

export async function GET(req: NextRequest) {
  const region = req.nextUrl.searchParams.get("region");
  const bbox = req.nextUrl.searchParams.get("bbox");

  let fc: FeatureCollection = await loadRegulationZones();

  if (region) {
    fc = {
      ...fc,
      features: fc.features.filter(
        (f) =>
          String(f.properties?.region ?? "")
            .toLowerCase()
            .includes(region.toLowerCase()),
      ),
    };
  }

  if (bbox) {
    const [minLng, minLat, maxLng, maxLat] = bbox.split(",").map(Number);
    if ([minLng, minLat, maxLng, maxLat].every((n) => !Number.isNaN(n))) {
      fc = {
        ...fc,
        features: fc.features.filter((f) => {
          const coords = f.geometry;
          if (!coords || coords.type !== "Polygon") return true;
          const ring = coords.coordinates[0]?.[0];
          if (!ring) return true;
          const [lng, lat] = ring;
          return lng >= minLng && lng <= maxLng && lat >= minLat && lat <= maxLat;
        }),
      };
    }
  }

  return NextResponse.json(fc, {
    headers: { "Cache-Control": "public, s-maxage=86400" },
  });
}
