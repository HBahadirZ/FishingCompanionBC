export function scoreTemperature(celsius: number): number {
  if (celsius >= 10 && celsius <= 18) return 100;
  if (celsius > 18 && celsius <= 22) return 70;
  if (celsius >= 7 && celsius < 10) return 60;
  if (celsius > 22 && celsius <= 26) return 35;
  if (celsius < 4 || celsius > 26) return 10;
  return 50;
}
