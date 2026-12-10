import { createHash } from 'node:crypto';

export interface CacheOptions {
  max?: number;
  ttlMs?: number;
  now?: () => number;
}

export function hashKey(...parts: unknown[]): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

export function createResponseCache<T>({ max = 200, ttlMs = 5 * 60_000, now = Date.now }: CacheOptions = {}) {
  const entries = new Map<string, { value: T; expiresAt: number }>();

  return {
    size: () => entries.size,

    async getOrCompute(key: string, fn: () => Promise<{ value: T; cache: boolean }>): Promise<T> {
      const hit = entries.get(key);
      if (hit && hit.expiresAt > now()) {
        entries.delete(key);
        entries.set(key, hit);
        return hit.value;
      }
      entries.delete(key);

      const { value, cache } = await fn();
      if (cache) {
        entries.set(key, { value, expiresAt: now() + ttlMs });
        while (entries.size > max) {
          const oldest = entries.keys().next().value;
          if (oldest === undefined) break;
          entries.delete(oldest);
        }
      }
      return value;
    },
  };
}
