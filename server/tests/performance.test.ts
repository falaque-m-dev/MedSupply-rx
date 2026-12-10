import http from 'node:http';
import { AddressInfo } from 'node:net';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../app.ts';
import { SupplyStateStore } from '../engine/stateStore.ts';

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

function time(fn: () => void, runs: number): number {
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  return median(samples);
}

describe('engine performance budget', () => {
  it('computes a full cold snapshot in under 50 ms (median)', () => {
    expect(time(() => new SupplyStateStore().getSnapshot(), 30)).toBeLessThan(50);
  });

  it('recomputes after a mutation in under 50 ms (median)', () => {
    const store = new SupplyStateStore();
    expect(
      time(() => {
        store.toggleScenario('dengue_cluster');
        store.getSnapshot();
      }, 30)
    ).toBeLessThan(50);
  });

  it('serves repeated reads from the cache in under 5 ms (median)', () => {
    const store = new SupplyStateStore();
    store.getSnapshot();
    expect(time(() => store.getSnapshot(), 200)).toBeLessThan(5);
  });
});

function rawGet(url: string, acceptEncoding: string): Promise<{ encoding: string | undefined; body: Buffer }> {
  return new Promise((resolve, reject) => {
    http
      .get(url, { headers: { 'Accept-Encoding': acceptEncoding } }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({ encoding: res.headers['content-encoding'] as string | undefined, body: Buffer.concat(chunks) })
        );
      })
      .on('error', reject);
  });
}

describe('response compression', () => {
  it('gzips the snapshot and cuts the payload by more than 80%', async () => {
    const server = createApiApp().listen(0);
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/network/snapshot`;
    try {
      const plain = await rawGet(url, 'identity');
      expect(plain.encoding).toBeUndefined();

      const zipped = await rawGet(url, 'gzip');
      expect(zipped.encoding).toBe('gzip');
      expect(zipped.body.length).toBeLessThan(plain.body.length * 0.2);
      expect(JSON.parse(gunzipSync(zipped.body).toString()).facilities).toHaveLength(19);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
