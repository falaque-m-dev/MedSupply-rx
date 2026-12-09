import {
  ClinicalContextSignal,
  ConsumptionRecord,
  Facility,
  ForecastResult,
  InventoryBatch,
  MedicineCatalogItem,
  ShockScenario,
} from '../../shared/types.ts';

const MS_PER_DAY = 86_400_000;
const DEFAULT_CONSERVATIVE_EXPIRY_DAYS = 18;

export function diffDays(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}

/**
 * Safely sanitizes incomplete clinic batch records:
 * - Missing expiryDate: conservatively assigns 18 days shelf life for FEFO gating and lowers confidence
 * - Missing batchNumber: flags for pharmacist physical verification before dispatch
 */
export function sanitizeBatch(raw: InventoryBatch, simDate: string): InventoryBatch {
  const missingFields: string[] = [];
  let confidence = 1.0;

  let daysToExpiry = raw.daysToExpiry;
  let imputedExpiry = false;

  if (!raw.expiryDate) {
    missingFields.push('expiryDate');
    daysToExpiry =
      raw.imputedExpiry && raw.daysToExpiry >= 0
        ? raw.daysToExpiry
        : DEFAULT_CONSERVATIVE_EXPIRY_DAYS;
    imputedExpiry = true;
    confidence -= 0.25;
  } else {
    daysToExpiry = diffDays(simDate, raw.expiryDate);
  }

  if (!raw.batchNumber || raw.batchNumber.trim() === '') {
    missingFields.push('batchNumber');
    confidence -= 0.15;
  }

  if (!raw.coldChainVerified) {
    missingFields.push('coldChainLog');
    confidence -= 0.1;
  }

  return {
    ...raw,
    daysToExpiry,
    imputedExpiry,
    missingFields,
    confidenceScore: Math.max(0.25, Number(confidence.toFixed(2))),
  };
}

export interface ImputedSeriesResult {
  series: number[];
  completeness: number;
  missingCount: number;
  notes: string[];
}

export function imputeConsumptionSeries(
  rawSeries: Array<number | null>,
  peerFallbackDaily: number
): ImputedSeriesResult {
  const validValues = rawSeries.filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);
  const missingCount = rawSeries.length - validValues.length;
  const completeness = rawSeries.length > 0 ? validValues.length / rawSeries.length : 0;

  if (validValues.length === 0) {
    const filled = rawSeries.map(() => Math.max(1, peerFallbackDaily));
    return {
      series: filled,
      completeness: 0,
      missingCount: rawSeries.length,
      notes: [
        `No local usage logs found; imputed ${peerFallbackDaily.toFixed(1)} units/day from peer-facility baseline`,
      ],
    };
  }

  const localMean = validValues.reduce((a, b) => a + b, 0) / validValues.length;
  const blendedAnchor = missingCount > 3 ? (localMean + peerFallbackDaily) / 2 : localMean;

  const isValidValue = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

  const filled = rawSeries.map((val, idx) => {
    if (isValidValue(val)) return val;

    let prev: number | null = null;
    for (let i = idx - 1; i >= 0; i--) {
      if (isValidValue(rawSeries[i])) {
        prev = rawSeries[i];
        break;
      }
    }

    let next: number | null = null;
    for (let i = idx + 1; i < rawSeries.length; i++) {
      if (isValidValue(rawSeries[i])) {
        next = rawSeries[i];
        break;
      }
    }

    if (prev !== null && next !== null) return Number(((prev + next) / 2).toFixed(1));
    if (prev !== null) return prev;
    if (next !== null) return next;
    return Number(blendedAnchor.toFixed(1));
  });

  const safeFilled = filled.map((value) =>
    Number.isFinite(value) ? Math.max(0, value) : Math.max(1, peerFallbackDaily)
  );

  const notes: string[] = [];
  if (missingCount > 0) {
    notes.push(
      `Imputed ${missingCount} missing daily log${missingCount > 1 ? 's' : ''} using local interpolation + peer anchor`
    );
  }

  return {
    series: safeFilled,
    completeness,
    missingCount,
    notes,
  };
}

export interface HoltLinearOutput {
  level: number;
  trend: number;
  nextDayForecast: number;
  horizon7d: number;
  ci95: [number, number];
  baselineAvg: number;
  trendVelocityPct: number;
}

/**
 * Holt's Linear Trend (Double Exponential Smoothing)
 * Captures sudden acceleration in daily clinical consumption before 30-day static averages react.
 */
export function holtLinearForecast(
  series: number[],
  alpha = 0.42,
  beta = 0.28
): HoltLinearOutput {
  if (series.length === 0) {
    return {
      level: 0,
      trend: 0,
      nextDayForecast: 0,
      horizon7d: 0,
      ci95: [0, 0],
      baselineAvg: 0,
      trendVelocityPct: 0,
    };
  }

  const cleanSeries = series.map((value) =>
    Number.isFinite(value) ? Math.max(0, value) : 0
  );
  const baselineAvg = cleanSeries.reduce((a, b) => a + b, 0) / cleanSeries.length;
  if (cleanSeries.length === 1) {
    const val = Math.max(0.5, cleanSeries[0]);
    return {
      level: val,
      trend: 0,
      nextDayForecast: val,
      horizon7d: val * 7,
      ci95: [val * 5.5, val * 8.5],
      baselineAvg: val,
      trendVelocityPct: 0,
    };
  }

  let level = cleanSeries[0];
  let trend = cleanSeries[1] - cleanSeries[0];
  const squaredErrors: number[] = [];

  for (let t = 1; t < cleanSeries.length; t++) {
    const forecast = Math.max(0.1, level + trend);
    const actual = cleanSeries[t];
    squaredErrors.push((actual - forecast) ** 2);

    const prevLevel = level;
    level = alpha * actual + (1 - alpha) * (level + trend);
    trend = beta * (level - prevLevel) + (1 - beta) * trend;
  }

  const nextDayForecast = Math.max(0.5, level + trend);
  let horizon7d = 0;
  for (let h = 1; h <= 7; h++) {
    horizon7d += Math.max(0.5, level + h * trend);
  }

  const rmse = Math.max(
    0.5,
    squaredErrors.length > 0
      ? Math.sqrt(squaredErrors.reduce((a, b) => a + b, 0) / squaredErrors.length)
      : nextDayForecast * 0.15
  );

  const margin = 1.96 * rmse * Math.sqrt(7);
  const ciLow = Math.max(0, Number((horizon7d - margin).toFixed(1)));
  const ciHigh = Number((horizon7d + margin).toFixed(1));

  // Recent 3-day vs prior 7-day slope indicator
  const trendVelocityPct =
    level > 0.1 ? Number(((trend / level) * 100).toFixed(1)) : 0;

  return {
    level: Number(level.toFixed(2)),
    trend: Number(trend.toFixed(2)),
    nextDayForecast: Number(nextDayForecast.toFixed(2)),
    horizon7d: Number(horizon7d.toFixed(1)),
    ci95: [ciLow, ciHigh],
    baselineAvg: Number(baselineAvg.toFixed(2)),
    trendVelocityPct,
  };
}

export function computeForecasts(
  facilities: Facility[],
  catalog: MedicineCatalogItem[],
  batches: InventoryBatch[],
  consumptionRecords: ConsumptionRecord[],
  clinicalSignals: ClinicalContextSignal[],
  scenarios: ShockScenario[]
): ForecastResult[] {
  const catalogMap = new Map(catalog.map((c) => [c.sku, c]));
  const facilityMap = new Map(facilities.map((f) => [f.id, f]));

  // Compute peer daily median per SKU for safe imputation
  const skuMeans = new Map<string, number[]>();
  for (const rec of consumptionRecords) {
    const valid = rec.dailySeries.filter((v): v is number => v !== null && v >= 0);
    if (valid.length > 0) {
      const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
      const arr = skuMeans.get(rec.sku) ?? [];
      arr.push(mean);
      skuMeans.set(rec.sku, arr);
    }
  }

  const results: ForecastResult[] = [];

  for (const rec of consumptionRecords) {
    const facility = facilityMap.get(rec.facilityId);
    const med = catalogMap.get(rec.sku);
    if (!facility || !med) continue;

    const peerArr = skuMeans.get(rec.sku) ?? [10];
    const sortedPeers = [...peerArr].sort((a, b) => a - b);
    const peerMedian = sortedPeers[Math.floor(sortedPeers.length / 2)] ?? 10;

    const imputed = imputeConsumptionSeries(rec.dailySeries, peerMedian);
    const hw = holtLinearForecast(imputed.series);

    // Apply clinical signals + active Digital Twin shock scenarios
    let demandMultiplier = 1.0;
    const appliedSignals: string[] = [];

    for (const sig of clinicalSignals) {
      if (!sig.active) continue;
      const facMatch = sig.facilityId === 'all' || sig.facilityId === facility.id;
      const catMatch = sig.category === 'all' || sig.category === med.category;
      if (facMatch && catMatch && sig.demandMultiplier !== 1) {
        demandMultiplier *= sig.demandMultiplier;
        appliedSignals.push(`${sig.title} (×${sig.demandMultiplier.toFixed(2)})`);
      }
    }

    for (const sc of scenarios) {
      if (!sc.active) continue;
      const facMatch = !sc.affectedFacilityId || sc.affectedFacilityId === facility.id;
      const catMatch =
        !sc.affectedCategories || sc.affectedCategories.includes(med.category);
      if (facMatch && catMatch && sc.demandMultiplier && sc.demandMultiplier > 1) {
        demandMultiplier *= sc.demandMultiplier;
        appliedSignals.push(`${sc.name} (×${sc.demandMultiplier.toFixed(2)})`);
      }
    }

    const effectiveDailyDemand = Number((hw.nextDayForecast * demandMultiplier).toFixed(2));
    const adjustedHorizon7d = Number((hw.horizon7d * demandMultiplier).toFixed(1));
    const adjustedCi: [number, number] = [
      Number((hw.ci95[0] * demandMultiplier).toFixed(1)),
      Number((hw.ci95[1] * demandMultiplier).toFixed(1)),
    ];

    const facBatches = batches.filter(
      (b) =>
        b.facilityId === facility.id &&
        b.sku === med.sku &&
        b.quantity > 0 &&
        !b.quarantined
    );
    const currentStock = facBatches.reduce((sum, b) => sum + b.quantity, 0);

    const nearExpiryBatches = facBatches.filter(
      (b) => b.daysToExpiry >= 1 && b.daysToExpiry <= 45
    );
    const nearExpiryUnits15to45d = nearExpiryBatches.reduce((sum, b) => sum + b.quantity, 0);
    const expiryRiskValue = Number((nearExpiryUnits15to45d * med.unitCost).toFixed(2));

    const daysUntilStockout =
      effectiveDailyDemand > 0.05
        ? Number((currentStock / effectiveDailyDemand).toFixed(1))
        : 99;

    const batchConfidence =
      facBatches.length > 0
        ? facBatches.reduce((s, b) => s + b.confidenceScore, 0) / facBatches.length
        : 0.9;
    const historyConfidence = 0.55 + 0.45 * imputed.completeness;
    const confidenceScore = Number(Math.min(batchConfidence, historyConfidence).toFixed(2));

    const imputationNotes = [...imputed.notes];
    for (const b of facBatches) {
      if (b.missingFields.length > 0) {
        imputationNotes.push(
          `Batch ${b.batchNumber ?? b.id} missing ${b.missingFields.join(', ')} (confidence ${(
            b.confidenceScore * 100
          ).toFixed(0)}%)`
        );
      }
    }

    let riskLevel: ForecastResult['riskLevel'] = 'nominal';
    if (daysUntilStockout <= 5.5) {
      riskLevel = 'critical';
    } else if (daysUntilStockout <= 9.5 || nearExpiryUnits15to45d >= 25) {
      riskLevel = 'warning';
    }

    results.push({
      facilityId: facility.id,
      facilityName: facility.name,
      sku: med.sku,
      medicineName: med.name,
      category: med.category,
      coldChainRequired: med.coldChainRequired,
      currentStock,
      baselineAvgDaily: hw.baselineAvg,
      effectiveDailyDemand,
      holtLinearLevel: hw.level,
      holtLinearTrend: hw.trend,
      trendVelocityPct: hw.trendVelocityPct,
      forecastHorizon7d: adjustedHorizon7d,
      confidenceInterval95: adjustedCi,
      daysUntilStockout,
      confidenceScore,
      riskLevel,
      contextSignalsApplied: appliedSignals,
      imputationNotes,
      nearExpiryUnits15to45d,
      expiryRiskValue,
    });
  }

  return results.sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);
}
