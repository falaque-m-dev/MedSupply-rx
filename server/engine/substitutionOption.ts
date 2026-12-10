import type {
  Facility,
  ForecastResult,
  MedicineCatalogItem,
  OptimizationOption,
} from '../../shared/types.ts';
import { weightedScore } from './constants.ts';

export function buildSubstitutionOption(
  med: MedicineCatalogItem,
  targetFac: Facility,
  neededUnits: number,
  catalogMap: Map<string, MedicineCatalogItem>,
  forecastMap: Map<string, ForecastResult>
): OptimizationOption {
  let bestSubOption: OptimizationOption | null = null;
  for (const eq of med.therapeuticEquivalents) {
    if (!Number.isFinite(eq.conversionRatio) || eq.conversionRatio <= 0) continue;
    const subMed = catalogMap.get(eq.targetSku);
    const subForecast = forecastMap.get(`${targetFac.id}::${eq.targetSku}`);
    if (!subMed || !subForecast) continue;

    const subSafetyFloor = Math.ceil(targetFac.safetyFloorDays * subForecast.effectiveDailyDemand);
    const subSurplus = Math.floor(subForecast.currentStock - subSafetyFloor);
    const unitsNeededInSub = neededUnits * eq.conversionRatio;

    if (subSurplus >= eq.conversionRatio * 5) {
      const usableSubUnits = Math.min(subSurplus, unitsNeededInSub);
      const equivPrimary = Math.floor(usableSubUnits / eq.conversionRatio);
      const fullyCoversNeed = equivPrimary >= neededUnits;
      const incrementalCost = Number(
        Math.max(0, usableSubUnits * subMed.unitCost - equivPrimary * med.unitCost).toFixed(2)
      );
      const subScore = weightedScore(
        98,
        Math.max(50, 95 - incrementalCost * 0.02),
        45,
        fullyCoversNeed ? 92 : 74
      );

      const candidate: OptimizationOption = {
        kind: 'therapeutic_substitution',
        title: `Local Therapeutic Substitution (${subMed.name})`,
        score: subScore,
        estimatedCost: incrementalCost,
        fulfillmentHours: 1,
        wasteSavedValue: 0,
        feasible: fullyCoversNeed,
        rejectionReasons: fullyCoversNeed
          ? []
          : [
              `Partial substitution only: covers ${equivPrimary}/${neededUnits} equivalent units; remainder must be sourced separately`,
            ],
        partialCoverage: !fullyCoversNeed,
        unmetUnits: Math.max(0, neededUnits - equivPrimary),
        substitutionDetail: {
          sourceSku: subMed.sku,
          sourceName: subMed.name,
          unitsConsumed: usableSubUnits,
          equivalentPrimaryUnits: equivPrimary,
          conversionRatio: eq.conversionRatio,
          equivalenceNote: eq.equivalenceNote,
          requiresPharmacistSignOff: eq.requiresPharmacistSignOff,
        },
      };

      if (!bestSubOption || candidate.score > bestSubOption.score) {
        bestSubOption = candidate;
      }
    }
  }

  return (
    bestSubOption ?? {
      kind: 'therapeutic_substitution',
      title: 'Local Therapeutic Substitution',
      score: 0,
      estimatedCost: 0,
      fulfillmentHours: 1,
      wasteSavedValue: 0,
      feasible: false,
      rejectionReasons:
        med.therapeuticEquivalents.length === 0
          ? [`No approved clinical therapeutic equivalent configured for ${med.name}`]
          : ['Local equivalent inventory is below the 7-day hospital safety buffer'],
    }
  );
}
