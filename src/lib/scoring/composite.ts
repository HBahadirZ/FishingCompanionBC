import { scoreCloudCover } from "./cloud";
import { classifyPressureTrend, scorePressure } from "./pressure";
import { scoreSolunar, type SolunarPeriod } from "./solunar";
import { getTidePhaseAtTime, scoreTidePhase } from "./tide";
import { scoreTemperature } from "./temperature";
import { scoreWind } from "./wind";
import type { TideEvent } from "@/lib/types";

export interface FactorScores {
  pressure: number;
  tide: number | null;
  cloud: number;
  wind: number;
  temperature: number;
  solunar: number;
}

export interface CompositeInput {
  pressureMsl: number;
  pressureMslPrevious: number;
  cloudCover: number;
  windSpeedKmh: number;
  temperatureC: number;
  solunar: SolunarPeriod;
  tideEvents?: TideEvent[];
  at?: Date;
  isInland?: boolean;
}

const WEIGHTS = {
  pressure: 0.25,
  tide: 0.2,
  cloud: 0.15,
  wind: 0.15,
  temperature: 0.15,
  solunar: 0.1,
};

export function computeFactorScores(input: CompositeInput): FactorScores {
  const trend = classifyPressureTrend(input.pressureMsl, input.pressureMslPrevious);
  const at = input.at ?? new Date();

  let tideScore: number | null = null;
  if (!input.isInland && input.tideEvents?.length) {
    const phase = getTidePhaseAtTime(input.tideEvents, at);
    tideScore = scoreTidePhase(phase);
  }

  return {
    pressure: scorePressure(trend),
    tide: tideScore,
    cloud: scoreCloudCover(input.cloudCover),
    wind: scoreWind(input.windSpeedKmh),
    temperature: scoreTemperature(input.temperatureC),
    solunar: scoreSolunar(input.solunar),
  };
}

export function computeCompositeScore(factors: FactorScores): number {
  let wPressure = WEIGHTS.pressure;
  let wTide = WEIGHTS.tide;
  let wTemp = WEIGHTS.temperature;

  if (factors.tide === null) {
    wPressure += 0.1;
    wTemp += 0.1;
    wTide = 0;
  }

  const total =
    factors.pressure * wPressure +
    (factors.tide ?? 0) * wTide +
    factors.cloud * WEIGHTS.cloud +
    factors.wind * WEIGHTS.wind +
    factors.temperature * wTemp +
    factors.solunar * WEIGHTS.solunar;

  return Math.round(Math.min(100, Math.max(0, total)));
}

export function scoreLabel(score: number): string {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Good";
  if (score >= 40) return "Fair";
  if (score >= 20) return "Poor";
  return "Stay Home";
}

export function scoreColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#14b8a6";
  if (score >= 40) return "#f59e0b";
  if (score >= 20) return "#f97316";
  return "#ef4444";
}
