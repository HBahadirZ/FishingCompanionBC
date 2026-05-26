export type PressureTrend =
  | "rising"
  | "steady_high"
  | "rapidly_falling"
  | "slowly_falling"
  | "stable_low"
  | "rapidly_rising";

export function classifyPressureTrend(
  current: number,
  previous: number,
  hoursBetween = 3,
): PressureTrend {
  const delta = current - previous;
  const rate = delta / hoursBetween;

  if (current < 1005 && Math.abs(rate) < 0.5) return "stable_low";
  if (rate > 1.5) return "rapidly_rising";
  if (rate > 0.5) return "rising";
  if (rate < -2) return "rapidly_falling";
  if (rate < -0.5) return "slowly_falling";
  if (current >= 1013) return "steady_high";
  return "slowly_falling";
}

export function scorePressure(trend: PressureTrend): number {
  const scores: Record<PressureTrend, number> = {
    rising: 85,
    steady_high: 80,
    rapidly_falling: 75,
    slowly_falling: 50,
    stable_low: 25,
    rapidly_rising: 40,
  };
  return scores[trend];
}
