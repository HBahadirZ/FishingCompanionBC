import { NextRequest, NextResponse } from "next/server";
import { eventMatchesBcRegion } from "@/lib/constants/region-aliases";
import {
  getLastStockingByLake,
  loadStockingEvents,
} from "@/lib/data/load-stocking";
import { kvGet } from "@/lib/redis";
import type { StockingResponse } from "@/lib/types";

const KV_META = "stocking:lastUpdated";
const DEFAULT_LIMIT = 400;
const DEFAULT_DAYS = 120;

function filterEventsForList(
  events: Awaited<ReturnType<typeof loadStockingEvents>>,
  opts: { region?: string | null; limit: number; days: number },
) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - opts.days);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  let filtered = events.filter((e) => e.date >= cutoffStr);

  if (opts.region && opts.region !== "All") {
    filtered = filtered.filter((e) =>
      eventMatchesBcRegion(e.region, opts.region!),
    );
  }

  filtered.sort((a, b) => b.date.localeCompare(a.date));
  return filtered.slice(0, opts.limit);
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const summaryOnly = searchParams.get("summary") === "1";
  const region = searchParams.get("region");
  const limit = Math.min(
    2000,
    Math.max(1, Number(searchParams.get("limit") ?? DEFAULT_LIMIT)),
  );
  const days = Math.min(
    365,
    Math.max(7, Number(searchParams.get("days") ?? DEFAULT_DAYS)),
  );

  const lastUpdated =
    (await kvGet<string>(KV_META)) ?? new Date().toISOString();

  const allEvents = await loadStockingEvents();
  const lastByLake = Object.fromEntries(await getLastStockingByLake());

  if (summaryOnly) {
    return NextResponse.json(
      { lastUpdated, lastByLake, total: allEvents.length },
      {
        headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
      },
    );
  }

  const events = filterEventsForList(allEvents, { region, limit, days });

  const body: StockingResponse = {
    events,
    lastUpdated,
    lastByLake,
    total: allEvents.length,
  };

  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
