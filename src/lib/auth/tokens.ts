import { createHmac, randomBytes, timingSafeEqual } from "crypto";

export function generateUnsubscribeToken(email: string): string {
  const secret = process.env.UNSUBSCRIBE_SIGNING_SECRET ?? "dev-secret-change-me";
  const nonce = randomBytes(16).toString("hex");
  const payload = `${email}:${nonce}`;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function verifyUnsubscribeToken(token: string): string | null {
  try {
    const secret = process.env.UNSUBSCRIBE_SIGNING_SECRET ?? "dev-secret-change-me";
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const lastColon = decoded.lastIndexOf(":");
    if (lastColon === -1) return null;
    const payload = decoded.slice(0, lastColon);
    const sig = decoded.slice(lastColon + 1);
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const email = payload.split(":")[0];
    return email ?? null;
  } catch {
    return null;
  }
}
