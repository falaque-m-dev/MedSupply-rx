import React from 'react';
import { OptimizationOption } from '../../../shared/types';

interface ModalOptionRowProps {
  opt: OptimizationOption;
  selected: boolean;
  isRecommended: boolean;
  disabled: boolean;
  pending: boolean;
  selectedVendorName?: string;
  onChoose: () => void;
  onSelectVendor: (vendorName: string) => void;
}

export const ModalOptionRow: React.FC<ModalOptionRowProps> = ({
  opt,
  selected,
  isRecommended: isRec,
  disabled: isDisabled,
  pending,
  selectedVendorName,
  onChoose,
  onSelectVendor,
}) => {
  return (
    <div
      className={`w-full rounded-2xl border transition-all p-4 space-y-2.5 ${
        !opt.feasible
          ? 'bg-white/40 dark:bg-black/15 border-teal-950/25 dark:border-white/20 border-dashed'
          : selected
            ? 'bg-white dark:bg-teal-950/50 border-teal-700 dark:border-teal-400 ring-1 ring-teal-700 dark:ring-teal-400'
            : 'bg-white/65 dark:bg-black/20 border-white/80 dark:border-white/10 hover:bg-white dark:hover:bg-white/5'
      }`}
    >
      <button
        type="button"
        disabled={isDisabled}
        aria-pressed={selected}
        onClick={onChoose}
        className="w-full text-left flex items-start justify-between gap-4 disabled:cursor-not-allowed cursor-pointer"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-teal-950 dark:text-white">
              {opt.title}
            </span>
            {isRec && opt.feasible && (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                · Best Option
              </span>
            )}
            {!opt.feasible && (
              <span className="text-rose-700 dark:text-rose-400 font-medium">
                · Blocked by Safety Rule
              </span>
            )}
          </div>

          {opt.legs && opt.legs.length > 0 && (
            <p className="text-xs text-teal-900/80 dark:text-slate-300">
              {opt.legs
                .map(
                  (l) =>
                    `Move ${l.quantity} units from ${l.fromFacilityName} (arrives in ${l.transitHours}h, donor keeps ${l.donorRemainingDaysAfter}d buffer)`
                )
                .join(' · ')}
            </p>
          )}
          {opt.substitutionDetail && (
            <p className="text-xs text-teal-900/80 dark:text-slate-300">
              {opt.substitutionDetail.equivalenceNote} (uses{' '}
              {opt.substitutionDetail.unitsConsumed} reserve units on-site)
            </p>
          )}
          {opt.procurementDetail && (
            <p className="text-xs text-teal-900/80 dark:text-slate-300">
              Order {opt.procurementDetail.recommendedOrderQty} units from{' '}
              {selectedVendorName ?? opt.procurementDetail.vendorName} (delivery in{' '}
              {opt.procurementDetail.leadTimeDays +
                opt.procurementDetail.leadTimeBufferDays}{' '}
              days)
            </p>
          )}
          {opt.rejectionReasons.length > 0 && (
            <p className="text-xs text-rose-700 dark:text-rose-300">
              {opt.rejectionReasons[0]}
            </p>
          )}
        </div>

        <div className="text-right shrink-0 font-mono tabular-nums text-xs">
          <div className="text-teal-950 dark:text-white font-semibold">
            ₹{opt.estimatedCost.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </div>
          <div className="text-teal-900/80 dark:text-slate-400">
            {opt.fulfillmentHours}h ETA
          </div>
          {opt.wasteSavedValue > 0 && (
            <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
              Saves ₹{opt.wasteSavedValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
          )}
        </div>
      </button>

      {opt.procurementDetail?.vendorQuotes &&
        opt.procurementDetail.vendorQuotes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-teal-950/10 dark:border-white/10">
            {opt.procurementDetail.vendorQuotes.map((q) => {
              const isQSelected =
                (selectedVendorName ?? opt.procurementDetail?.vendorName) ===
                q.vendorName;
              return (
                <button
                  key={q.vendorName}
                  type="button"
                  disabled={!pending}
                  aria-pressed={isQSelected}
                  onClick={() => onSelectVendor(q.vendorName)}
                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-mono transition-colors cursor-pointer disabled:cursor-not-allowed ${
                    isQSelected
                      ? 'bg-teal-900/10 dark:bg-teal-400/20 border-teal-700/40 dark:border-teal-400/50 text-teal-950 dark:text-white font-semibold'
                      : 'bg-white/60 dark:bg-black/25 border-white/70 dark:border-white/10 text-teal-900/80 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  {q.vendorName.split(' ')[0]} ·{' '}
                  {q.leadTimeDays + q.leadTimeBufferDays}d · ₹
                  {q.totalCost.toLocaleString('en-IN', {
                    maximumFractionDigits: 0,
                  })}{' '}
                  ({q.reliabilityPct}%)
                </button>
              );
            })}
          </div>
        )}
    </div>
  );
};
