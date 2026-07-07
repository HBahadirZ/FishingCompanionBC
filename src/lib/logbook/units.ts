const CM_PER_FT = 30.48;
const G_PER_LB = 453.59237;
const G_PER_KG = 1000;

export type MeasurementUnits = "imperial" | "metric";

export function cmToFt(cm: number): number {
  return cm / CM_PER_FT;
}

export function ftToCm(ft: number): number {
  return ft * CM_PER_FT;
}

export function gToLb(g: number): number {
  return g / G_PER_LB;
}

export function lbToG(lb: number): number {
  return lb * G_PER_LB;
}

export function gToKg(g: number): number {
  return g / G_PER_KG;
}

export function kgToG(kg: number): number {
  return kg * G_PER_KG;
}

export function formatLengthFt(cm: number): string {
  return `${cmToFt(cm).toFixed(1)} ft`;
}

export function formatWeightLb(g: number): string {
  return `${gToLb(g).toFixed(1)} lb`;
}

export function formatLengthCm(cm: number): string {
  return `${cm.toFixed(1)} cm`;
}

export function formatWeightKg(g: number): string {
  return `${gToKg(g).toFixed(2)} kg`;
}

export function formatLength(cm: number, units: MeasurementUnits): string {
  return units === "imperial" ? formatLengthFt(cm) : formatLengthCm(cm);
}

export function formatWeight(g: number, units: MeasurementUnits): string {
  return units === "imperial" ? formatWeightLb(g) : formatWeightKg(g);
}

export function lengthUnitLabel(units: MeasurementUnits): string {
  return units === "imperial" ? "ft" : "cm";
}

export function weightUnitLabel(units: MeasurementUnits): string {
  return units === "imperial" ? "lb" : "kg";
}

export function lengthInputValue(
  sizeCm: number | undefined,
  units: MeasurementUnits,
): string {
  if (sizeCm == null) return "";
  return units === "imperial"
    ? cmToFt(sizeCm).toFixed(1)
    : sizeCm.toFixed(1);
}

export function weightInputValue(
  weightG: number | undefined,
  units: MeasurementUnits,
): string {
  if (weightG == null) return "";
  return units === "imperial"
    ? gToLb(weightG).toFixed(1)
    : gToKg(weightG).toFixed(2);
}

export function parseLengthInput(
  value: string,
  units: MeasurementUnits,
): number | undefined {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return undefined;
  return units === "imperial" ? ftToCm(n) : n;
}

export function parseWeightInput(
  value: string,
  units: MeasurementUnits,
): number | undefined {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return undefined;
  return units === "imperial" ? lbToG(n) : kgToG(n);
}
