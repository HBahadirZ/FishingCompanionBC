export function scoreWind(speedKmh: number, _onshore = true): number {
  if (speedKmh > 35) return 0;
  if (speedKmh >= 8 && speedKmh <= 20) return 100;
  if (speedKmh < 8) return 60;
  if (speedKmh <= 30) return 55;
  return 0;
}
