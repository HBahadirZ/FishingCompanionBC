import {
  computeCompositeScore,
  computeFactorScores,
  type CompositeInput,
} from "./composite";
import { getSolunarPeriod } from "./solunar";
import type { TideEvent } from "@/lib/types";

export interface HourlyScore {
  hour: string;
  score: number;
}

export function computeHourlyTimeline(
  base: {
    pressureMslPrevious: number;
    hours: Array<{
      time: string;
      pressureMsl: number;
      cloudCover: number;
      windSpeedKmh: number;
      temperatureC: number;
    }>;
    lat: number;
    lng: number;
    tideEvents?: TideEvent[];
    isInland?: boolean;
  },
): HourlyScore[] {
  const prevPressure = base.pressureMslPrevious;
  return base.hours.map((h, i) => {
    const at = new Date(h.time);
    const solunar = getSolunarPeriod(at, base.lat, base.lng);
    const pressurePrev =
      i > 0 ? base.hours[i - 1].pressureMsl : prevPressure;
    const factors = computeFactorScores({
      pressureMsl: h.pressureMsl,
      pressureMslPrevious: pressurePrev,
      cloudCover: h.cloudCover,
      windSpeedKmh: h.windSpeedKmh,
      temperatureC: h.temperatureC,
      solunar,
      tideEvents: base.tideEvents,
      at,
      isInland: base.isInland,
    });
    return { hour: h.time, score: computeCompositeScore(factors) };
  });
}

export function findBestWindow(hourly: HourlyScore[]): { start: string; end: string; score: number } | null {
  if (!hourly.length) return null;
  let best = hourly[0];
  for (const h of hourly) {
    if (h.score > best.score) best = h;
  }
  const idx = hourly.indexOf(best);
  const start = hourly[Math.max(0, idx - 1)];
  const end = hourly[Math.min(hourly.length - 1, idx + 1)];
  return { start: start.hour, end: end.hour, score: best.score };
}
