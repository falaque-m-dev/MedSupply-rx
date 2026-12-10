import type {
  AuditEvent,
  ForecastResult,
  InventoryBatch,
  RouteEdge,
} from '../../shared/types.ts';
import { sanitizeBatch } from './imputation.ts';
import { deductFefo } from './inventoryOps.ts';
import type { CityPack } from './cities/cityPack.ts';

export function makeAuditEvent(actor: string, action: string, detail: string): AuditEvent {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    detail,
  };
}

export function createSeedState(pack: CityPack, simDate: string) {
  return {
    city: structuredClone(pack.info),
    facilities: structuredClone(pack.facilities),
    routes: structuredClone(pack.routes),
    catalog: structuredClone(pack.catalog),
    batches: pack.batches.map((b) => sanitizeBatch(structuredClone(b), simDate)),
    consumption: structuredClone(pack.consumption),
    scenarios: structuredClone(pack.scenarios),
    clinicalSignals: structuredClone(pack.signals),
  };
}

export function addDaysIso(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function dispenseDays(
  batches: InventoryBatch[],
  forecasts: ForecastResult[],
  stepDays: number
): number {
  let totalDispensed = 0;
  for (const forecast of forecasts) {
    const toDeduct = Math.round(forecast.effectiveDailyDemand * stepDays);
    if (toDeduct <= 0) continue;
    totalDispensed += deductFefo(batches, forecast.facilityId, forecast.sku, toDeduct);
  }

  for (const batch of batches) {
    if (!batch.expiryDate && batch.imputedExpiry) {
      batch.daysToExpiry = Math.max(0, batch.daysToExpiry - stepDays);
    }
  }
  return totalDispensed;
}

export function createAdjustmentBatch(
  facilityId: string,
  sku: string,
  quantity: number,
  simDate: string
): InventoryBatch {
  return {
    id: `bat-adj-${Date.now().toString(36)}`,
    facilityId,
    sku,
    batchNumber: `SIM-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    quantity,
    expiryDate: addDaysIso(simDate, 180),
    daysToExpiry: 180,
    imputedExpiry: false,
    missingFields: [],
    confidenceScore: 1,
    coldChainVerified: true,
    receivedDate: simDate,
  };
}

export function syncColdChainRoutes(
  routes: RouteEdge[],
  outageActive: boolean,
  previousActive: Map<string, boolean>
): void {
  for (const r of routes) {
    if (!r.coldChainCapable || !r.carrierLabel.toLowerCase().includes('cryo')) continue;
    if (outageActive) {
      if (!previousActive.has(r.id)) previousActive.set(r.id, r.active);
      r.active = false;
    } else {
      r.active = previousActive.get(r.id) ?? true;
      previousActive.delete(r.id);
    }
  }
}
