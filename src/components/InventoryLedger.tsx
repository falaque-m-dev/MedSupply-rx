import React, { useEffect, useMemo, useState } from 'react';
import { Facility, ForecastResult, HyderabadZone, InventoryBatch } from '../../shared/types';
import { downloadCsv, exportInventoryForecastsCsv } from '../utils/csv';
import { ForecastTable } from './inventory/ForecastTable';
import { LedgerToolbar } from './inventory/LedgerToolbar';
import { UnverifiedBatchesPanel } from './inventory/UnverifiedBatchesPanel';
import { RiskFilter, filterAndRankForecasts } from './inventory/filterForecasts';

interface InventoryLedgerProps {
  facilities: Facility[];
  forecasts: ForecastResult[];
  batches: InventoryBatch[];
  selectedFacilityId: string | null;
  selectedZone?: HyderabadZone | null;
  onSelectZone?: (zone: HyderabadZone | null) => void;
  allowedFacilityIds?: Set<string> | null;
  mode: 'inventory' | 'predictions';
  initialSearch?: string;
  onVerifyBatch: (
    batchId: string,
    batchNumber: string,
    expiryDate: string
  ) => Promise<void>;
  onAdjustStock?: (
    facilityId: string,
    sku: string,
    deltaUnits: number,
    reason?: string
  ) => Promise<void>;
  onQuarantineBatch?: (batchId: string) => Promise<void>;
  onImportCsv?: (
    csvText: string
  ) => Promise<{ importedCount: number; flaggedCount: number }>;
}

export const InventoryLedger: React.FC<InventoryLedgerProps> = ({
  facilities,
  forecasts,
  batches,
  selectedFacilityId,
  selectedZone = null,
  onSelectZone,
  allowedFacilityIds,
  mode,
  initialSearch = '',
  onVerifyBatch,
  onAdjustStock,
  onQuarantineBatch,
  onImportCsv,
}) => {
  const [search, setSearch] = useState(initialSearch);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const facilityMap = useMemo(
    () => new Map<string, Facility>(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const filteredForecasts = useMemo(
    () =>
      filterAndRankForecasts(forecasts, {
        selectedFacilityId,
        allowedFacilityIds,
        riskFilter,
        search,
        facilityMap,
      }),
    [forecasts, selectedFacilityId, allowedFacilityIds, riskFilter, search, facilityMap]
  );

  const incompleteBatches = batches.filter(
    (b) =>
      !b.quarantined &&
      b.quantity > 0 &&
      (b.missingFields.length > 0 || b.daysToExpiry <= 20) &&
      (!selectedFacilityId || b.facilityId === selectedFacilityId) &&
      (selectedFacilityId || !allowedFacilityIds || allowedFacilityIds.has(b.facilityId))
  );

  const handleExportInventoryCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    downloadCsv(
      `medsupply-${mode}-${today}.csv`,
      exportInventoryForecastsCsv(filteredForecasts)
    );
  };

  const handleResetFilters = () => {
    setSearch('');
    setRiskFilter('all');
    if (onSelectZone && selectedZone) onSelectZone(null);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-visible">
        <LedgerToolbar
          mode={mode}
          facilities={facilities}
          selectedZone={selectedZone}
          onSelectZone={onSelectZone}
          search={search}
          onSearchChange={setSearch}
          riskFilter={riskFilter}
          onRiskFilterChange={setRiskFilter}
          exportDisabled={filteredForecasts.length === 0}
          onExportCsv={handleExportInventoryCsv}
          onImportCsv={onImportCsv}
        />
        <ForecastTable
          rows={filteredForecasts}
          mode={mode}
          hasActiveFilters={Boolean(search.trim() || riskFilter !== 'all' || selectedZone)}
          onResetFilters={handleResetFilters}
          onAdjustStock={onAdjustStock}
        />
      </div>

      <UnverifiedBatchesPanel
        batches={incompleteBatches}
        facilityMap={facilityMap}
        onVerifyBatch={onVerifyBatch}
        onQuarantineBatch={onQuarantineBatch}
      />
    </div>
  );
};
