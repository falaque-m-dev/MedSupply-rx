import { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NetworkSnapshot } from '../../shared/types.ts';
import { createApiApp } from '../app.ts';

let server: ReturnType<ReturnType<typeof createApiApp>['listen']>;
let base: string;
const headers = { 'Content-Type': 'application/json', 'X-Session-Id': 'proposal-routes-test' };

const post = (path: string, body?: unknown) =>
  fetch(`${base}/api${path}`, { method: 'POST', headers, body: JSON.stringify(body ?? {}) });

async function snapshot(): Promise<NetworkSnapshot> {
  return (await (await fetch(`${base}/api/network/snapshot`, { headers })).json()) as NetworkSnapshot;
}

beforeAll(() => {
  server = createApiApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('proposal routes', () => {
  it('rejects an unknown optionKind with 400', async () => {
    const snap = await snapshot();
    const res = await post(`/proposals/${snap.proposals[0].id}/approve`, { optionKind: 'steal_stock' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/optionKind/);
  });

  it('rejects a vendor that is not among the quoted suppliers', async () => {
    const snap = await snapshot();
    const proposal = snap.proposals.find((p) =>
      p.options.some((o) => o.kind === 'emergency_procurement' && o.procurementDetail?.vendorQuotes?.length)
    );
    expect(proposal).toBeDefined();
    const res = await post(`/proposals/${proposal!.id}/approve`, {
      optionKind: 'emergency_procurement',
      vendorName: 'Totally Made Up Pharma',
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/vendorName/);
  });

  it('returns 400 when approving a proposal that does not exist', async () => {
    const res = await post('/proposals/PROP-NOPE/approve', { optionKind: 'inter_facility_transfer' });
    expect(res.status).toBe(400);
  });

  it('returns 404 when rejecting a proposal that does not exist', async () => {
    const res = await post('/proposals/PROP-NOPE/reject', { reason: 'x' });
    expect(res.status).toBe(404);
  });

  it('returns 404 when explaining a proposal that does not exist', async () => {
    const res = await post('/proposals/PROP-NOPE/explain');
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe('Proposal not found');
  });

  it('rejects a real proposal, trims the reason, and removes it from the pending queue', async () => {
    const before = await snapshot();
    const target = before.proposals.find((p) => p.status === 'pending')!;
    const res = await post(`/proposals/${target.id}/reject`, { reason: `  ${'r'.repeat(300)}  ` });
    expect(res.status).toBe(200);
    const after = (await res.json()) as NetworkSnapshot;
    expect(after.proposals.find((p) => p.id === target.id)?.status).not.toBe('pending');
    expect(after.auditLog[0].detail.length).toBeLessThan(400);
  });
});
