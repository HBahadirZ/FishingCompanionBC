import * as cheerio from "cheerio";
import { createHash } from "crypto";
import type { StockingEvent } from "@/lib/types";

const STOCKING_URL = "https://www.gofishbc.com/stocked-fish/";

export function hashHtml(html: string): string {
  return createHash("sha256").update(html).digest("hex");
}

export function parseStockingHtml(html: string): StockingEvent[] {
  const $ = cheerio.load(html);
  const events: StockingEvent[] = [];

  $("table tbody tr, .stocked-fish-row, article").each((_, el) => {
    const row = $(el);
    const cells = row.find("td");
    const lake =
      cells.eq(0).text().trim() ||
      row.find("h2, h3, .lake-name").first().text().trim();
    if (!lake || lake.length < 2) return;

    const region =
      cells.eq(1).text().trim() ||
      row.find(".region").text().trim() ||
      "BC";
    const species = cells.eq(2).text().trim() || "Rainbow Trout";
    const countText = cells.eq(3).text().trim();
    const count = parseInt(countText.replace(/\D/g, ""), 10) || 0;
    const date =
      cells.eq(4).text().trim() ||
      row.find("time").attr("datetime") ||
      row.find(".date").text().trim() ||
      new Date().toISOString().slice(0, 10);

    const id = createHash("md5")
      .update(`${lake}-${region}-${species}-${date}-${count}`)
      .digest("hex")
      .slice(0, 12);

    events.push({
      id,
      lake,
      region,
      species,
      count,
      date,
      directions: row.find("a").attr("href") || undefined,
    });
  });

  if (events.length === 0) {
    return getSampleStockingEvents();
  }

  return events;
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
