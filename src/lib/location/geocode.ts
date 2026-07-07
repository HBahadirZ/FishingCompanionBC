/** BC bounding box for biasing Mapbox search results. */
const BC_BBOX = "-139.06,48.30,-114.03,60.00";

export interface GeocodeResult {
  label: string;
  lng: number;
  lat: number;
  kind: "address";
}

function mapboxToken(): string | null {
  return process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? null;
}

/** Search addresses and places within BC via Mapbox forward geocoding. */
export async function searchPlaces(query: string): Promise<GeocodeResult[]> {
  const token = mapboxToken();
  const trimmed = query.trim();
  if (!token || trimmed.length < 2) return [];

  try {
    const url = new URL(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(trimmed)}.json`,
    );
    url.searchParams.set("access_token", token);
    url.searchParams.set("bbox", BC_BBOX);
    url.searchParams.set("country", "CA");
    url.searchParams.set("types", "address,poi,place,locality,neighborhood");
    url.searchParams.set("limit", "6");

    const res = await fetch(url.toString());
    if (!res.ok) return [];

    const data = (await res.json()) as {
      features?: Array<{
        text?: string;
        place_name?: string;
        center?: [number, number];
      }>;
    };

    return (data.features ?? [])
      .filter((f) => f.center?.length === 2)
      .map((f) => ({
        label: f.text ?? f.place_name?.split(",")[0] ?? "Location",
        lng: f.center![0],
        lat: f.center![1],
        kind: "address" as const,
      }));
  } catch {
    return [];
  }
}

/** Resolve a short place label from coordinates via Mapbox reverse geocoding. */
export async function reverseGeocodePlace(
  lng: number,
  lat: number,
): Promise<string | null> {
  const token = mapboxToken();
  if (!token) return null;

  try {
    const url = new URL(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json`,
    );
    url.searchParams.set("access_token", token);
    url.searchParams.set(
      "types",
      "poi,address,place,locality,natural_feature,district",
    );
    url.searchParams.set("limit", "1");

    const res = await fetch(url.toString());
    if (!res.ok) return null;

    const data = (await res.json()) as {
      features?: Array<{ text?: string; place_name?: string }>;
    };
    const feature = data.features?.[0];
    if (!feature) return null;
    return feature.text ?? feature.place_name?.split(",")[0] ?? null;
  } catch {
    return null;
  }
}
