import type { TideEvent } from "@/lib/types";

export type TidePhase =
  | "middle_incoming"
  | "first_outgoing"
  | "before_high"
  | "slack_high"
  | "mid_ebb"
  | "slack_low";

export function getTidePhaseAtTime(events: TideEvent[], at: Date): TidePhase {
  if (events.length < 2) return "slack_low";

  const sorted = [...events].sort(
    (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
  );
  const t = at.getTime();

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = new Date(sorted[i].time).getTime();
    const end = new Date(sorted[i + 1].time).getTime();
    if (t < start || t > end) continue;

    const duration = end - start;
    const elapsed = t - start;
    const progress = elapsed / duration;
    const rising = sorted[i + 1].height > sorted[i].height;

    if (rising) {
      if (progress >= 0.33 && progress <= 0.66) return "middle_incoming";
      if (progress < 0.33) return "before_high";
      return "slack_high";
    }
    if (progress <= 0.33) return "first_outgoing";
    if (progress >= 0.85) return "slack_low";
    return "mid_ebb";
  }

  return "slack_low";
}

export function getTideHeightAtTime(events: TideEvent[], at: Date): number | null {
  if (events.length < 2) return null;

  const sorted = [...events].sort(
    (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
  );
  const t = at.getTime();

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = new Date(sorted[i].time).getTime();
    const end = new Date(sorted[i + 1].time).getTime();
    if (t < start || t > end) continue;

    const progress = (t - start) / (end - start);
    return sorted[i].height + progress * (sorted[i + 1].height - sorted[i].height);
  }

  return null;
}

export function scoreTidePhase(phase: TidePhase): number {
  const scores: Record<TidePhase, number> = {
    middle_incoming: 100,
    first_outgoing: 85,
    before_high: 75,
    slack_high: 55,
    mid_ebb: 40,
    slack_low: 20,
  };
  return scores[phase];
}
