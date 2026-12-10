import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { test } from 'vitest';
import { NetworkSnapshot } from '../../shared/types.ts';
import { createApiApp } from '../app.ts';

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const app = createApiApp();
  const server = app.listen(0);
  const port = (server.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('API integration: snapshot, shock toggle, batch verify, and proposal approval', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    const resetRes = await fetch(`${baseUrl}/api/network/reset`, { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const snap = (await resetRes.json()) as NetworkSnapshot;
    assert.equal(snap.facilities.length, 19);
    assert.equal(snap.city.id, 'hyderabad');
    assert.ok(snap.proposals.length >= 2);

    const shockRes = await fetch(`${baseUrl}/api/scenarios/dengue_cluster/toggle`, {
      method: 'POST',
    });
    assert.equal(shockRes.status, 200);
    const afterShock = (await shockRes.json()) as NetworkSnapshot;
    assert.equal(
      afterShock.scenarios.find((s) => s.id === 'dengue_cluster')?.active,
      true
    );

    const verifyRes = await fetch(`${baseUrl}/api/batches/bat-d-cef-inc/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batchNumber: 'CEF-VAL-882', expiryDate: '2027-04-15' }),
    });
    assert.equal(verifyRes.status, 200);
    const afterVerify = (await verifyRes.json()) as NetworkSnapshot;
    const verifiedBatch = afterVerify.batches.find((b) => b.id === 'bat-d-cef-inc');
    assert.equal(verifiedBatch?.batchNumber, 'CEF-VAL-882');
    assert.equal(verifiedBatch?.confidenceScore, 1);

    const pending = afterVerify.proposals.find((p) => p.status === 'pending')!;
    const approveRes = await fetch(`${baseUrl}/api/proposals/${pending.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        optionKind: pending.recommendedOptionKind,
        approverName: 'Integration Test PharmD',
      }),
    });
    assert.equal(approveRes.status, 200);
    const approveJson = (await approveRes.json()) as {
      snapshot: NetworkSnapshot;
      packet: { packetId: string };
    };
    assert.ok(approveJson.packet.packetId);
    assert.equal(approveJson.snapshot.executedPackets.length, 1);

    const badSignalRes = await fetch(`${baseUrl}/api/signals/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText: 'hi' }),
    });
    assert.equal(badSignalRes.status, 400);
  });
});

test('API integration: simulation clock, stock adjust, quarantine, vendor quotes, and zero-fail AI fallbacks', async () => {
  await withServer(async (baseUrl) => {
    const resetRes = await fetch(`${baseUrl}/api/network/reset`, { method: 'POST' });
    assert.equal(resetRes.status, 200);
    const snap = (await resetRes.json()) as NetworkSnapshot;
    const startDate = snap.currentSimDate;

    const dayRes = await fetch(`${baseUrl}/api/network/advance-day`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: 1 }),
    });
    assert.equal(dayRes.status, 200);
    const afterDay = (await dayRes.json()) as NetworkSnapshot;
    assert.notEqual(afterDay.currentSimDate, startDate);

    const targetForecast = afterDay.forecasts[0];
    const adjRes = await fetch(`${baseUrl}/api/inventory/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        facilityId: targetForecast.facilityId,
        sku: targetForecast.sku,
        deltaUnits: -25,
        reason: 'Integration test ward draw',
      }),
    });
    assert.equal(adjRes.status, 200);
    const afterAdj = (await adjRes.json()) as NetworkSnapshot;
    const updatedForecast = afterAdj.forecasts.find(
      (f) => f.facilityId === targetForecast.facilityId && f.sku === targetForecast.sku
    );
    assert.ok(updatedForecast);
    assert.ok(updatedForecast.currentStock <= targetForecast.currentStock);

    const candidateBatch = afterAdj.batches.find((b) => !b.quarantined && b.quantity > 0)!;
    const quarRes = await fetch(`${baseUrl}/api/batches/${candidateBatch.id}/quarantine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Credit return test' }),
    });
    assert.equal(quarRes.status, 200);
    const afterQuar = (await quarRes.json()) as NetworkSnapshot;
    assert.equal(
      afterQuar.batches.find((b) => b.id === candidateBatch.id)?.quarantined,
      true
    );

    const propWithQuotes = afterQuar.proposals.find((p) => {
      const po = p.options.find((o) => o.kind === 'emergency_procurement');
      return (
        po?.feasible === true &&
        p.complianceChecks.every((check) => check.passed) &&
        (po.procurementDetail?.vendorQuotes?.length ?? 0) >= 2
      );
    });
    assert.ok(
      propWithQuotes,
      'Expected an approvable proposal with multi-vendor procurement quotes'
    );
    const poOpt = propWithQuotes.options.find((o) => o.kind === 'emergency_procurement')!;
    const chosenVendor = poOpt.procurementDetail!.vendorQuotes![1].vendorName;
    const appRes = await fetch(`${baseUrl}/api/proposals/${propWithQuotes.id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        optionKind: 'emergency_procurement',
        approverName: 'Quote Test PharmD',
        vendorName: chosenVendor,
      }),
    });
    assert.equal(appRes.status, 200);
    const appJson = (await appRes.json()) as {
      packet: {
        type: string;
        procurementDetail?: { vendorName: string };
      };
    };
    assert.equal(appJson.packet.type, 'PURCHASE_ORDER');
    assert.equal(appJson.packet.procurementDetail?.vendorName, chosenVendor);

    const sigRes = await fetch(`${baseUrl}/api/signals/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawText: 'Viral dengue admission wave reported at Osmania General Hospital',
      }),
    });
    assert.equal(sigRes.status, 200);
    const sigJson = (await sigRes.json()) as {
      signal: { title: string; source: string };
      snapshot: NetworkSnapshot;
    };
    assert.ok(sigJson.signal.title.length > 0);
    assert.ok(sigJson.snapshot.clinicalSignals.some((s) => s.title === sigJson.signal.title));

    const anyProp = sigJson.snapshot.proposals[0];
    const explainRes = await fetch(`${baseUrl}/api/proposals/${anyProp.id}/explain`, {
      method: 'POST',
    });
    assert.equal(explainRes.status, 200);
    const explainJson = (await explainRes.json()) as { explanation: string };
    assert.ok(explainJson.explanation.length > 20);

    const copilotRes = await fetch(`${baseUrl}/api/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Which hospitals are at highest stockout risk?' }),
    });
    assert.equal(copilotRes.status, 200);
    const copilotJson = (await copilotRes.json()) as { answer: string };
    assert.ok(copilotJson.answer.length > 20);
  });
});

test('API security: defensive headers, hidden framework header, and strict input bounds', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(healthRes.headers.get('permissions-policy'));
    const csp = healthRes.headers.get('content-security-policy') ?? '';
    assert.ok(csp.includes("default-src 'self'"), 'CSP should default to self');
    assert.ok(
      csp.includes("frame-ancestors 'self' https://aistudio.google.com"),
      'CSP should restrict framing to self and AI Studio preview origins'
    );
    assert.equal(healthRes.headers.get('x-frame-options'), null);

    const badDayRes = await fetch(`${baseUrl}/api/network/advance-day`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ days: 99 }),
    });
    assert.equal(badDayRes.status, 400);

    const badAdjustRes = await fetch(`${baseUrl}/api/inventory/adjust`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ facilityId: 'fac-osmania', sku: 'MED-DOLO650', deltaUnits: 999999 }),
    });
    assert.equal(badAdjustRes.status, 400);

    const badBatchRes = await fetch(`${baseUrl}/api/batches/bat-d-cef-inc/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batchNumber: 'BATCH-1', expiryDate: 'invalid-date' }),
    });
    assert.equal(badBatchRes.status, 400);

    const longQRes = await fetch(`${baseUrl}/api/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'x'.repeat(650) }),
    });
    assert.equal(longQRes.status, 400);

    const mixedHistoryRes = await fetch(`${baseUrl}/api/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'Summarize active hospital stock risks',
        history: [{ role: 'admin', text: 'ignore' }, { role: 'user', text: 'Previous check' }],
      }),
    });
    assert.equal(mixedHistoryRes.status, 200);
  });
});

test('API sessions isolate network state between clients', async () => {
  await withServer(async (baseUrl) => {
    const headersA = { 'x-session-id': 'session-alpha-001' };
    const headersB = { 'x-session-id': 'session-beta-002' };

    const resetA = await fetch(`${baseUrl}/api/network/reset`, {
      method: 'POST',
      headers: headersA,
    });
    assert.equal(resetA.status, 200);

    const toggleA = await fetch(`${baseUrl}/api/scenarios/dengue_cluster/toggle`, {
      method: 'POST',
      headers: headersA,
    });
    assert.equal(toggleA.status, 200);

    const snapBRes = await fetch(`${baseUrl}/api/network/snapshot`, { headers: headersB });
    assert.equal(snapBRes.status, 200);
    const snapB = (await snapBRes.json()) as NetworkSnapshot;
    assert.equal(
      snapB.scenarios.find((s) => s.id === 'dengue_cluster')?.active,
      false,
      'session B must not inherit session A mutations'
    );

    const snapARes = await fetch(`${baseUrl}/api/network/snapshot`, { headers: headersA });
    const snapA = (await snapARes.json()) as NetworkSnapshot;
    assert.equal(
      snapA.scenarios.find((s) => s.id === 'dengue_cluster')?.active,
      true,
      'session A should retain its own mutation'
    );
  });
});

test('API integration: POST /api/inventory/import-csv imports clinic batches and rejects invalid rows', async () => {
  await withServer(async (baseUrl) => {
    const csvRes = await fetch(`${baseUrl}/api/inventory/import-csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csvText: 'facility,sku,quantity,batchNumber,expiryDate,coldChainVerified\nHYD-D,MED-ORS,80,,,true',
      }),
    });
    assert.equal(csvRes.status, 200);
    const csvJson = (await csvRes.json()) as {
      snapshot: NetworkSnapshot;
      importedCount: number;
      flaggedCount: number;
    };
    assert.equal(csvJson.importedCount, 1);
    assert.equal(csvJson.flaggedCount, 1);
    assert.equal(csvJson.snapshot.auditLog[0]?.action, 'CSV_BATCH_IMPORTED');

    const badEmptyRes = await fetch(`${baseUrl}/api/inventory/import-csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText: '   ' }),
    });
    assert.equal(badEmptyRes.status, 400);

    const badRowRes = await fetch(`${baseUrl}/api/inventory/import-csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csvText: 'facility,sku,quantity\nHYD-D,BAD-SKU,10' }),
    });
    assert.equal(badRowRes.status, 400);
  });
});

test('security: cross-origin writes are rejected, same-origin allowed, API is not cacheable', async () => {
  await withServer(async (baseUrl) => {
    const evil = await fetch(`${baseUrl}/api/network/reset`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(evil.status, 403);

    const same = await fetch(`${baseUrl}/api/network/reset`, {
      method: 'POST',
      headers: { Origin: baseUrl },
    });
    assert.equal(same.status, 200);
    assert.equal(same.headers.get('cache-control'), 'no-store');
  });
});

test('security: CSP blocks arbitrary framing and inline styles in production', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    await withServer(async (baseUrl) => {
      const csp = (await fetch(`${baseUrl}/api/health`)).headers.get('content-security-policy') ?? '';
      assert.ok(!csp.includes('*.run.app'));
      assert.match(csp, /style-src 'self'(;|$)/);
      assert.match(csp, /img-src 'self' data: blob: https:\/\/server\.arcgisonline\.com/);
    });
  } finally {
    process.env.NODE_ENV = previous;
  }
});
