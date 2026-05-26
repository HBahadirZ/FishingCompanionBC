export const BC_REGIONS = [
  "Cariboo",
  "Kootenay",
  "Lower Mainland",
  "Omineca",
  "Skeena",
  "Thompson-Nicola",
  "Vancouver Island",
  "Okanagan",
] as const;

export type BCRegion = (typeof BC_REGIONS)[number];

export const BC_CENTER: [number, number] = [-125.0, 54.0];
export const BC_DEFAULT_ZOOM = 5;
