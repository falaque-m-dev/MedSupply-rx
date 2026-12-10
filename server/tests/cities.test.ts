import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { describe, expect, test } from 'vitest';
import type { CityInfo, NetworkSnapshot, ShockScenario } from '../../shared/types.ts';
import { createApiApp } from '../app.ts';
import { CITY_IDS, getCityPack, listCities } from '../engine/cities/index.ts';
import { SupplyStateStore } from '../engine/stateStore.ts';

const BOUNDS: Record<string, [number, number, number, number]> = {
  hyderabad: [17.2, 17.7, 78.2, 78.7],
  delhi: [28.3, 28.9, 76.8, 77.5],
  mumbai: [18.8, 19.4, 72.7, 73.2],
  bengaluru: [12.7, 13.3, 77.3, 77.9],
};

const SCENARIOS: ShockScenario['id'][] = [
  'dengue_cluster',
  'supplier_delay',
  'cold_chain_offline',
  'holiday_closure',
];

const unique = (values: string[]) => new Set(values).size === values.length;

describe.each(CITY_IDS)('city pack: %s', (cityId) => {
  const pack = getCityPack(cityId);
  const [minLat, maxLat, minLng, maxLng] = BOUNDS[cityId];

  test('data integrity', () => {
    const ids = new Set(pack.facilities.map((f) => f.id));
    assert.ok(unique(pack.facilities.map((f) => f.id)));
    assert.ok(unique(pack.facilities.map((f) => f.code)));
    assert.ok(unique(pack.batches.map((b) => b.id)));
    assert.ok(unique(pack.routes.map((r) => r.id)));
    assert.equal(pack.info.facilityCount, pack.facilities.length);
    for (const r of pack.routes) {
      assert.ok(ids.has(r.fromId) && ids.has(r.toId));
    }
    for (const b of pack.batches) assert.ok(ids.has(b.facilityId));
    for (const c of pack.consumption) {
      assert.ok(ids.has(c.facilityId));
      assert.equal(c.dailySeries.length, 21);
    }
    const zones = new Set(pack.info.zones.map((z) => z.value));
    for (const f of pack.facilities) assert.ok(zones.has(f.zone), f.name);
    for (const a of pack.info.areas) assert.ok(zones.has(a.zone), a.id);
    assert.ok(pack.info.areas.some((a) => a.id === pack.info.defaultAreaId));
    for (const p of [...pack.facilities, ...pack.info.areas, pack.info.center]) {
      assert.ok(p.lat >= minLat && p.lat <= maxLat && p.lng >= minLng && p.lng <= maxLng);
    }
    for (const f of pack.facilities) {
      assert.ok(f.city.endsWith(pack.info.name));
      assert.ok(f.fullAddress.includes(pack.info.state));
    }
  });

  test.skipIf(cityId === 'hyderabad')('parity with the Hyderabad network', () => {
    assert.equal(pack.facilities.length, 19);
    const count = (type: string) => pack.facilities.filter((f) => f.type === type).length;
    assert.equal(count('regional_hub'), 1);
    assert.equal(count('rural_clinic'), 3);
    assert.equal(count('tertiary_hospital'), 15);
    assert.ok(pack.routes.length >= 38);
    const skusByFacility = (id: string) =>
      new Set(pack.consumption.filter((c) => c.facilityId === id).map((c) => c.sku));
    for (const f of pack.facilities.filter((x) => x.coldChainStorage)) {
      assert.equal(skusByFacility(f.id).size, pack.catalog.length, f.name);
    }
    for (const f of pack.facilities) assert.ok(skusByFacility(f.id).size >= 4, f.name);
    const incomplete = pack.batches.filter((b) => b.missingFields.length > 0);
    assert.equal(incomplete.length, 2);
    assert.ok(incomplete.every((b) => b.id.endsWith('-inc')));
    for (const f of pack.facilities) {
      assert.ok(f.fullAddress.endsWith(`${pack.info.name}, ${pack.info.state}`), f.fullAddress);
    }
  });

  test('engine proposals, transfers, and guardrail approval flow', () => {
    const store = new SupplyStateStore(cityId);
    const snap = store.getSnapshot();
    assert.equal(snap.city.id, cityId);
    assert.ok(snap.proposals.length >= 14 && snap.proposals.length <= 30);
    assert.ok(snap.forecasts.some((f) => f.riskLevel === 'critical'));
    assert.ok(
      snap.proposals.some((p) =>
        p.options.some((o) => o.kind === 'inter_facility_transfer' && o.feasible)
      )
    );

    const incomplete = snap.batches.filter((b) => b.missingFields.length > 0);
    assert.equal(incomplete.length, 2);
    const guarded = snap.proposals.filter((p) =>
      incomplete.some((b) => b.facilityId === p.forecast.facilityId && b.sku === p.forecast.sku)
    );
    assert.ok(guarded.length >= 1);
    for (const p of guarded) {
      assert.throws(() => store.approveProposal(p.id, p.recommendedOptionKind!, 'Test PharmD'));
    }

    for (const b of incomplete) store.verifyIncompleteBatch(b.id, `VER-${b.id}`, '2027-09-30');
    const after = store.getSnapshot();
    assert.equal(after.batches.filter((b) => b.missingFields.length > 0).length, 0);
    const pending = after.proposals.find(
      (p) => p.status === 'pending' && p.recommendedOptionKind !== null
    )!;
    const result = store.approveProposal(pending.id, pending.recommendedOptionKind!, 'Test PharmD');
    assert.ok(result.packet.packetId);
    assert.equal(result.snapshot.executedPackets.length, 1);
  });

  test('scenarios toggle and the clock advances', () => {
    const store = new SupplyStateStore(cityId);
    for (const id of SCENARIOS) {
      const on = store.toggleScenario(id);
      assert.equal(on.scenarios.find((s) => s.id === id)?.active, true);
      const off = store.toggleScenario(id);
      assert.equal(off.scenarios.find((s) => s.id === id)?.active, false);
    }
    const start = store.getSnapshot().currentSimDate;
    const next = store.advanceDay(2);
    assert.notEqual(next.currentSimDate, start);
    assert.ok(next.auditLog[0].detail.includes(pack.info.name));
    assert.equal(store.reset().city.id, cityId);
    assert.equal(store.getSnapshot().currentSimDate, start);
  });

  test('deterministic and city-named', () => {
    const a = new SupplyStateStore(cityId).getSnapshot();
    const b = new SupplyStateStore(cityId).getSnapshot();
    const strip = (s: NetworkSnapshot) => ({
      ...s,
      auditLog: s.auditLog.map((e) => e.detail),
      proposals: s.proposals.map((p) => ({ ...p, createdAt: undefined })),
    });
    expect(strip(a)).toEqual(strip(b));
    assert.ok(a.auditLog.some((e) => e.detail.includes(pack.info.name)));
    assert.ok(a.scenarios.every((s) => !/Hyderabad|Telangana/.test(`${s.name}${s.description}`) || cityId === 'hyderabad'));
    assert.ok(
      a.catalog.every((m) => !/Hyderabad|Telangana/.test(m.vendorName) || cityId === 'hyderabad')
    );
  });
});

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const server = createApiApp().listen(0);
  const port = (server.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

const post = (url: string, session: string, body?: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Id': session },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test('API: GET /api/cities and POST /api/network/city', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/cities`);
    assert.equal(res.status, 200);
    const cities = (await res.json()) as CityInfo[];
    assert.deepEqual(
      cities.map((c) => c.id),
      listCities().map((c) => c.id)
    );
    assert.equal(cities.length, 4);

    const session = 'cities-test-session';
    for (const city of cities) {
      const switched = await post(`${baseUrl}/api/network/city`, session, { cityId: city.id });
      assert.equal(switched.status, 200);
      const snap = (await switched.json()) as NetworkSnapshot;
      assert.equal(snap.city.id, city.id);
      assert.equal(snap.facilities.length, city.facilityCount);

      const reset = await post(`${baseUrl}/api/network/reset`, session);
      assert.equal(((await reset.json()) as NetworkSnapshot).city.id, city.id);
      const current = await fetch(`${baseUrl}/api/network/snapshot`, {
        headers: { 'X-Session-Id': session },
      });
      assert.equal(((await current.json()) as NetworkSnapshot).city.id, city.id);
    }

    const other = await fetch(`${baseUrl}/api/network/snapshot`, {
      headers: { 'X-Session-Id': 'another-session-1' },
    });
    assert.equal(((await other.json()) as NetworkSnapshot).city.id, 'hyderabad');

    for (const bad of [{ cityId: 'atlantis' }, { cityId: 7 }, {}]) {
      assert.equal((await post(`${baseUrl}/api/network/city`, session, bad)).status, 400);
    }
    assert.equal((await post(`${baseUrl}/api/network/city`, session)).status, 400);
  });
});
