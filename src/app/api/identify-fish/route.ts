import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { STOCKING_SPECIES } from "@/lib/constants/species";

export const runtime = "nodejs";

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const requestSchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.string().min(1),
  candidateSpecies: z.array(z.string()).optional(),
});

const identificationSchema = z.object({
  species: z.string(),
  count: z.number().int().nonnegative(),
  sizeCm: z.number().nullable(),
  weightG: z.number().nullable(),
  confidence: z.number().min(0).max(1),
  notes: z.string(),
});

export type FishIdentificationResult = z.infer<typeof identificationSchema>;

const responseSchema = {
  type: "object",
  properties: {
    species: { type: "string" },
    count: { type: "integer" },
    sizeCm: { type: "number", nullable: true },
    weightG: { type: "number", nullable: true },
    confidence: { type: "number" },
    notes: { type: "string" },
  },
  required: ["species", "count", "sizeCm", "weightG", "confidence", "notes"],
} as const;

function buildPrompt(candidateSpecies: string[]): string {
  const preferred = candidateSpecies.length > 0 ? candidateSpecies : [...STOCKING_SPECIES];
  return [
    "You are an expert fisheries biologist for British Columbia, Canada.",
    "Identify the primary fish in this photo and estimate its measurements.",
    "",
    "Rules:",
    "- Focus on the single most prominent fish. Set `count` to how many fish of that species are visible.",
    `- Prefer these species names when they match: ${preferred.join(", ")}. If none match, use the correct common name as free text.`,
    "- `sizeCm` is your best estimate of the fish length in centimeters. Use any visible reference (hand, rod, ruler, lure) for scale. Use null only if you truly cannot estimate.",
    "- `weightG` is your best estimate of weight in grams, or null if not estimable.",
    "- `confidence` is 0 to 1 for the species identification.",
    "- `notes` is a short (max ~120 chars) observation (e.g. coloration, condition, scale cues).",
    "- If there is no fish in the image, return species \"Unknown\", count 0, null measurements, confidence 0.",
  ].join("\n");
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  }

  let parsed;
  try {
    parsed = requestSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const prompt = buildPrompt(parsed.candidateSpecies ?? []);

  let geminiRes: Response;
  try {
    geminiRes = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: parsed.mimeType,
                  data: parsed.imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.2,
        },
      }),
    });
  } catch {
    return NextResponse.json({ error: "AI request failed" }, { status: 502 });
  }

  if (!geminiRes.ok) {
    return NextResponse.json(
      { error: "AI request failed" },
      { status: geminiRes.status === 429 ? 429 : 502 },
    );
  }

  let text: string | undefined;
  try {
    const data = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  } catch {
    return NextResponse.json({ error: "Invalid AI response" }, { status: 502 });
  }

  if (!text) {
    return NextResponse.json({ error: "Empty AI response" }, { status: 502 });
  }

  try {
    const result = identificationSchema.parse(JSON.parse(text));
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Could not parse AI result" }, { status: 502 });
  }
}
