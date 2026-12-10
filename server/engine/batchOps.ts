import type { AuditEvent } from '../../shared/types.ts';
import { parseClinicBatchCsv } from './csv.ts';
import { deductFefo } from './inventoryOps.ts';
import type { StoreState } from './snapshotBuilder.ts';
import { createAdjustmentBatch, makeAuditEvent } from './stateMutations.ts';

export function adjustStock(
  s: StoreState,
  facilityId: string,
  sku: string,
  deltaUnits: number,
  reason: string
): AuditEvent | null {
  const fac = s.facilities.find((f) => f.id === facilityId);
  const med = s.catalog.find((m) => m.sku === sku);
  if (!fac || !med) throw new Error('Facility or medicine SKU not found.');

  const delta = Math.round(deltaUnits);
  if (delta === 0) return null;

  if (delta < 0) deductFefo(s.batches, facilityId, sku, -delta);
  else s.batches.push(createAdjustmentBatch(facilityId, sku, delta, s.currentSimDate));

  return makeAuditEvent(
    'Pharmacy Simulation',
    'INVENTORY_ADJUSTED',
    `${delta > 0 ? '+' : ''}${delta} units of ${med.name} at ${fac.name} (${reason}).`
  );
}

export function quarantineBatch(s: StoreState, batchId: string, reason: string): AuditEvent | null {
  const batch = s.batches.find((b) => b.id === batchId);
  if (!batch) throw new Error(`Batch not found: ${batchId}`);
  if (batch.quarantined) return null;

  const med = s.catalog.find((c) => c.sku === batch.sku);
  const fac = s.facilities.find((f) => f.id === batch.facilityId);
  const recoveredQty = batch.quantity;
  const creditSaved = Number((recoveredQty * (med?.unitCost ?? 100) * 0.6).toFixed(2));

  batch.quarantined = true;
  batch.quantity = 0;
  s.expiryWastageSaved += creditSaved;

  return makeAuditEvent(
    'Pharmacist Safety Guard',
    'BATCH_QUARANTINED',
    `Quarantined ${recoveredQty}u of ${med?.name ?? batch.sku} at ${fac?.name ?? batch.facilityId} (₹${creditSaved.toLocaleString('en-IN')} vendor credit recovered; ${reason}).`
  );
}

export function verifyBatch(
  s: StoreState,
  batchId: string,
  batchNumber: string,
  expiryDate: string
): AuditEvent {
  const batch = s.batches.find((b) => b.id === batchId);
  if (!batch) throw new Error(`Batch not found: ${batchId}`);
  batch.batchNumber = batchNumber.trim();
  batch.expiryDate = expiryDate;
  batch.imputedExpiry = false;
  batch.missingFields = [];
  batch.confidenceScore = 1;

  return makeAuditEvent(
    'Clinic Pharmacist',
    'RECORD_VERIFIED',
    `Verified batch ${batch.batchNumber} (expiry ${expiryDate}) at ${batch.facilityId}`
  );
}

export function importCsvBatches(s: StoreState, csvText: string) {
  const { batches, flaggedCount } = parseClinicBatchCsv(
    csvText,
    s.facilities,
    s.catalog,
    s.currentSimDate
  );
  s.batches.push(...batches);

  const event = makeAuditEvent(
    'Clinic CSV Import',
    'CSV_BATCH_IMPORTED',
    `Imported ${batches.length} clinic batch record${batches.length === 1 ? '' : 's'} via CSV (${flaggedCount} flagged for pharmacist safety review).`
  );
  return { event, importedCount: batches.length, flaggedCount };
}
