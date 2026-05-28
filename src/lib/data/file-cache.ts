/** In-memory cache for large static JSON reads (survives across requests in dev/prod). */
const cache = new Map<string, unknown>();
const inflight = new Map<string, Promise<unknown>>();

export async function cachedLoad<T>(
  key: string,
  loader: () => Promise<T>,
): Promise<T> {
  const hit = cache.get(key);
  if (hit !== undefined) return hit as T;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = loader().then((value) => {
    cache.set(key, value);
    inflight.delete(key);
    return value;
  });
  inflight.set(key, promise);
  return promise;
}

export function clearCachedLoad(key: string) {
  cache.delete(key);
  inflight.delete(key);
}
