import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplyStateStore } from '../../server/engine/stateStore';

type ApiModule = typeof import('../utils/api');

const fetchMock = vi.fn();

async function loadApi(): Promise<ApiModule> {
  vi.resetModules();
  return import('../utils/api');
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function sentSessionId(callIndex = 0): string | null {
  const init = fetchMock.mock.calls[callIndex][1] as RequestInit;
  return (init.headers as Headers).get('X-Session-Id');
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => jsonResponse({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('session id header', () => {
  it('creates a valid id, persists it, and reuses it across requests', async () => {
    const { apiFetch } = await loadApi();

    await apiFetch('/api/a');
    await apiFetch('/api/b');

    const first = sentSessionId(0);
    expect(first).toMatch(/^[A-Za-z0-9_-]{6,64}$/);
    expect(sentSessionId(1)).toBe(first);
    expect(window.localStorage.getItem('medsupply_session_id')).toBe(first);
  });

  it('reuses a valid stored id from a previous visit', async () => {
    window.localStorage.setItem('medsupply_session_id', 'stored_session-01');
    const { apiFetch } = await loadApi();

    await apiFetch('/api/a');

    expect(sentSessionId()).toBe('stored_session-01');
  });

  it('replaces a malformed stored id instead of sending it', async () => {
    window.localStorage.setItem('medsupply_session_id', '../../etc/passwd');
    const { apiFetch } = await loadApi();

    await apiFetch('/api/a');

    const sent = sentSessionId();
    expect(sent).not.toBe('../../etc/passwd');
    expect(sent).toMatch(/^[A-Za-z0-9_-]{6,64}$/);
    expect(window.localStorage.getItem('medsupply_session_id')).toBe(sent);
  });

  it('keeps a stable in-memory id when storage is unavailable', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { apiFetch } = await loadApi();

    await apiFetch('/api/a');
    await apiFetch('/api/b');

    expect(sentSessionId(0)).toMatch(/^[A-Za-z0-9_-]{6,64}$/);
    expect(sentSessionId(1)).toBe(sentSessionId(0));
  });

  it('keeps caller headers and options alongside the session header', async () => {
    const { apiFetch } = await loadApi();

    await apiFetch('/api/a', { method: 'POST', headers: { 'Content-Type': 'application/json' } });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Headers;
    expect(init.method).toBe('POST');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('X-Session-Id')).not.toBeNull();
  });
});

describe('apiJson', () => {
  it('returns the parsed body on success', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answer: 42 }));
    const { apiJson } = await loadApi();

    await expect(apiJson<{ answer: number }>('/api/x')).resolves.toEqual({ answer: 42 });
  });

  it('throws the server error message on a failed response', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Approval blocked by safety guardrails' }, 400));
    const { apiJson } = await loadApi();

    await expect(apiJson('/api/x')).rejects.toThrow('Approval blocked by safety guardrails');
  });

  it('falls back to the status code when the error body is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));
    const { apiJson } = await loadApi();

    await expect(apiJson('/api/x')).rejects.toThrow('Request failed (502)');
  });

  it('falls back to the status code when the error field is empty or not a string', async () => {
    const { apiJson } = await loadApi();

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: '   ' }, 500));
    await expect(apiJson('/api/x')).rejects.toThrow('Request failed (500)');

    fetchMock.mockResolvedValueOnce(jsonResponse({ error: { nested: true } }, 429));
    await expect(apiJson('/api/x')).rejects.toThrow('Request failed (429)');
  });
});

describe('apiSnapshot', () => {
  it('accepts a real network snapshot', async () => {
    const snapshot = new SupplyStateStore().getSnapshot();
    fetchMock.mockResolvedValue(jsonResponse(snapshot));
    const { apiSnapshot } = await loadApi();

    const result = await apiSnapshot('/api/network/snapshot');

    expect(result.facilities).toHaveLength(snapshot.facilities.length);
    expect(result.currentSimDate).toBe(snapshot.currentSimDate);
  });

  it('rejects a payload that is not a network snapshot', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ facilities: [] }));
    const { apiSnapshot } = await loadApi();

    await expect(apiSnapshot('/api/network/snapshot')).rejects.toThrow(
      'Server returned an invalid network snapshot payload.'
    );
  });
});

describe('isNetworkSnapshot', () => {
  it('requires every collection, the date and the kpis object', async () => {
    const { isNetworkSnapshot } = await loadApi();
    const snapshot = new SupplyStateStore().getSnapshot();

    expect(isNetworkSnapshot(snapshot)).toBe(true);
    expect(isNetworkSnapshot(null)).toBe(false);
    expect(isNetworkSnapshot('text')).toBe(false);
    expect(isNetworkSnapshot({ ...snapshot, facilities: undefined })).toBe(false);
    expect(isNetworkSnapshot({ ...snapshot, currentSimDate: 5 })).toBe(false);
    expect(isNetworkSnapshot({ ...snapshot, kpis: null })).toBe(false);
  });
});

describe('getErrorMessage', () => {
  it('prefers Error messages, then non-empty strings, then the fallback', async () => {
    const { getErrorMessage } = await loadApi();

    expect(getErrorMessage(new Error('boom'))).toBe('boom');
    expect(getErrorMessage('  plain text  ')).toBe('plain text');
    expect(getErrorMessage(new Error('   '))).toBe('Unexpected request error');
    expect(getErrorMessage('   ', 'custom fallback')).toBe('custom fallback');
    expect(getErrorMessage({ code: 1 }, 'custom fallback')).toBe('custom fallback');
    expect(getErrorMessage(undefined)).toBe('Unexpected request error');
  });
});

describe('jsonRequest', () => {
  it('builds a JSON request with method, header and serialized body', async () => {
    const { jsonRequest } = await loadApi();

    expect(jsonRequest('POST', { days: 1 })).toEqual({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"days":1}',
    });
  });
});
