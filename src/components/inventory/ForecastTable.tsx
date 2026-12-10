import React, { useState } from 'react';
import { ForecastResult } from '../../../shared/types';

interface ForecastTableProps {
  rows: ForecastResult[];
  mode: 'inventory' | 'predictions';
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onAdjustStock?: (
    facilityId: string,
    sku: string,
    deltaUnits: number,
    reason?: string
  ) => Promise<void>;
}

export const ForecastTable: React.FC<ForecastTableProps> = ({
  rows,
  mode,
  hasActiveFilters,
  onResetFilters,
  onAdjustStock,
}) => {
  const [busyKey, setBusyKey] = useState<string | null>(null);

  return (
    <div className="overflow-x-auto rounded-b-3xl">
      <table className="w-full text-xs text-left">
        <thead className="bg-white/45 dark:bg-black/20 text-teal-900/80 dark:text-slate-400 border-b border-teal-950/10 dark:border-white/10">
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
          {rows.map((row) => (
            <tr
              key={`${row.facilityId}-${row.sku}`}
              className="hover:bg-white/50 dark:hover:bg-white/5 transition-colors"
            >
              <td className="py-3 px-4">
                <div className="font-medium text-teal-950 dark:text-white">
                  {row.medicineName}
                </div>
                <div className="text-[11px] text-teal-900/80 dark:text-slate-400">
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
                <td className="py-3 px-4 text-right font-mono tabular-nums text-teal-900/80 dark:text-slate-400">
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
                      className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-mono text-[10.5px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                    >
                      +50u
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={(mode === 'predictions' ? 9 : 8) + (onAdjustStock ? 1 : 0)} className="py-8 text-center text-teal-900/80 dark:text-slate-400 space-y-2">
                <div>No inventory records match the current filter.</div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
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
  );
};
