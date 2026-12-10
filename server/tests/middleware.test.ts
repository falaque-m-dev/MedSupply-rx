import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import {
  apiErrorHandler,
  createRateLimiter,
  permissionsPolicyMiddleware,
} from '../middleware/security.ts';
import { getSessionId, isValidIsoDate } from '../middleware/sessionStore.ts';

function fakeRes() {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    setHeader(name: string, value: string) {
      this.headers[name] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('createRateLimiter', () => {
  it('allows up to max requests per IP then returns 429 with Retry-After', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2, message: 'slow down' });
    const req = { ip: '10.0.0.1' } as Request;
    const next = vi.fn();

    for (let i = 0; i < 2; i++) limiter(req, fakeRes() as unknown as Response, next);
    expect(next).toHaveBeenCalledTimes(2);

    const blocked = fakeRes();
    limiter(req, blocked as unknown as Response, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.body).toEqual({ error: 'slow down' });
    expect(Number(blocked.headers['Retry-After'])).toBeGreaterThan(0);
  });

  it('tracks each IP independently', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 1, message: 'x' });
    const next = vi.fn();
    limiter({ ip: 'a' } as Request, fakeRes() as unknown as Response, next);
    limiter({ ip: 'b' } as Request, fakeRes() as unknown as Response, next);
    expect(next).toHaveBeenCalledTimes(2);
  });
});

describe('getSessionId', () => {
  const reqWith = (value?: string) => ({ header: () => value }) as unknown as Request;

  it('falls back to the default session when the header is missing or blank', () => {
    expect(getSessionId(reqWith(undefined))).toBe('default');
    expect(getSessionId(reqWith('   '))).toBe('default');
  });

  it('accepts safe ids and rejects unsafe ones with a 400', () => {
    expect(getSessionId(reqWith('abc_123-XYZ'))).toBe('abc_123-XYZ');
    for (const bad of ['short', 'has space!!', '../../etc/passwd', 'a'.repeat(65)]) {
      expect(() => getSessionId(reqWith(bad))).toThrow(/Invalid X-Session-Id/);
    }
  });
});

describe('isValidIsoDate', () => {
  it('accepts real calendar dates only', () => {
    expect(isValidIsoDate('2026-12-07')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-1-7')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
  });
});

describe('apiErrorHandler', () => {
  const run = (err: unknown) => {
    const res = fakeRes();
    apiErrorHandler(err, {} as Request, res as unknown as Response, vi.fn());
    return res;
  };

  it('maps malformed JSON to a clean 400', () => {
    const res = run({ type: 'entity.parse.failed' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'Malformed JSON request body.' });
  });

  it('passes through explicit 400 validation errors', () => {
    const res = run(Object.assign(new Error('bad header'), { statusCode: 400 }));
    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({ error: 'bad header' });
  });

  it('hides internals of unexpected errors behind a generic 500', () => {
    const res = run(new Error('db password is hunter2'));
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });
});

describe('permissionsPolicyMiddleware', () => {
  it('denies camera, microphone and geolocation', () => {
    const res = fakeRes();
    const next = vi.fn();
    permissionsPolicyMiddleware({} as Request, res as unknown as Response, next);
    expect(res.headers['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(next).toHaveBeenCalledOnce();
  });
});
