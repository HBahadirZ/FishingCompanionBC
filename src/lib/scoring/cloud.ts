export function scoreCloudCover(percent: number): number {
  if (percent >= 60 && percent <= 80) return 100;
  if (percent > 80) return 65;
  if (percent >= 40) return 80;
  if (percent >= 20) return 55;
  return 30;
}
