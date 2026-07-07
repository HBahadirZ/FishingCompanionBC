import { NextRequest, NextResponse } from "next/server";
import { filterFishGuideByLocation } from "@/lib/data/fish-guide-query";
import { loadFishGuide } from "@/lib/data/load-fish-guide";

const DEFAULT_RADIUS_KM = 50;

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get("lat"));
  const lng = Number(req.nextUrl.searchParams.get("lng"));

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: "lat and lng query parameters are required" },
      { status: 400 },
    );
  }

  const radiusParam = req.nextUrl.searchParams.get("radiusKm");
  const radiusKm = radiusParam
    ? Number(radiusParam)
    : DEFAULT_RADIUS_KM;

  if (!Number.isFinite(radiusKm) || radiusKm <= 0) {
    return NextResponse.json(
      { error: "radiusKm must be a positive number" },
      { status: 400 },
    );
  }

  const name = req.nextUrl.searchParams.get("name") ?? undefined;
  const data = await loadFishGuide();
  const result = filterFishGuideByLocation(data, {
    lat,
    lng,
    radiusKm,
    name,
  });

  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=3600" },
  });
}
