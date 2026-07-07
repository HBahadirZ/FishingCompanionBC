import { NextRequest, NextResponse } from "next/server";
import { verifyUnsubscribeToken } from "@/lib/auth/tokens";
import { kvDel, kvGet } from "@/lib/redis";

export async function DELETE(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return NextResponse.json({ error: "Invalid token" }, { status: 400 });
  }

  await kvDel(`sub:${email.toLowerCase()}`);
  await kvDel(`subtoken:${token}`);

  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return new NextResponse("Missing unsubscribe token", { status: 400 });
  }

  const email = verifyUnsubscribeToken(token);
  if (!email) {
    return new NextResponse("Invalid or expired link", { status: 400 });
  }

  await kvDel(`sub:${email.toLowerCase()}`);

  const html = `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:2rem;background:#f6f7fa;color:#0f4862">
    <h1>Unsubscribed</h1>
    <p>${email} will no longer receive stocking alerts.</p>
    <p><a href="/" style="color:#0f4862">Back to FishBC</a></p>
  </body></html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html" },
  });
}
