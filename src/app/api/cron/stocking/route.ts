import { NextRequest, NextResponse } from "next/server";
import { eventMatchesBcRegion } from "@/lib/constants/region-aliases";
import { invalidateStockingCache } from "@/lib/data/load-stocking";
import {
  diffStocking,
  fetchStockingEvents,
} from "@/lib/scrapers/gofishbc";
import { sendStockingAlert } from "@/lib/email/stocking-alert";
import { kvGet, kvKeys, kvSet } from "@/lib/redis";
import type { StockingEvent, Subscription } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { events, htmlHash } = await fetchStockingEvents();
  const previous =
    (await kvGet<StockingEvent[]>("stocking:previous")) ?? [];
  const newEvents = diffStocking(previous, events);

  await kvSet("stocking:current", events);
  await kvSet("stocking:previous", events);
  await kvSet("stocking:lastUpdated", new Date().toISOString());
  await kvSet("stocking:htmlHash", htmlHash);
  invalidateStockingCache();

  if (newEvents.length > 0) {
    await sendAlertsForNewEvents(newEvents);
  }

  return NextResponse.json({
    ok: true,
    total: events.length,
    new: newEvents.length,
  });
}

async function sendAlertsForNewEvents(newEvents: StockingEvent[]) {
  const subKeys = await kvKeys("sub:*");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  for (const key of subKeys) {
    if (key.startsWith("subtoken:")) continue;
    const sub = await kvGet<Subscription>(key);
    if (!sub) continue;

    const matched = newEvents.filter((e) => {
      const regionMatch = sub.regions.some((r) =>
        eventMatchesBcRegion(e.region, r),
      );
      if (!regionMatch) return false;
      if (!sub.species.length) return true;
      return sub.species.some(
        (s) => s.toLowerCase() === e.species.toLowerCase(),
      );
    });

    if (!matched.length) continue;

    const sentKey = `sent:${matched.map((m) => m.id).join(",")}:${sub.email}`;
    const already = await kvGet(sentKey);
    if (already) continue;

    const unsubscribeUrl = `${appUrl}/api/unsubscribe?token=${encodeURIComponent(sub.token)}`;
    await sendStockingAlert(sub.email, matched, unsubscribeUrl);
    await kvSet(sentKey, "1", 60 * 60 * 24 * 30);
  }
}
