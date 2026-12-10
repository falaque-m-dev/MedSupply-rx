import { Facility, ForecastResult, PRIORITY_MED_SKUS } from '../../../shared/types';

const PRIORITY_INDEX = new Map<string, number>(
  PRIORITY_MED_SKUS.map((sku, idx) => [sku, idx])
);

export type RiskFilter = 'all' | 'critical' | 'warning' | 'nominal';

interface ForecastFilter {
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
  riskFilter: RiskFilter;
  search: string;
  facilityMap: Map<string, Facility>;
}

export function filterAndRankForecasts(
  forecasts: ForecastResult[],
  { selectedFacilityId, allowedFacilityIds, riskFilter, search, facilityMap }: ForecastFilter
): ForecastResult[] {
  const matching = forecasts.filter((f) => {
    if (selectedFacilityId && f.facilityId !== selectedFacilityId) return false;
    if (!selectedFacilityId && allowedFacilityIds && !allowedFacilityIds.has(f.facilityId))
      return false;
    if (riskFilter !== 'all' && f.riskLevel !== riskFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const fac = facilityMap.get(f.facilityId);
      return (
        f.medicineName.toLowerCase().includes(q) ||
        f.sku.toLowerCase().includes(q) ||
        f.facilityName.toLowerCase().includes(q) ||
        (fac?.city.toLowerCase().includes(q) ?? false) ||
        (fac?.zone.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const bestRowPerPrioritySku = new Map<string, ForecastResult>();
  for (const row of matching) {
    if (!PRIORITY_INDEX.has(row.sku)) continue;
    const existing = bestRowPerPrioritySku.get(row.sku);
    if (!existing || row.daysUntilStockout < existing.daysUntilStockout) {
      bestRowPerPrioritySku.set(row.sku, row);
    }
  }

  const topEightRows = PRIORITY_MED_SKUS.map((sku) => bestRowPerPrioritySku.get(sku)).filter(
    (r): r is ForecastResult => Boolean(r)
  );
  const topRowKeys = new Set(topEightRows.map((r) => `${r.facilityId}::${r.sku}`));

  const extraPriorityRows = matching
    .filter((r) => PRIORITY_INDEX.has(r.sku) && !topRowKeys.has(`${r.facilityId}::${r.sku}`))
    .sort((a, b) => {
      const diff = (PRIORITY_INDEX.get(a.sku) ?? 99) - (PRIORITY_INDEX.get(b.sku) ?? 99);
      return diff !== 0 ? diff : a.daysUntilStockout - b.daysUntilStockout;
    });

  const otherRows = matching
    .filter((r) => !PRIORITY_INDEX.has(r.sku))
    .sort((a, b) => a.daysUntilStockout - b.daysUntilStockout);

  return [...topEightRows, ...extraPriorityRows, ...otherRows];
}
