import type { NetworkSnapshot } from '../../shared/types';

const SESSION_STORAGE_KEY = 'medsupply_session_id';
const SESSION_HEADER = 'X-Session-Id';
const SESSION_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;

let memorySessionId: string | null = null;

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '');
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

function getSessionId(): string {
  if (memorySessionId) return memorySessionId;

  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && SESSION_PATTERN.test(existing)) {
      memorySessionId = existing;
      return existing;
    }

    const created = createSessionId().slice(0, 64);
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    memorySessionId = created;
    return created;
  } catch {
    memorySessionId = createSessionId().slice(0, 64);
    return memorySessionId;
  }
}

export function getErrorMessage(err: unknown, fallback = 'Unexpected request error'): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim()) {
    return err.trim();
  }
  return fallback;
}

export function isNetworkSnapshot(value: unknown): value is NetworkSnapshot {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<NetworkSnapshot>;
  return (
    typeof candidate.currentSimDate === 'string' &&
    Array.isArray(candidate.facilities) &&
    Array.isArray(candidate.routes) &&
    Array.isArray(candidate.batches) &&
    Array.isArray(candidate.forecasts) &&
    Array.isArray(candidate.proposals) &&
    Boolean(candidate.kpis && typeof candidate.kpis === 'object') &&
    Array.isArray(candidate.city?.areas)
  );
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set(SESSION_HEADER, getSessionId());
  return fetch(input, { ...init, headers });
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body?.error === 'string' && body.error.trim()) return body.error;
  } catch {
    return `Request failed (${response.status})`;
  }
  return `Request failed (${response.status})`;
}

export async function apiJson<T>(input: RequestInfo | URL, init: RequestInit = {}): Promise<T> {
  const response = await apiFetch(input, init);
  if (!response.ok) {
    throw new Error(await readError(response));
  }
  return (await response.json()) as T;
}

export async function apiSnapshot(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<NetworkSnapshot> {
  const data = await apiJson<unknown>(input, init);
  if (!isNetworkSnapshot(data)) {
    throw new Error('Server returned an invalid network snapshot payload.');
  }
  return data;
}

export function jsonRequest(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}
