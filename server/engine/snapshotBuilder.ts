import type {
  AuditEvent,
  CityInfo,
  ClinicalContextSignal,
  ConsumptionRecord,
  DecisionProposal,
  ExecutionPacket,
  Facility,
  InventoryBatch,
  MedicineCatalogItem,
  NetworkKPIs,
  NetworkSnapshot,
  RouteEdge,
  ShockScenario,
} from '../../shared/types.ts';
import { computeForecasts, sanitizeBatch } from './forecaster.ts';
import { generateProposals } from './optimizer.ts';

export interface StoreState {
  city: CityInfo;
  facilities: Facility[];
  routes: RouteEdge[];
  catalog: MedicineCatalogItem[];
  batches: InventoryBatch[];
  consumption: ConsumptionRecord[];
  scenarios: ShockScenario[];
  clinicalSignals: ClinicalContextSignal[];
  executedPackets: ExecutionPacket[];
  auditLog: AuditEvent[];
  decisionStatusOverrides: Map<
    string,
    { status: DecisionProposal['status']; executionPacket?: ExecutionPacket }
  >;
  currentSimDate: string;
  stockoutsPrevented: number;
  expiryWastageSaved: number;
  approvedFulfillmentHours: number[];
}

export function buildSnapshot(s: StoreState): NetworkSnapshot {
  const sanitizedBatches = s.batches.map((b) => sanitizeBatch(b, s.currentSimDate));
  const forecasts = computeForecasts(
    s.facilities,
    s.catalog,
    sanitizedBatches,
    s.consumption,
    s.clinicalSignals,
    s.scenarios
  );

  const rawProposals = generateProposals(
    s.facilities,
    s.routes,
    s.catalog,
    sanitizedBatches,
    forecasts,
    s.clinicalSignals,
    s.scenarios,
    s.currentSimDate
  );

  const proposals = rawProposals.map((p) => {
    const override = s.decisionStatusOverrides.get(p.id);
    if (!override) return p;
    return {
      ...p,
      status: override.status,
      executionPacket: override.executionPacket,
    };
  });

  const incompleteRecordsGuarded =
    sanitizedBatches.filter((b) => !b.quarantined && b.missingFields.length > 0).length +
    s.consumption.filter((c) => c.dailySeries.some((v) => v === null)).length;

  const activeCriticalAlerts = forecasts.filter((f) => f.riskLevel === 'critical').length;
  const avgFulfillmentHours =
    s.approvedFulfillmentHours.length > 0
      ? Number(
          (
            s.approvedFulfillmentHours.reduce((a, b) => a + b, 0) /
            s.approvedFulfillmentHours.length
          ).toFixed(1)
        )
      : 0;

  const coldChainOffline = s.scenarios.some(
    (s) => s.id === 'cold_chain_offline' && s.active
  );
  const activeShockPenalty =
    s.scenarios.filter((s) => s.active).length * 4 + (coldChainOffline ? 6 : 0);
  const resilienceRaw = Math.max(
    52,
    Math.min(
      99,
      Math.round(96 - activeCriticalAlerts * 4.5 - activeShockPenalty + s.executedPackets.length * 3.5)
    )
  );

  const kpis: NetworkKPIs = {
    stockoutsPrevented: s.stockoutsPrevented,
    expiryWastageSaved: Number(s.expiryWastageSaved.toFixed(2)),
    avgFulfillmentHours,
    networkResilienceScore: resilienceRaw,
    activeCriticalAlerts,
    incompleteRecordsGuarded,
    approvedActionsCount: s.executedPackets.length,
  };

  const snapshot: NetworkSnapshot = {
    city: s.city,
    currentSimDate: s.currentSimDate,
    currencySymbol: '₹',
    facilities: s.facilities,
    routes: s.routes,
    catalog: s.catalog,
    batches: sanitizedBatches,
    forecasts,
    proposals,
    scenarios: s.scenarios,
    clinicalSignals: s.clinicalSignals,
    kpis,
    auditLog: [...s.auditLog].slice(0, 25),
    executedPackets: [...s.executedPackets],
  };
  return snapshot;
}
