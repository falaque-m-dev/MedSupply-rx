import type { InventoryBatch } from '../../shared/types.ts';

const MS_PER_DAY = 86_400_000;
const DEFAULT_CONSERVATIVE_EXPIRY_DAYS = 18;

export function diffDays(fromIso: string, toIso: string): number {
  const from = new Date(`${fromIso}T00:00:00Z`).getTime();
  const to = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}

export function sanitizeBatch(raw: InventoryBatch, simDate: string): InventoryBatch {
  const missingFields: string[] = [];
  let confidence = 1.0;

  let daysToExpiry: number;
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
