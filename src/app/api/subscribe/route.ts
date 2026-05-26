import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateUnsubscribeToken } from "@/lib/auth/tokens";
import { kvSet } from "@/lib/redis";
import type { Subscription } from "@/lib/types";

const schema = z.object({
  email: z.string().email(),
  regions: z.array(z.string()).min(1),
  species: z.array(z.string()).optional().default([]),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, regions, species } = parsed.data;
  const token = generateUnsubscribeToken(email);
  const sub: Subscription = {
    email,
    regions,
    species: species ?? [],
    token,
    createdAt: new Date().toISOString(),
  };

  await kvSet(`sub:${email.toLowerCase()}`, sub);

  return NextResponse.json({ ok: true, message: "Subscribed successfully" });
}
