import { describe, expect, it, vi } from 'vitest';
import { createResponseCache, hashKey } from '../ai/responseCache.ts';

describe('response cache', () => {
  it('computes once for identical input and reuses the cached value', async () => {
    const cache = createResponseCache<string>({ max: 10, ttlMs: 1000 });
    const fn = vi.fn(async () => ({ value: 'answer', cache: true }));
    const key = hashKey('q', { a: 1 });
    expect(await cache.getOrCompute(key, fn)).toBe('answer');
    expect(await cache.getOrCompute(key, fn)).toBe('answer');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('does not cache results flagged as non-cacheable (e.g. fallbacks after an AI error)', async () => {
    const cache = createResponseCache<string>({ max: 10, ttlMs: 1000 });
    const fn = vi.fn(async () => ({ value: 'fallback', cache: false }));
    await cache.getOrCompute('k', fn);
    await cache.getOrCompute('k', fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('evicts the least recently used entry beyond max', async () => {
    const cache = createResponseCache<string>({ max: 2, ttlMs: 1000 });
    const mk = (v: string) => async () => ({ value: v, cache: true });
    await cache.getOrCompute('a', mk('A'));
    await cache.getOrCompute('b', mk('B'));
    await cache.getOrCompute('a', mk('A2'));
    await cache.getOrCompute('c', mk('C'));
    expect(cache.size()).toBe(2);
    const refetch = vi.fn(mk('B2'));
    expect(await cache.getOrCompute('b', refetch)).toBe('B2');
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('expires entries after ttlMs', async () => {
    let now = 0;
    const cache = createResponseCache<string>({ max: 10, ttlMs: 100, now: () => now });
    const fn = vi.fn(async () => ({ value: 'x', cache: true }));
    await cache.getOrCompute('k', fn);
    now = 99;
    await cache.getOrCompute('k', fn);
    expect(fn).toHaveBeenCalledTimes(1);
    now = 101;
    await cache.getOrCompute('k', fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('hashKey is a stable sha-256 hex digest that differs per input', () => {
    expect(hashKey('a', 1)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashKey('a', 1)).toBe(hashKey('a', 1));
    expect(hashKey('a', 1)).not.toBe(hashKey('a', 2));
  });
});
