import type { Request, Response } from 'express';
import { SupplyStateStore } from '../engine/stateStore.ts';

const DEFAULT_SESSION = 'default';
const MAX_SESSIONS = 200;

export const DEMO_APPROVER = (process.env.APPROVER_NAME ?? '').trim().slice(0, 80) || 'Dr. Elena Vance, PharmD';

const sessionStores = new Map<string, SupplyStateStore>();

export function getSessionId(req: Request): string {
  const raw = req.header('x-session-id');
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_SESSION;
  }
  if (/^[A-Za-z0-9_-]{6,64}$/.test(raw)) {
    return raw;
  }
  const error = new Error('Invalid X-Session-Id header.') as Error & { statusCode?: number };
  error.statusCode = 400;
  throw error;
}

export function getStore(req: Request): SupplyStateStore {
  const sessionId = getSessionId(req);
  const existing = sessionStores.get(sessionId);
  if (existing) {
    sessionStores.delete(sessionId);
    sessionStores.set(sessionId, existing);
    return existing;
  }

  if (sessionStores.size >= MAX_SESSIONS) {
    const oldest = sessionStores.keys().next().value;
    if (oldest !== undefined) sessionStores.delete(oldest);
  }

  const created = new SupplyStateStore();
  sessionStores.set(sessionId, created);
  return created;
}

export function setCity(req: Request, cityId: string): SupplyStateStore {
  const sessionId = getSessionId(req);
  const created = new SupplyStateStore(cityId);
  sessionStores.delete(sessionId);
  if (sessionStores.size >= MAX_SESSIONS) {
    const oldest = sessionStores.keys().next().value;
    if (oldest !== undefined) sessionStores.delete(oldest);
  }
  sessionStores.set(sessionId, created);
  return created;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function sendRouteError(res: Response, err: unknown): void {
  const status = (err as { statusCode?: number }).statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: (err as Error).message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
}
