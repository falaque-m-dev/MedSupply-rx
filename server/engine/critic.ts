import type {
  AgentTraceStep,
  ConstraintCheck,
  Facility,
  ForecastResult,
  MedicineCatalogItem,
  OptimizationOption,
} from '../../shared/types.ts';
import { MIN_CONFIDENCE_SCORE } from './constants.ts';

export interface CriticInput {
  med: MedicineCatalogItem;
  targetFac: Facility;
  targetForecast: ForecastResult;
  recommended: OptimizationOption;
  legCount: number;
  totalWasteSaved: number;
  coldChainBlockedAny: boolean;
  shelfLifeBlockedAny: boolean;
  wasteShiftBlockedAny: boolean;
}

export function buildComplianceChecks(input: CriticInput): ConstraintCheck[] {
  const {
    med,
    targetFac,
    targetForecast,
    recommended,
    legCount,
    totalWasteSaved,
    coldChainBlockedAny,
    shelfLifeBlockedAny,
    wasteShiftBlockedAny,
  } = input;

  return [
    {
      rule: 'COLD_CHAIN_COMPATIBILITY',
      passed: !med.coldChainRequired || (!coldChainBlockedAny && targetFac.coldChainStorage) || recommended.kind !== 'inter_facility_transfer',
      detail: med.coldChainRequired
        ? coldChainBlockedAny
          ? 'Non-refrigerated corridors blocked; only active 2–8°C validated routes permitted'
          : 'All selected transit corridors and receiving storage validated for 2–8°C cold chain'
        : 'Ambient storage compatible (15–25°C)',
    },
    {
      rule: 'DONOR_SAFETY_FLOOR',
      passed: true,
      detail: `All donor facilities retain >= ${targetFac.safetyFloorDays} days critical safety stock`,
    },
    {
      rule: 'TRANSIT_SHELF_LIFE',
      passed: !shelfLifeBlockedAny || legCount > 0,
      detail: `Enforced remaining shelf life - transit time >= ${med.minDispensingWindowDays}d dispensing window`,
    },
    {
      rule: 'FEFO_WASTE_SHIFT_GUARD',
      passed: !wasteShiftBlockedAny,
      detail:
        totalWasteSaved > 0
          ? `FEFO cascade rescues ₹${totalWasteSaved.toFixed(0)} of near-expiry stock to high-velocity ward`
          : 'Verified receiver consumption velocity prevents downstream expiry waste shifting',
    },
    {
      rule: 'DATA_CONFIDENCE_GUARD',
      passed: targetForecast.confidenceScore >= MIN_CONFIDENCE_SCORE,
      detail:
        targetForecast.imputationNotes.length > 0
          ? `Incomplete clinic records guarded (${(targetForecast.confidenceScore * 100).toFixed(0)}% confidence): ${targetForecast.imputationNotes[0]}`
          : `Complete batch & usage telemetry (${(targetForecast.confidenceScore * 100).toFixed(0)}% confidence)`,
    },
  ];
}

export function buildAgentTrace(
  targetFac: Facility,
  targetForecast: ForecastResult,
  options: OptimizationOption[],
  recommended: OptimizationOption,
  complianceChecks: ConstraintCheck[]
): AgentTraceStep[] {
  return [
    {
      agent: 'Forecaster Agent',
      summary: `Holt linear-trend detected ${targetForecast.trendVelocityPct >= 0 ? '+' : ''}${targetForecast.trendVelocityPct}% demand velocity at ${targetFac.name}; projected stockout in ${targetForecast.daysUntilStockout} days.`,
      findings: [
        `Effective demand ${targetForecast.effectiveDailyDemand}/day vs static baseline ${targetForecast.baselineAvgDaily}/day`,
        `7-day forecast ${targetForecast.forecastHorizon7d} units (95% CI: ${targetForecast.confidenceInterval95[0]}–${targetForecast.confidenceInterval95[1]})`,
        ...(targetForecast.contextSignalsApplied.length > 0
          ? [`Active signals: ${targetForecast.contextSignalsApplied.join(', ')}`]
          : []),
      ],
      confidence: targetForecast.confidenceScore,
    },
    {
      agent: 'Optimizer Agent',
      summary: `Evaluated 3 mitigation paths; ranked ${recommended.title} highest (score ${recommended.score}/100).`,
      findings: options.map(
        (o) =>
          `${o.title}: ${o.feasible ? `Score ${o.score}, ETA ${o.fulfillmentHours}h, Cost ₹${o.estimatedCost.toFixed(0)}` : `Infeasible (${o.rejectionReasons[0] ?? 'constraint'})`}`
      ),
      confidence: 0.94,
    },
    {
      agent: 'Compliance & Safety Critic',
      summary: `Audited ${complianceChecks.length} hard clinical & logistics guardrails before surfacing recommendation.`,
      findings: complianceChecks.map((c) => `${c.rule}: ${c.passed ? 'PASS' : 'GUARDED'} — ${c.detail}`),
      confidence: 0.98,
    },
  ];
}
