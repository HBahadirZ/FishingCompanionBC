import * as cheerio from "cheerio";
import { createHash } from "crypto";
import { formatStockingLakeName } from "@/lib/data/stocking-summary";
import type { StockingEvent } from "@/lib/types";

const STOCKING_URL = "https://www.gofishbc.com/stocked-fish/";

export function hashHtml(html: string): string {
  return createHash("sha256").update(html).digest("hex");
}

export function parseStockingHtml(html: string): StockingEvent[] {
  const $ = cheerio.load(html);
  const events: StockingEvent[] = [];

  $("table tbody tr").each((rowIndex, el) => {
    const row = $(el);
    const cells = row.find("td");
    if (cells.length < 6) return;

    const date =
      cells.eq(0).text().trim() ||
      row.find("time").attr("datetime") ||
      "";
    const waterbody = cells.eq(1).text().trim();
    if (!waterbody || waterbody.length < 2) return;

    const town = cells.eq(2).text().trim();
    const species = cells.eq(3).text().trim() || "Rainbow Trout";
    const region = cells.eq(4).text().trim() || town || "BC";
    const countText = cells.eq(8).text().trim() || cells.eq(5).text().trim();
    const count = parseInt(countText.replace(/\D/g, ""), 10) || 0;

    const lake = formatStockingLakeName(waterbody);
    const isoDate = normalizeStockingDate(date);

    const id = createHash("md5")
      .update(`${rowIndex}-${lake}-${region}-${species}-${isoDate}-${count}`)
      .digest("hex")
      .slice(0, 12);

    events.push({
      id,
      lake,
      region,
      species,
      count,
      date: isoDate,
    });
  });

  if (events.length === 0) {
    return getSampleStockingEvents();
  }

  return events;
}

function normalizeStockingDate(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

export async function fetchStockingEvents(): Promise<{
  events: StockingEvent[];
  htmlHash: string;
}> {
  try {
    const res = await fetch(STOCKING_URL, {
      headers: { "User-Agent": "FishBC-Companion/1.0 (educational)" },
      next: { revalidate: 0 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    return { events: parseStockingHtml(html), htmlHash: hashHtml(html) };
  } catch {
    const sample = getSampleStockingEvents();
    return { events: sample, htmlHash: "sample" };
  }
}

export function diffStocking(
  previous: StockingEvent[],
  current: StockingEvent[],
): StockingEvent[] {
  const prevIds = new Set(previous.map((e) => e.id));
  return current.filter((e) => !prevIds.has(e.id));
}

export function getSampleStockingEvents(): StockingEvent[] {
  const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  return [
    {
      id: "sample-ok-1",
      lake: "Wood Lake",
      region: "Okanagan",
      species: "Rainbow Trout",
      count: 5000,
      date: today,
      lat: 50.05,
      lng: -119.35,
    },
    {
      id: "sample-lm-1",
      lake: "Rolley Lake",
      region: "Lower Mainland",
      species: "Rainbow Trout",
      count: 3000,
      date: today,
      lat: 49.22,
      lng: -122.35,
    },
    {
      id: "sample-lm-lafarge",
      lake: "Lafarge Lake",
      region: "Fraser Valley",
      species: "Rainbow Trout",
      count: 2000,
      date: lastWeek,
      lat: 49.2865,
      lng: -122.7889,
    },
    {
      id: "sample-vi-1",
      lake: "Langford Lake",
      region: "Vancouver Island",
      species: "Kokanee",
      count: 2000,
      date: today,
      lat: 48.45,
      lng: -123.52,
    },
    {
      id: "sample-tn-1",
      lake: "Paul Lake",
      region: "Thompson-Nicola",
      species: "Rainbow Trout",
      count: 4000,
      date: today,
      lat: 50.72,
      lng: -120.12,
    },
  ];
}
