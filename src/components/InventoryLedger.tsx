import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Search, ShieldAlert, Upload, X } from 'lucide-react';
import {
  Facility,
  ForecastResult,
  HyderabadZone,
  InventoryBatch,
  PRIORITY_MED_SKUS,
} from '../../shared/types';
import {
  downloadCsv,
  exportInventoryForecastsCsv,
  SAMPLE_CLINIC_CSV,
} from '../utils/csv';
import { GlassSelect } from './GlassSelect';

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

const PRIORITY_INDEX = new Map<string, number>(
  PRIORITY_MED_SKUS.map((sku, idx) => [sku, idx])
);

const HYDERABAD_ZONES: HyderabadZone[] = [
  'Charminar & Old City',
  'Jubilee & Banjara Hills',
  'Secunderabad & Begumpet',
  'Somajiguda & Ameerpet',
  'Gachibowli & HITEC City',
  'Balanagar & Kukatpally',
];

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
  const [riskFilter, setRiskFilter] = useState<'all' | 'critical' | 'warning' | 'nominal'>('all');
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchNoInput, setBatchNoInput] = useState('');
  const [expiryInput, setExpiryInput] = useState('2027-04-15');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const facilityMap = useMemo(
    () => new Map<string, Facility>(facilities.map((f) => [f.id, f])),
    [facilities]
  );

  const filteredForecasts = useMemo(() => {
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
  }, [forecasts, selectedFacilityId, allowedFacilityIds, riskFilter, search, facilityMap]);

  const incompleteBatches = batches.filter(
    (b) =>
      !b.quarantined &&
      b.quantity > 0 &&
      (b.missingFields.length > 0 || b.daysToExpiry <= 20) &&
      (!selectedFacilityId || b.facilityId === selectedFacilityId) &&
      (selectedFacilityId || !allowedFacilityIds || allowedFacilityIds.has(b.facilityId))
  );

  const handleSaveBatch = async (batchId: string) => {
    setVerifyError(null);
    if (!batchNoInput.trim()) {
      setVerifyError('Enter a valid physical batch number.');
      return;
    }
    try {
      await onVerifyBatch(batchId, batchNoInput.trim(), expiryInput);
      setEditingBatchId(null);
      setBatchNoInput('');
    } catch (err) {
      setVerifyError((err as Error).message);
    }
  };

  const handleCsvFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !onImportCsv) return;

    if (file.size > 65_536) {
      setCsvFeedback({
        kind: 'error',
        message: 'CSV file exceeds the 64 KB limit. Split clinic exports into smaller batches.',
      });
      return;
    }

    setImportingCsv(true);
    setCsvFeedback(null);
    try {
      const text = await file.text();
      const result = await onImportCsv(text);
      const flaggedSuffix =
        result.flaggedCount > 0
          ? ` (${result.flaggedCount} missing batch/expiry fields placed under 18d safety limit)`
          : '';
      setCsvFeedback({
        kind: 'success',
        message: `Imported ${result.importedCount} clinic batch record${result.importedCount === 1 ? '' : 's'}${flaggedSuffix}.`,
      });
    } catch (err) {
      setCsvFeedback({
        kind: 'error',
        message: (err as Error).message || 'Could not import CSV file.',
      });
    } finally {
      setImportingCsv(false);
    }
  };

  const handleExportInventoryCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    downloadCsv(
      `medsupply-${mode}-${today}.csv`,
      exportInventoryForecastsCsv(filteredForecasts)
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-visible">
        <div className="relative z-20 p-5 rounded-t-3xl border-b border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-teal-950 dark:text-white">
              {mode === 'predictions'
                ? '14-Day Usage & Stockout Predictions'
                : 'Hospital Medicine Inventory'}
            </h2>
            <p className="text-xs text-teal-900/75 dark:text-slate-400 mt-0.5">
              {mode === 'predictions'
                ? 'Tracks accelerating daily usage and clinical outbreak signals ahead of static averages'
                : 'Current stock counts, days of supply remaining, and expiring batches across Hyderabad'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onSelectZone && (
              <div className="min-w-[185px]">
                <GlassSelect
                  ariaLabel="Filter by Hyderabad Zone"
                  value={selectedZone ?? ''}
                  onChange={(val) =>
                    onSelectZone((val || null) as HyderabadZone | null)
                  }
                  buttonClassName="py-1.5 text-xs rounded-full"
                  options={[
                    {
                      value: '',
                      label: 'All 6 Zones',
                      sublabel: `${facilities.length} Hyderabad facilities`,
                    },
                    ...HYDERABAD_ZONES.map((z) => ({
                      value: z,
                      label: z,
                      sublabel: `${facilities.filter((f) => f.zone === z).length} facilities`,
                    })),
                  ]}
                />
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-teal-900/50 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search medicines, areas, or hospitals"
                placeholder="Search medicine, area, or hospital..."
                className="pl-9 pr-7 py-2 text-xs bg-white/70 dark:bg-black/25 border border-white/80 dark:border-white/15 rounded-full text-teal-950 dark:text-slate-100 placeholder:text-teal-900/50 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400 w-56"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-teal-900/50 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-white/60 dark:bg-black/25 border border-white/80 dark:border-white/10 rounded-full">
              {(['all', 'critical', 'warning', 'nominal'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setRiskFilter(tier)}
                  className={`px-3 py-1 text-xs font-medium rounded-full capitalize transition-colors whitespace-nowrap shrink-0 ${
                    riskFilter === tier
                      ? 'bg-[#0b2824] dark:bg-teal-600 text-white'
                      : 'text-teal-900/75 dark:text-slate-300 hover:text-teal-950 dark:hover:text-white'
                  }`}
                >
                  {tier === 'nominal' ? 'Healthy' : tier === 'warning' ? 'Watch' : tier}
                </button>
              ))}
            </div>

            {mode === 'inventory' && onImportCsv && (
              <>
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="Import clinic batch CSV file"
                  onChange={handleCsvFileChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => downloadCsv('hyderabad-clinic-sample.csv', SAMPLE_CLINIC_CSV)}
                  className="px-3 py-1.5 text-xs font-medium bg-white/70 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Sample CSV
                </button>
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => csvInputRef.current?.click()}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-600 rounded-full hover:bg-[#123d37] dark:hover:bg-teal-500 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {importingCsv ? 'Importing...' : 'Import CSV'}
                </button>
              </>
            )}

            <button
              type="button"
              disabled={filteredForecasts.length === 0}
              onClick={handleExportInventoryCsv}
              className="px-3 py-1.5 text-xs font-medium bg-white/70 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-full hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {csvFeedback && (
          <div
            role={csvFeedback.kind === 'error' ? 'alert' : 'status'}
            className={`px-5 py-2.5 text-xs flex items-center justify-between gap-3 border-b ${
              csvFeedback.kind === 'error'
                ? 'bg-rose-500/10 border-rose-500/20 text-rose-900 dark:text-rose-200'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            <span>{csvFeedback.message}</span>
            <button
              type="button"
              aria-label="Dismiss CSV message"
              onClick={() => setCsvFeedback(null)}
              className="text-current opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="overflow-x-auto rounded-b-3xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-white/45 dark:bg-black/20 text-teal-900/75 dark:text-slate-400 border-b border-teal-950/10 dark:border-white/10">
              <tr>
                <th scope="col" className="py-3 px-4 font-medium">Medicine & Hospital</th>
                <th scope="col" className="py-3 px-4 font-medium text-right">In Stock</th>
                <th scope="col" className="py-3 px-4 font-medium text-right">Daily Usage</th>
                <th scope="col" className="py-3 px-4 font-medium text-right">Usage Trend</th>
                {mode === 'predictions' && (
                  <th scope="col" className="py-3 px-4 font-medium text-right">7-Day Range</th>
                )}
                <th scope="col" className="py-3 px-4 font-medium text-right">Days Left</th>
                <th scope="col" className="py-3 px-4 font-medium text-right">Expiring Value</th>
                <th scope="col" className="py-3 px-4 font-medium text-right">Record Quality</th>
                <th scope="col" className="py-3 px-4 font-medium">Status</th>
                {onAdjustStock && (
                  <th scope="col" className="py-3 px-4 font-medium text-right">Simulate Stock</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-teal-950/10 dark:divide-white/10">
              {filteredForecasts.map((row) => (
                <tr
                  key={`${row.facilityId}-${row.sku}`}
                  className="hover:bg-white/50 dark:hover:bg-white/5 transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-medium text-teal-950 dark:text-white">
                      {row.medicineName}
                    </div>
                    <div className="text-[11px] text-teal-900/70 dark:text-slate-400">
                      {row.facilityName}
                      {row.coldChainRequired ? ' · Refrigerated (2–8°C)' : ''}
                    </div>
                    {row.imputationNotes.length > 0 && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                        {row.imputationNotes[0]}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-teal-950 dark:text-white">
                    {row.currentStock}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-900 dark:text-slate-200">
                    {row.effectiveDailyDemand.toFixed(1)}/day
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-mono tabular-nums ${
                      row.trendVelocityPct >= 6
                        ? 'text-rose-700 dark:text-rose-400 font-semibold'
                        : 'text-teal-900/80 dark:text-slate-300'
                    }`}
                  >
                    {row.trendVelocityPct >= 0 ? '+' : ''}
                    {row.trendVelocityPct}%
                  </td>
                  {mode === 'predictions' && (
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-900/70 dark:text-slate-400">
                      {row.confidenceInterval95[0]}–{row.confidenceInterval95[1]}u
                    </td>
                  )}
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-teal-950 dark:text-white">
                    {row.daysUntilStockout}d
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-900 dark:text-slate-300">
                    {row.expiryRiskValue > 0
                      ? `₹${row.expiryRiskValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
                      : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-900 dark:text-slate-300">
                    {(row.confidenceScore * 100).toFixed(0)}%
                  </td>
                  <td className="py-3 px-4 font-medium">
                    <span
                      className={
                        row.riskLevel === 'critical'
                          ? 'text-rose-700 dark:text-rose-400'
                          : row.riskLevel === 'warning'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {row.riskLevel === 'critical'
                        ? 'At Risk'
                        : row.riskLevel === 'warning'
                          ? 'Watch'
                          : 'Healthy'}
                    </span>
                  </td>
                  {onAdjustStock && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyKey === `${row.facilityId}-${row.sku}`}
                          onClick={async () => {
                            const key = `${row.facilityId}-${row.sku}`;
                            setBusyKey(key);
                            try {
                              await onAdjustStock(
                                row.facilityId,
                                row.sku,
                                -25,
                                'Simulated emergency surge / batch drop'
                              );
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          title="Simulate sudden 25-unit stock drop"
                          className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-mono text-[10.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                          -25u
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `${row.facilityId}-${row.sku}`}
                          onClick={async () => {
                            const key = `${row.facilityId}-${row.sku}`;
                            setBusyKey(key);
                            try {
                              await onAdjustStock(
                                row.facilityId,
                                row.sku,
                                50,
                                'Simulated emergency restock'
                              );
                            } finally {
                              setBusyKey(null);
                            }
                          }}
                          title="Simulate 50-unit emergency restock"
                          className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-mono text-[10.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                          +50u
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filteredForecasts.length === 0 && (
                <tr>
                  <td colSpan={(mode === 'predictions' ? 9 : 8) + (onAdjustStock ? 1 : 0)} className="py-8 text-center text-teal-900/70 dark:text-slate-400 space-y-2">
                    <div>No inventory records match the current filter.</div>
                    {(search.trim() || riskFilter !== 'all' || selectedZone) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setRiskFilter('all');
                          if (onSelectZone && selectedZone) onSelectZone(null);
                        }}
                        className="text-xs font-medium text-teal-800 dark:text-teal-300 hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-hidden">
        <div className="p-5 border-b border-teal-950/10 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-teal-950 dark:text-white">
                Expiring &amp; Unverified Clinic Records ({incompleteBatches.length})
              </h3>
              <p className="text-xs text-teal-900/75 dark:text-slate-400 mt-0.5">
                Missing batch logs get a safe 18-day limit until verified, or can be quarantined to recover vendor credit.
              </p>
            </div>
          </div>
        </div>

        {incompleteBatches.length === 0 ? (
          <div className="p-6 text-xs text-teal-900 dark:text-slate-300 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            All clinic batch records are verified and complete.
          </div>
        ) : (
          <div className="divide-y divide-teal-950/10 dark:divide-white/10">
            {incompleteBatches.map((b) => (
              <div
                key={b.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="font-semibold text-teal-950 dark:text-white">
                    {facilityMap.get(b.facilityId)?.name ?? b.facilityId} · {b.sku}
                  </div>
                  <div className="text-teal-900/75 dark:text-slate-400 mt-0.5 font-mono">
                    {b.quantity} units ·{' '}
                    {b.missingFields.length > 0
                      ? `Missing: ${b.missingFields.join(', ')}`
                      : `Expiring in ${b.daysToExpiry}d`}{' '}
                    · Shelf Limit: {b.daysToExpiry}d
                  </div>
                </div>

                {editingBatchId === b.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={batchNoInput}
                      onChange={(e) => setBatchNoInput(e.target.value)}
                      aria-label="Batch number"
                      placeholder="Batch # (e.g. CEF-CHM-882)"
                      className="px-3 py-1.5 bg-white/80 dark:bg-black/30 border border-teal-950/15 dark:border-white/15 rounded-xl text-xs font-mono text-teal-950 dark:text-white w-44"
                    />
                    <input
                      type="date"
                      value={expiryInput}
                      onChange={(e) => setExpiryInput(e.target.value)}
                      aria-label="Batch expiry date"
                      className="px-3 py-1.5 bg-white/80 dark:bg-black/30 border border-teal-950/15 dark:border-white/15 rounded-xl text-xs font-mono text-teal-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveBatch(b.id)}
                      className="px-3.5 py-1.5 bg-[#0b2824] dark:bg-teal-600 text-white rounded-xl font-medium hover:bg-[#123d37] dark:hover:bg-teal-500 whitespace-nowrap shrink-0"
                    >
                      Save Record
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBatchId(null);
                        setVerifyError(null);
                      }}
                      className="px-2.5 py-1.5 text-teal-900/70 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    {verifyError && (
                      <span className="text-rose-700 dark:text-rose-400 w-full">{verifyError}</span>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {onQuarantineBatch && (
                      <button
                        type="button"
                        disabled={busyKey === b.id}
                        onClick={async () => {
                          setBusyKey(b.id);
                          try {
                            await onQuarantineBatch(b.id);
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="px-3 py-1.5 bg-amber-500/15 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/30 rounded-xl font-medium hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        Quarantine / Credit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBatchId(b.id);
                        setBatchNoInput(b.batchNumber ?? '');
                      }}
                      className="px-3.5 py-1.5 bg-white/75 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-xl font-medium hover:bg-white dark:hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Verify Batch Details
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
