import { describe, expect, it } from 'vitest';
import { int, oneOf, str } from '../validators.ts';

describe('validators', () => {
  it('str trims, truncates to max and returns "" for non-strings', () => {
    expect(str('  hello  ', 10)).toBe('hello');
    expect(str('abcdef', 3)).toBe('abc');
    expect(str(42, 10)).toBe('');
    expect(str(undefined, 10)).toBe('');
  });

  it('int accepts only integers inside the inclusive range', () => {
    expect(int(5, 1, 7)).toBe(5);
    expect(int(1, 1, 7)).toBe(1);
    expect(int(7, 1, 7)).toBe(7);
    expect(int(0, 1, 7)).toBeUndefined();
    expect(int(8, 1, 7)).toBeUndefined();
    expect(int(2.5, 1, 7)).toBeUndefined();
    expect(int('3', 1, 7)).toBeUndefined();
    expect(int(Number.NaN, 1, 7)).toBeUndefined();
  });

  it('oneOf returns the value only when it is in the allowed list', () => {
    const kinds = ['a', 'b'] as const;
    expect(oneOf('a', kinds)).toBe('a');
    expect(oneOf('c', kinds)).toBeUndefined();
    expect(oneOf(1, kinds)).toBeUndefined();
  });
});

describe('request body limits', () => {
  const post = async (path: string, body: string) => {
    const { createApiApp } = await import('../app.ts');
    const server = createApiApp().listen(0);
    const { port } = server.address() as import('node:net').AddressInfo;
    try {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      return res.status;
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  };

  it('rejects bodies over 16 KB on regular routes with 413 (not 500)', async () => {
    expect(await post('/api/copilot', JSON.stringify({ question: 'x'.repeat(20_000) }))).toBe(413);
  });

  it('still accepts a ~40 KB payload on CSV import (engine-level 64 KB cap applies)', async () => {
    const csv = 'facilityId,sku,quantity\n' + 'HYD-D,MED-DOLO650,10\n'.repeat(2000);
    expect(csv.length).toBeGreaterThan(40_000);
    expect(await post('/api/inventory/import-csv', JSON.stringify({ csvText: csv }))).not.toBe(413);
  });
});
