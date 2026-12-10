import type {
  ClinicalContextSignal,
  DecisionProposal,
  Facility,
  ForecastResult,
  InventoryBatch,
  MedicineCatalogItem,
  OptimizationOption,
  RouteEdge,
  ShockScenario,
} from '../../shared/types.ts';
import {
  MIN_TRANSFER_UNITS,
  NEAR_EXPIRY_PRIORITY_BASE,
  NEAR_EXPIRY_PRIORITY_PER_UNIT,
  NEAR_EXPIRY_TRIGGER_UNITS,
  STOCKOUT_TRIGGER_DAYS,
  TARGET_COVERAGE_DAYS,
} from './constants.ts';
import { buildAgentTrace, buildComplianceChecks } from './critic.ts';
import { MinHeap, SupplyGraph } from './dataStructures.ts';
import { buildProcurementOption } from './procurementOption.ts';
import { buildSubstitutionOption } from './substitutionOption.ts';
import { buildTransferOption } from './transferOption.ts';

export { buildExecutionPacket } from './packet.ts';

function urgencyScore(f: ForecastResult): number {
  return f.daysUntilStockout <= STOCKOUT_TRIGGER_DAYS
    ? f.daysUntilStockout
    : NEAR_EXPIRY_PRIORITY_BASE - f.nearExpiryUnits15to45d * NEAR_EXPIRY_PRIORITY_PER_UNIT;
}

export function generateProposals(
  facilities: Facility[],
  routes: RouteEdge[],
  catalog: MedicineCatalogItem[],
  batches: InventoryBatch[],
  forecasts: ForecastResult[],
  clinicalSignals: ClinicalContextSignal[],
  scenarios: ShockScenario[],
  simDate: string
): DecisionProposal[] {
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));
  const catalogMap = new Map(catalog.map((c) => [c.sku, c]));
  const forecastMap = new Map(forecasts.map((f) => [`${f.facilityId}::${f.sku}`, f]));

  const disableColdChainRoutes = scenarios.some(
    (s) => s.active && s.disableColdChainRoutes
  );
  const supplierDelayDays = scenarios.reduce(
    (sum, s) => (s.active && s.supplierDelayDays ? sum + s.supplierDelayDays : sum),
    0
  );
  const holidayBufferDays = clinicalSignals.reduce(
    (sum, s) => (s.active ? sum + s.leadTimeBufferDays : sum),
    0
  );

  const graph = new SupplyGraph(facilities, routes);

  const urgencyHeap = new MinHeap<ForecastResult>((a, b) => urgencyScore(a) - urgencyScore(b));

  for (const f of forecasts) {
    if (f.daysUntilStockout <= STOCKOUT_TRIGGER_DAYS || f.nearExpiryUnits15to45d >= NEAR_EXPIRY_TRIGGER_UNITS) {
      urgencyHeap.push(f);
    }
  }

  const allocatedFromBatch = new Map<string, number>();
  const allocatedFromFacilitySku = new Map<string, number>();

  const proposals: DecisionProposal[] = [];

  while (urgencyHeap.size > 0) {
    const targetForecast = urgencyHeap.pop()!;
    const targetFac = facilityMap.get(targetForecast.facilityId);
    const med = catalogMap.get(targetForecast.sku);
    if (!targetFac || !med) continue;

    const triggerType: DecisionProposal['triggerType'] =
      targetForecast.daysUntilStockout <= STOCKOUT_TRIGGER_DAYS ? 'stockout_risk' : 'fefo_expiry_rescue';

    const deficitRaw = Math.ceil(
      TARGET_COVERAGE_DAYS * targetForecast.effectiveDailyDemand - targetForecast.currentStock
    );
    const neededUnits = Math.max(MIN_TRANSFER_UNITS, deficitRaw);

    const transfer = buildTransferOption({
      facilities,
      batches,
      forecastMap,
      graph,
      disableColdChainRoutes,
      targetFac,
      med,
      targetForecast,
      neededUnits,
      allocatedFromBatch,
      allocatedFromFacilitySku,
    });

    const options: OptimizationOption[] = [
      transfer.option,
      buildSubstitutionOption(med, targetFac, neededUnits, catalogMap, forecastMap),
      buildProcurementOption(med, targetForecast, neededUnits, supplierDelayDays, holidayBufferDays),
    ];

    const feasibleOptions = options.filter((o) => o.feasible).sort((a, b) => b.score - a.score);
    const recommended =
      feasibleOptions[0] ??
      [...options].sort((a, b) => b.score - a.score)[0] ??
      options[0];

    const complianceChecks = buildComplianceChecks({
      med,
      targetFac,
      targetForecast,
      recommended,
      legCount: transfer.legs.length,
      totalWasteSaved: transfer.totalWasteSaved,
      coldChainBlockedAny: transfer.coldChainBlockedAny,
      shelfLifeBlockedAny: transfer.shelfLifeBlockedAny,
      wasteShiftBlockedAny: transfer.wasteShiftBlockedAny,
    });

    proposals.push({
      id: `PROP-${targetFac.code}-${med.sku}-${simDate}`,
      createdAt: new Date().toISOString(),
      targetFacilityId: targetFac.id,
      targetFacilityName: targetFac.name,
      sku: med.sku,
      medicineName: med.name,
      triggerType,
      urgencyScore: Math.max(
        10,
        Math.min(100, Math.round(100 - targetForecast.daysUntilStockout * 7))
      ),
      status: 'pending',
      forecast: targetForecast,
      options,
      recommendedOptionKind: recommended.kind,
      complianceChecks,
      agentTrace: buildAgentTrace(targetFac, targetForecast, options, recommended, complianceChecks),
    });
  }

  return proposals.sort((a, b) => b.urgencyScore - a.urgencyScore);
}
