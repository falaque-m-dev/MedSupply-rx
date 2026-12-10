import React from 'react';
import { OptimizationOption } from '../../../shared/types';

interface OptionCardProps {
  opt: OptimizationOption;
  isSelected: boolean;
  isRecommended: boolean;
  locked: boolean;
  selectedVendorName?: string;
  onSelectOption: () => void;
  onSelectVendor: (vendorName: string) => void;
}

export const OptionCard: React.FC<OptionCardProps> = ({
  opt,
  isSelected,
  isRecommended,
  locked,
  selectedVendorName,
  onSelectOption,
  onSelectVendor,
}) => {
  const isDisabled = !opt.feasible || locked;

  return (
  <div
    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
      !opt.feasible
        ? 'bg-white/35 dark:bg-black/15 border-teal-950/25 dark:border-white/20 border-dashed'
        : isSelected
          ? 'bg-white/95 dark:bg-teal-950/50 border-teal-700 dark:border-teal-400 ring-1 ring-teal-700 dark:ring-teal-400'
          : 'bg-white/60 dark:bg-black/20 border-white/75 dark:border-white/10 hover:bg-white/85 dark:hover:bg-white/5'
    }`}
  >
    <button
      type="button"
      disabled={isDisabled}
      aria-pressed={isSelected}
      onClick={onSelectOption}
      className="text-left flex-1 flex flex-col justify-between gap-3 cursor-pointer disabled:cursor-not-allowed"
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-teal-900/80 dark:text-slate-400">
          <span
            className={
              isRecommended
                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                : ''
            }
          >
            {isRecommended
              ? 'Recommended'
              : opt.feasible
                ? 'Available'
                : 'Blocked'}
          </span>
          <span className="font-mono tabular-nums text-teal-950 dark:text-slate-300">
            {opt.feasible ? `${opt.score}/100` : '—'}
          </span>
        </div>
        <div className="text-xs font-semibold text-teal-950 dark:text-white mt-1">
          {opt.title}
        </div>
        {opt.legs && opt.legs.length > 0 && (
          <div className="mt-2 space-y-1 text-[11px] text-teal-900/80 dark:text-slate-300">
            {opt.legs.map((l, idx) => (
              <div key={idx} className="font-mono">
                {l.quantity}u from {l.fromFacilityName} ({l.daysToExpiry}d exp)
              </div>
            ))}
          </div>
        )}
        {opt.substitutionDetail && (
          <div className="mt-2 text-[11px] text-teal-900/80 dark:text-slate-300">
            {opt.substitutionDetail.equivalenceNote}
          </div>
        )}
        {opt.procurementDetail && (
          <div className="mt-2 font-mono text-[11px] text-teal-900/80 dark:text-slate-300">
            Order {opt.procurementDetail.recommendedOrderQty}u · Lead{' '}
            {opt.procurementDetail.leadTimeDays +
              opt.procurementDetail.leadTimeBufferDays}
            d
          </div>
        )}
        {opt.rejectionReasons.length > 0 && (
          <div className="mt-2 text-[11px] text-rose-700 dark:text-rose-300">
            {opt.rejectionReasons[0]}
          </div>
        )}
      </div>
    </button>

    {opt.procurementDetail?.vendorQuotes &&
      opt.procurementDetail.vendorQuotes.length > 0 && (
        <div className="space-y-1 pt-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-teal-900/80 dark:text-slate-400">
            Compare Vendor Quotes
          </div>
          {opt.procurementDetail.vendorQuotes.map((q) => {
            const qActive =
              (selectedVendorName ?? opt.procurementDetail?.vendorName) ===
              q.vendorName;
            return (
              <button
                key={q.vendorName}
                type="button"
                disabled={locked}
                aria-pressed={qActive}
                onClick={() => onSelectVendor(q.vendorName)}
                className={`w-full px-2 py-1 rounded-lg border text-[10px] flex items-center justify-between gap-1.5 cursor-pointer disabled:cursor-not-allowed ${
                  qActive
                    ? 'bg-teal-900/10 dark:bg-teal-400/20 border-teal-700/40 dark:border-teal-400/50 text-teal-950 dark:text-white font-medium'
                    : 'bg-white/50 dark:bg-black/20 border-white/60 dark:border-white/10 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                <span className="truncate">{q.vendorName}</span>
                <span className="font-mono shrink-0">
                  {q.leadTimeDays + q.leadTimeBufferDays}d · ₹
                  {q.totalCost.toLocaleString('en-IN', {
                    maximumFractionDigits: 0,
                  })}
                </span>
              </button>
            );
          })}
        </div>
      )}

    <div className="pt-2 border-t border-teal-950/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums text-teal-950 dark:text-slate-200">
      <span>₹{opt.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
      <span>{opt.fulfillmentHours}h ETA</span>
      {opt.wasteSavedValue > 0 && (
        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
          +₹{opt.wasteSavedValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })} saved
        </span>
      )}
    </div>
  </div>
  );
};
