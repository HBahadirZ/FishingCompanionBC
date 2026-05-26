// eslint-disable-next-line @typescript-eslint/no-require-imports
const SunCalc = require("suncalc") as typeof import("suncalc");

export type SolunarPeriod = "major_active" | "near_major" | "minor_active" | "none";

export function getSolunarPeriod(at: Date, lat: number, lng: number): SolunarPeriod {
  const times = SunCalc.getTimes(at, lat, lng);
  const moon = SunCalc.getMoonTimes(at, lat, lng);

  const checkWindow = (target: Date | undefined, major: boolean) => {
    if (!target) return false;
    const diff = Math.abs(at.getTime() - target.getTime()) / 60000;
    if (major && diff <= 60) return diff <= 30 ? "major_active" : "near_major";
    if (!major && diff <= 60) return "minor_active";
    return null;
  };

  const majorChecks = [
    checkWindow(moon.overhead, true),
    checkWindow(moon.underfoot, true),
  ].filter(Boolean) as SolunarPeriod[];

  if (majorChecks.includes("major_active")) return "major_active";
  if (majorChecks.includes("near_major")) return "near_major";

  const minorChecks = [
    checkWindow(moon.rise, false),
    checkWindow(moon.set, false),
    checkWindow(times.sunrise, false),
    checkWindow(times.sunset, false),
  ].filter(Boolean) as SolunarPeriod[];

  if (minorChecks.includes("minor_active")) return "minor_active";
  return "none";
}

export function scoreSolunar(period: SolunarPeriod): number {
  const scores: Record<SolunarPeriod, number> = {
    major_active: 100,
    near_major: 70,
    minor_active: 60,
    none: 30,
  };
  return scores[period];
}
