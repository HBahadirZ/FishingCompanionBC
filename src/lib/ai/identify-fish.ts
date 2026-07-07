export interface FishIdentification {
  species: string;
  count: number;
  sizeCm: number | null;
  weightG: number | null;
  confidence: number;
  notes: string;
}

const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.85;

/** Downscale an image blob to a JPEG data payload suitable for the Gemini API. */
export async function downscaleImage(
  file: Blob,
  maxPx = MAX_DIMENSION,
): Promise<{ base64: string; mimeType: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas 2D context unavailable");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  const base64 = dataUrl.split(",")[1] ?? "";
  return { base64, mimeType: "image/jpeg" };
}

/**
 * Send a catch photo to the server for Gemini identification.
 * Returns null when AI is unavailable, misconfigured, or the request fails.
 */
export async function identifyFish(
  file: Blob,
  candidateSpecies?: string[],
): Promise<FishIdentification | null> {
  try {
    const { base64, mimeType } = await downscaleImage(file);
    const res = await fetch("/api/identify-fish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageBase64: base64, mimeType, candidateSpecies }),
    });
    if (!res.ok) return null;
    return (await res.json()) as FishIdentification;
  } catch {
    return null;
  }
}
