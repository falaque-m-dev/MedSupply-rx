import assert from 'node:assert/strict';
import { test } from 'vitest';
import { MAX_CSV_ROWS, parseClinicBatchCsv } from '../engine/csv.ts';
import { MinHeap, SupplyGraph } from '../engine/dataStructures.ts';
import {
  holtLinearForecast,
  imputeConsumptionSeries,
  sanitizeBatch,
} from '../engine/forecaster.ts';
import { SEED_CATALOG, SEED_FACILITIES, SEED_ROUTES, SIM_DATE } from '../engine/seedData.ts';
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

  const coldRoute = graph.findOptimalRoute('fac-c', 'fac-a', true, false);
  assert.equal(coldRoute.reachable, true);
  assert.ok(coldRoute.pathFacilityIds.length >= 3, 'Expected multi-hop cold-chain corridor');
  assert.equal(coldRoute.coldChainCompliant, true);

  const blockedRoute = graph.findOptimalRoute('fac-b', 'fac-a', true, true);
  assert.equal(blockedRoute.reachable, false);
  assert.match(blockedRoute.rejectionReason ?? '', /cold-chain/i);

  const clinicCold = graph.findOptimalRoute('fac-a', 'fac-d', true, false);
  assert.equal(clinicCold.reachable, false);
  assert.match(clinicCold.rejectionReason ?? '', /storage/i);
});

test('Holt linear-trend detects accelerating demand velocity ahead of static average', () => {
  const accelerating = [5, 5, 6, 6, 7, 8, 9, 10, 11, 13, 15];
  const hw = holtLinearForecast(accelerating);

  assert.ok(
    hw.nextDayForecast > hw.baselineAvg * 1.4,
    `Expected Holt linear-trend (${hw.nextDayForecast}) > baseline (${hw.baselineAvg})`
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

  const nanImputed = imputeConsumptionSeries([NaN, null, 5], 5);
  assert.ok(
    nanImputed.series.every((value) => Number.isFinite(value)),
    'Imputation must never propagate NaN'
  );

  const flatForecast = holtLinearForecast([10, 10, 10, 10]);
  assert.ok(
    flatForecast.ci95[1] > flatForecast.ci95[0],
    'Constant series must not yield a zero-width confidence interval'
  );
});

test('Optimization engine enforces 7-day donor safety floor, FEFO savings, and therapeutic substitution', () => {
  const store = new SupplyStateStore();
  const snap = store.getSnapshot();

  const amoxProp = snap.proposals.find(
    (p) => p.targetFacilityId === 'fac-a' && p.sku === 'MED-AMX500'
  );
  assert.ok(amoxProp, 'Expected Amoxicillin 500mg proposal at Metro');
  assert.equal(amoxProp.recommendedOptionKind, 'therapeutic_substitution');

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
  const target = snap.proposals.find(
    (p) =>
      p.recommendedOptionKind === 'inter_facility_transfer' &&
      p.complianceChecks.every((check) => check.passed) &&
      p.options.find((o) => o.kind === 'inter_facility_transfer')?.feasible === true
  );
  assert.ok(target, 'Expected an approvable inter-facility transfer proposal');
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

test('Partial transfers and late procurement are never marked feasible', () => {
  const store = new SupplyStateStore();
  store.advanceDay(2);
  const snap = store.getSnapshot();

  const partialProposal = snap.proposals.find((proposal) => {
    const transfer = proposal.options.find((o) => o.kind === 'inter_facility_transfer');
    return transfer?.partialCoverage === true;
  });
  assert.ok(partialProposal, 'Expected at least one partial transfer scenario');
  const partialTransfer = partialProposal.options.find(
    (o) => o.kind === 'inter_facility_transfer'
  )!;
  assert.equal(partialTransfer.feasible, false);
  assert.ok((partialTransfer.unmetUnits ?? 0) > 0);

  const latePurchase = snap.proposals
    .flatMap((proposal) => proposal.options)
    .find(
      (option) =>
        option.kind === 'emergency_procurement' &&
        option.rejectionReasons.some((reason) =>
          reason.startsWith('WILL_STOCKOUT_BEFORE_ARRIVAL')
        )
    );
  assert.ok(latePurchase, 'Expected a procurement that cannot arrive before stockout');
  assert.equal(latePurchase.feasible, false);
});

test('Approval is blocked when the data-confidence guard fails', () => {
  const store = new SupplyStateStore();
  const snap = store.getSnapshot();
  const blocked = snap.proposals.find(
    (proposal) =>
      proposal.options.find(
        (option) => option.kind === 'inter_facility_transfer' && option.feasible
      ) &&
      proposal.complianceChecks.some(
        (check) => check.rule === 'DATA_CONFIDENCE_GUARD' && !check.passed
      )
  );
  assert.ok(blocked, 'Expected a feasible transfer with a failed data-confidence guard');
  assert.throws(
    () => store.approveProposal(blocked.id, 'inter_facility_transfer', 'Dr. Test Pharmacist'),
    /safety guardrails/i
  );
});

test('Snapshot cache is reused across reads and invalidated on mutation', () => {
  const store = new SupplyStateStore();
  const first = store.getSnapshot();
  const second = store.getSnapshot();
  assert.equal(second, first, 'repeated reads should reuse the cached snapshot');

  const advanced = store.advanceDay(1);
  assert.notEqual(advanced, first, 'mutation should invalidate the cache');
  assert.equal(store.getSnapshot(), advanced, 'the new snapshot should be cached again');
});

test('Therapeutic substitution requires clinical pharmacist sign-off and cold outage preserves route state', () => {
  const store = new SupplyStateStore();
  const snap = store.getSnapshot();
  const subProp = snap.proposals.find(
    (p) =>
      p.recommendedOptionKind === 'therapeutic_substitution' &&
      p.complianceChecks.every((c) => c.passed)
  );
  assert.ok(subProp, 'Expected an approvable therapeutic substitution proposal');

  assert.throws(
    () => store.approveProposal(subProp.id, 'therapeutic_substitution', 'Unauthorized Clerk'),
    /pharmacist\/clinician sign-off/i
  );

  const initialCryoActive = snap.routes
    .filter((r) => r.coldChainCapable && r.carrierLabel.toLowerCase().includes('cryo'))
    .map((r) => [r.id, r.active] as const);

  const outage = store.toggleScenario('cold_chain_offline');
  assert.ok(
    outage.routes
      .filter((r) => r.coldChainCapable && r.carrierLabel.toLowerCase().includes('cryo'))
      .every((r) => !r.active)
  );

  const restored = store.toggleScenario('cold_chain_offline');
  for (const [id, wasActive] of initialCryoActive) {
    assert.equal(restored.routes.find((r) => r.id === id)?.active, wasActive);
  }
});

test('CSV batch importer validates schema, applies 18-day safety floor to incomplete rows, and rejects bad data', () => {
  const store = new SupplyStateStore();
  const before = store.getSnapshot();

  const csvPayload = [
    'facility,sku,quantity,batchNumber,expiryDate,coldChainVerified',
    'HYD-D,MED-ORS,75,,,true',
    'HYD-F,MED-DOLO650,150,DOL-CSV-101,2027-07-01,true',
  ].join('\n');

  const result = store.importBatchesFromCsv(csvPayload);
  assert.equal(result.importedCount, 2);
  assert.equal(result.flaggedCount, 1);
  assert.equal(
    result.snapshot.kpis.incompleteRecordsGuarded,
    before.kpis.incompleteRecordsGuarded + 1
  );
  assert.equal(result.snapshot.auditLog[0]?.action, 'CSV_BATCH_IMPORTED');

  const parsed = parseClinicBatchCsv(csvPayload, SEED_FACILITIES, SEED_CATALOG, SIM_DATE);
  assert.equal(parsed.batches[0].imputedExpiry, true);
  assert.equal(parsed.batches[0].daysToExpiry, 18);
  assert.equal(parsed.batches[1].confidenceScore, 1);

  assert.throws(
    () =>
      parseClinicBatchCsv(
        'facility,sku,quantity\nUNKNOWN,MED-ORS,20',
        SEED_FACILITIES,
        SEED_CATALOG,
        SIM_DATE
      ),
    /unknown facility/i
  );

  assert.throws(
    () =>
      parseClinicBatchCsv(
        'facility,sku,quantity\nHYD-D,MED-FAKE,20',
        SEED_FACILITIES,
        SEED_CATALOG,
        SIM_DATE
      ),
    /unknown medicine SKU/i
  );

  assert.throws(
    () =>
      parseClinicBatchCsv(
        'facility,sku,quantity,expiryDate\nHYD-D,MED-ORS,20,2026-02-30',
        SEED_FACILITIES,
        SEED_CATALOG,
        SIM_DATE
      ),
    /calendar date/i
  );

  const oversizedRows = [
    'facility,sku,quantity',
    ...Array.from({ length: MAX_CSV_ROWS + 1 }, () => 'HYD-D,MED-ORS,10'),
  ].join('\n');
  assert.throws(
    () => parseClinicBatchCsv(oversizedRows, SEED_FACILITIES, SEED_CATALOG, SIM_DATE),
    /exceed/i
  );
});
