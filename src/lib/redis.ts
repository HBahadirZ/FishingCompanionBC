import { Redis } from "@upstash/redis";

let redis: Redis | null = null;

export function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  if (!redis) {
    redis = new Redis({ url, token });
  }
  return redis;
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const r = getRedis();
  if (!r) return null;
  return r.get<T>(key);
}

export async function kvSet(key: string, value: unknown, exSeconds?: number) {
  const r = getRedis();
  if (!r) return;
  if (exSeconds) {
    await r.set(key, value, { ex: exSeconds });
  } else {
    await r.set(key, value);
  }
}

export async function kvDel(key: string) {
  const r = getRedis();
  if (!r) return;
  await r.del(key);
}

export async function kvKeys(pattern: string): Promise<string[]> {
  const r = getRedis();
  if (!r) return [];
  return r.keys(pattern);
}
