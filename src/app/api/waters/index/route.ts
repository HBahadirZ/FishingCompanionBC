import { NextResponse } from "next/server";
import { loadWatersIndex } from "@/lib/data/load-static";

export async function GET() {
  const index = await loadWatersIndex();
  return NextResponse.json(index, {
    headers: { "Cache-Control": "public, s-maxage=86400" },
  });
}
