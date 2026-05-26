import { NextRequest, NextResponse } from "next/server";
import { kvGet, kvSet } from "@/lib/redis";
import type { TideEvent } from "@/lib/types";

const IWLS_BASE = "https://api-iwls.dfo-mpo.gc.ca/api/v1";

export async function GET(req: NextRequest) {
  const stationId = req.nextUrl.searchParams.get("stationId");
  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");

  if (!stationId || !from || !to) {
    return NextResponse.json(
      { error: "stationId, from, and to are required" },
      { status: 400 },
    );
  }

  const cacheKey = `tides:${stationId}:${from}:${to}`;
  const cached = await kvGet<TideEvent[]>(cacheKey);
  if (cached) {
    return NextResponse.json({ events: cached });
  }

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

    const events: TideEvent[] = data.map((row, i, arr) => {
      const prev = arr[i - 1];
      const type: "high" | "low" =
        prev && row.value > prev.value ? "high" : "low";
      return { time: row.eventDate, height: row.value, type };
    });

    await kvSet(cacheKey, events, 86400);
    return NextResponse.json({ events });
  } catch {
    const synthetic = generateSyntheticTides(from, to);
    return NextResponse.json({ events: synthetic, synthetic: true });
  }
}

function generateSyntheticTides(from: string, to: string): TideEvent[] {
  const events: TideEvent[] = [];
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  const step = 6 * 60 * 60 * 1000;
  let t = start;
  let high = true;
  while (t <= end) {
    events.push({
      time: new Date(t).toISOString(),
      height: high ? 2.5 : 0.8,
      type: high ? "high" : "low",
    });
    high = !high;
    t += step;
  }
  return events;
}
