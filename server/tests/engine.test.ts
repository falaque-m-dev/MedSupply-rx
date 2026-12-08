import assert from 'node:assert/strict';
import test from 'node:test';
import { MinHeap, SupplyGraph } from '../engine/dataStructures.ts';
import {
  holtWintersForecast,
  imputeConsumptionSeries,
  sanitizeBatch,
} from '../engine/forecaster.ts';
import { SEED_FACILITIES, SEED_ROUTES, SIM_DATE } from '../engine/seedData.ts';
import { SupplyStateStore } from '../engine/stateStore.ts';

test('MinHeap maintains strict ascending FEFO order', () => {
  const heap = new MinHeap<{ id: string; days: number }>((a, b) => a.days - b.days);
  heap.push({ id: 'b3', days: 90 });
  heap.push({ id: 'b1', days: 18 });
  heap.push({ id: 'b2', days: 36 });

  assert.equal(heap.pop()?.id, 'b1');
  assert.equal(heap.pop()?.id, 'b2');
  assert.equal(heap.pop()?.id, 'b3');
  assert.equal(heap.pop(), undefined);
});

test('SupplyGraph blocks non-cold-chain edges and selects valid multi-hop path', () => {
  assert.equal(SEED_FACILITIES.length, 19);
  for (const fac of SEED_FACILITIES) {
    assert.ok(fac.fullAddress && fac.fullAddress.includes('Telangana'), `Missing fullAddress on ${fac.name}`);
  }
  const graph = new SupplyGraph(SEED_FACILITIES, SEED_ROUTES);

  // Direct FAC-C -> FAC-A is non-cold-chain; cold-chain item must multi-hop via FAC-B or FAC-E
  const coldRoute = graph.findOptimalRoute('fac-c', 'fac-a', true, false);
  assert.equal(coldRoute.reachable, true);
  assert.ok(coldRoute.pathFacilityIds.length >= 3, 'Expected multi-hop cold-chain corridor');
  assert.equal(coldRoute.coldChainCompliant, true);

  // When cold-chain fleet is disabled globally, cold-chain transfer must be blocked
  const blockedRoute = graph.findOptimalRoute('fac-b', 'fac-a', true, true);
  assert.equal(blockedRoute.reachable, false);
  assert.match(blockedRoute.rejectionReason ?? '', /cold-chain/i);

  // Valley Clinic lacks cold-chain storage
  const clinicCold = graph.findOptimalRoute('fac-a', 'fac-d', true, false);
  assert.equal(clinicCold.reachable, false);
  assert.match(clinicCold.rejectionReason ?? '', /storage/i);
});

test('Holt-Winters detects accelerating demand velocity ahead of static average', () => {
  const accelerating = [5, 5, 6, 6, 7, 8, 9, 10, 11, 13, 15];
  const hw = holtWintersForecast(accelerating);

  assert.ok(
    hw.nextDayForecast > hw.baselineAvg * 1.4,
    `Expected Holt-Winters (${hw.nextDayForecast}) > baseline (${hw.baselineAvg})`
  );
  assert.ok(hw.trendVelocityPct > 5, 'Expected positive acceleration trend velocity');
  assert.ok(hw.ci95[1] > hw.horizon7d && hw.ci95[0] <= hw.horizon7d);
});

test('Incomplete clinic records are safely imputed and confidence-scored', () => {
  const rawBatch = sanitizeBatch(
    {
      id: 'test-bat',
      facilityId: 'fac-d',
      sku: 'MED-CEF1G',
      batchNumber: null,
      quantity: 20,
      expiryDate: null,
      daysToExpiry: 0,
      imputedExpiry: false,
      missingFields: [],
      confidenceScore: 1,
      coldChainVerified: true,
      receivedDate: '2026-10-01',
    },
    SIM_DATE
  );

  assert.equal(rawBatch.imputedExpiry, true);
  assert.equal(rawBatch.daysToExpiry, 18);
  assert.ok(rawBatch.missingFields.includes('expiryDate'));
  assert.ok(rawBatch.missingFields.includes('batchNumber'));
  assert.ok(rawBatch.confidenceScore < 0.7);

  const imputed = imputeConsumptionSeries([4, null, 6, null, 8], 5);
  assert.equal(imputed.missingCount, 2);
  assert.equal(imputed.series[1], 5);
  assert.equal(imputed.series[3], 7);
});

test('Optimization engine enforces 7-day donor safety floor, FEFO savings, and therapeutic substitution', () => {
  const store = new SupplyStateStore();
  const snap = store.getSnapshot();

  // Amoxicillin 500mg at Metro should recommend local 250mg therapeutic substitution
  const amoxProp = snap.proposals.find(
    (p) => p.targetFacilityId === 'fac-a' && p.sku === 'MED-AMX500'
  );
  assert.ok(amoxProp, 'Expected Amoxicillin 500mg proposal at Metro');
  assert.equal(amoxProp.recommendedOptionKind, 'therapeutic_substitution');

  // Ceftriaxone at Metro should rescue near-expiry FEFO stock from Eastside
  const cefProp = snap.proposals.find(
    (p) => p.targetFacilityId === 'fac-a' && p.sku === 'MED-CEF1G'
  );
  assert.ok(cefProp, 'Expected Ceftriaxone proposal at Metro');
  const transferOpt = cefProp.options.find((o) => o.kind === 'inter_facility_transfer');
  assert.ok(transferOpt?.feasible);
  assert.ok((transferOpt?.wasteSavedValue ?? 0) > 0, 'Expected FEFO expiry waste saved');
  for (const leg of transferOpt?.legs ?? []) {
    assert.ok(
      leg.donorRemainingDaysAfter >= 7,
      `Donor ${leg.fromFacilityName} violated 7-day safety floor (${leg.donorRemainingDaysAfter}d)`
    );
  }
});

test('Digital Twin shock scenarios dynamically alter demand and cold-chain routing', () => {
  const store = new SupplyStateStore();
  const before = store.getSnapshot();
  const salineBefore = before.forecasts.find(
    (f) => f.facilityId === 'fac-a' && f.sku === 'MED-NS1'
  )!;

  const afterDengue = store.toggleScenario('dengue_cluster');
  const salineAfter = afterDengue.forecasts.find(
    (f) => f.facilityId === 'fac-a' && f.sku === 'MED-NS1'
  )!;
  assert.ok(salineAfter.effectiveDailyDemand > salineBefore.effectiveDailyDemand * 2);
  assert.equal(salineAfter.riskLevel, 'critical');

  // Toggle cold_chain_offline and confirm insulin transfer is blocked in favor of procurement
  const afterColdOutage = store.toggleScenario('cold_chain_offline');
  const insulinProp = afterColdOutage.proposals.find(
    (p) => p.targetFacilityId === 'fac-a' && p.sku === 'MED-INS'
  )!;
  const insTransfer = insulinProp.options.find((o) => o.kind === 'inter_facility_transfer')!;
  assert.equal(insTransfer.feasible, false);
  assert.equal(insulinProp.recommendedOptionKind, 'emergency_procurement');
});

test('Approving a proposal creates an Execution Packet and reconciles stock', () => {
  const store = new SupplyStateStore();
  const snap = store.getSnapshot();
  const target = snap.proposals.find((p) => p.recommendedOptionKind === 'inter_facility_transfer')!;
  const beforeStock = target.forecast.currentStock;

  const { snapshot: updated, packet } = store.approveProposal(
    target.id,
    'inter_facility_transfer',
    'Dr. Test Pharmacist'
  );

  assert.equal(packet.type, 'TRANSFER_MANIFEST');
  assert.ok(packet.receivingChecklist.length >= 3);
  assert.equal(updated.kpis.stockoutsPrevented, snap.kpis.stockoutsPrevented + 1);
  const afterForecast = updated.forecasts.find(
    (f) => f.facilityId === target.targetFacilityId && f.sku === target.sku
  )!;
  assert.ok(afterForecast.currentStock > beforeStock);
});
