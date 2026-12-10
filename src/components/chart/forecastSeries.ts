import { ForecastResult, PRIORITY_MED_SKUS } from '../../../shared/types';

export interface ChartPoint {
  x: number;
  y: number;
}

export const LINE_COLORS = ['#c2410c', '#1d4ed8', '#0f766e'];
export const LINE_DASH = [undefined, '7 4', '2 5'] as const;
export const MAX_CHART_DAYS = 16;
export const REORDER_ZONE_PCT = 15;
export const CHART_DAYS = [0, 3, 7, 10, 14] as const;
export const CHART_DAY_LABELS = ['Today', '3 Days', '7 Days', '10 Days', '14 Days'] as const;

const PRIORITY_SET = new Set<string>(PRIORITY_MED_SKUS);
const MAX_SCALE_DAYS = MAX_CHART_DAYS;

export function shortMedicineLabel(name: string): string {
  const base = name.split(' (')[0].trim();
  if (base.startsWith('Vitamin D3')) return 'Vit D3';
  if (base.startsWith('Vitamin B')) return 'Vit B';
  if (base.startsWith('Vitamin A')) return 'Vit A';
  if (base.startsWith('Electral ORS')) return 'ORS';
  if (base.startsWith('Cetirizine')) return 'Cetirizine';
  if (base.startsWith('Aspirin')) return 'Aspirin';
  return base;
}

export function selectTopSeries(
  forecasts: ForecastResult[],
  selectedFacilityId: string | null,
  allowedFacilityIds?: Set<string> | null
): ForecastResult[] {
  const scoped = selectedFacilityId
    ? forecasts.filter((f) => f.facilityId === selectedFacilityId)
    : allowedFacilityIds
      ? forecasts.filter((f) => allowedFacilityIds.has(f.facilityId))
      : forecasts;

  const prioritySorted = [...scoped]
    .filter((f) => PRIORITY_SET.has(f.sku))
    .sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);

  const chosen: ForecastResult[] = [];
  const seenSkus = new Set<string>();

  for (const item of prioritySorted) {
    if (!seenSkus.has(item.sku)) {
      chosen.push(item);
      seenSkus.add(item.sku);
      if (chosen.length === 3) break;
    }
  }

  if (chosen.length < 3) {
    const remaining = [...scoped].sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);
    for (const item of remaining) {
      if (!seenSkus.has(item.sku)) {
        chosen.push(item);
        seenSkus.add(item.sku);
        if (chosen.length === 3) break;
      }
    }
  }

  return chosen;
}

export function buildSeriesData(topSeries: ForecastResult[]) {
  return topSeries.map((item, idx) => {
    const startCoverageDays = Math.max(1, item.daysUntilStockout);
    const points = CHART_DAYS.map((d) => {
      const remainingDays = Math.max(0, startCoverageDays - d);
      const pct = Math.min(100, Math.round((remainingDays / MAX_SCALE_DAYS) * 100));
      const unitsLeft = Math.max(0, Math.round(item.currentStock - d * item.effectiveDailyDemand));
      return { day: d, pct, unitsLeft };
    });
    return {
      item,
      shortLabel: shortMedicineLabel(item.medicineName),
      color: LINE_COLORS[idx % LINE_COLORS.length],
      dash: LINE_DASH[idx % LINE_DASH.length],
      points,
    };
  });
}

export type SeriesData = ReturnType<typeof buildSeriesData>;

export function buildSmoothPath(pts: ChartPoint[]): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const curr = pts[i];
    const next = pts[i + 1];
    const midX = (curr.x + next.x) / 2;
    d += ` C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`;
  }
  return d;
}

export function buildAreaPath(pts: ChartPoint[], baselineY: number): string {
  if (pts.length === 0) return '';
  return `${buildSmoothPath(pts)} L ${pts[pts.length - 1].x} ${baselineY} L ${pts[0].x} ${baselineY} Z`;
}
