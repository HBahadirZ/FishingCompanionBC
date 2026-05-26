import { NextRequest, NextResponse } from "next/server";
import { kvGet } from "@/lib/redis";
import { loadStockingFallback } from "@/lib/data/load-static";
import type { StockingEvent, StockingResponse } from "@/lib/types";

const KV_KEY = "stocking:current";
const KV_META = "stocking:lastUpdated";

export async function GET(req: NextRequest) {
  const region = req.nextUrl.searchParams.get("region");

  let events: StockingEvent[] =
    (await kvGet<StockingEvent[]>(KV_KEY)) ?? (await loadStockingFallback());
  let lastUpdated =
    (await kvGet<string>(KV_META)) ?? new Date().toISOString();

  if (region && region !== "All") {
    events = events.filter(
      (e) => e.region.toLowerCase() === region.toLowerCase(),
    );
  }

  const body: StockingResponse = { events, lastUpdated };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
