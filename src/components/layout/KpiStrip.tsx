import React from 'react';
import { AlertTriangle, ArrowLeftRight, Clock, Pill } from 'lucide-react';
import { HyderabadZone, NetworkSnapshot } from '../../../shared/types';
import { useLanguage } from '../../hooks/useLanguage';
import { NavTab } from '../../hooks/useLiveDemo';

interface KpiStripProps {
  snapshot: NetworkSnapshot;
  selectedZone: HyderabadZone | null;
  totalTracked: number;
  atRiskCount: number;
  expiringSoonCount: number;
  scopedExpiryRiskValue: number;
  pendingTransfersCount: number;
  onSelectTab: (tab: NavTab) => void;
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  snapshot,
  selectedZone,
  totalTracked,
  atRiskCount,
  expiringSoonCount,
  scopedExpiryRiskValue,
  pendingTransfersCount,
  onSelectTab,
}) => {
  const { t } = useLanguage();
  return (
    <section
      aria-label={t('kpiAria')}
      data-tour-id="tour-kpis"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 rounded-xl"
    >
      <button
        type="button"
        onClick={() => onSelectTab('inventory')}
        className="text-start bg-white dark:bg-slate-900  border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-sm hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-xl p-4 flex items-center justify-between gap-4 transition-all"
      >
        <div>
          <div className="text-xs text-teal-900/80 dark:text-slate-400">
            {t('kpiTotal')}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
              {totalTracked}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
              {selectedZone
                ? selectedZone.split(' & ')[0]
                : t('nHospitals', { n: snapshot.facilities.length })}
            </span>
          </div>
        </div>
        <div className="hidden sm:flex w-11 h-11 rounded-full bg-teal-900/10 dark:bg-teal-400/15 items-center justify-center shrink-0">
          <Pill className="w-5 h-5 text-teal-900 dark:text-teal-300" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('predictions')}
        className="text-start bg-white dark:bg-slate-900  border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-sm hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-xl p-4 flex items-center justify-between gap-4 transition-all"
      >
        <div>
          <div className="text-xs text-teal-900/80 dark:text-slate-400">
            {t('kpiRisk')}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
              {atRiskCount}
            </span>
            <span className="text-xs text-rose-700 dark:text-rose-400 font-medium">
              {atRiskCount > 0 ? t('needsAction') : t('allSafe')}
            </span>
          </div>
        </div>
        <div className="hidden sm:flex w-11 h-11 rounded-full bg-rose-500/15 dark:bg-rose-500/20 items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('inventory')}
        title={
          snapshot.kpis.expiryWastageSaved > 0
            ? t('rescuedTitle', { value: snapshot.kpis.expiryWastageSaved.toLocaleString('en-IN') })
            : undefined
        }
        className="text-start bg-white dark:bg-slate-900  border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-sm hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-xl p-4 flex items-center justify-between gap-4 transition-all"
      >
        <div>
          <div className="text-xs text-teal-900/80 dark:text-slate-400">
            {t('kpiExpiring')}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
              {expiringSoonCount}
            </span>
            <span className="text-xs text-amber-700 dark:text-amber-300 font-mono tabular-nums font-medium">
              {t('atRiskValue', { value: scopedExpiryRiskValue.toLocaleString('en-IN') })}
            </span>
          </div>
        </div>
        <div className="hidden sm:flex w-11 h-11 rounded-full bg-amber-500/15 dark:bg-amber-500/20 items-center justify-center shrink-0">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab('redistribution')}
        className="text-start bg-white dark:bg-slate-900  border border-slate-200 dark:border-white/10 shadow-sm dark:shadow-sm hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-xl p-4 flex items-center justify-between gap-4 transition-all"
      >
        <div>
          <div className="text-xs text-teal-900/80 dark:text-slate-400">
            {t('kpiTransfers')}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
              {pendingTransfersCount}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums font-medium">
              {t('nPrevented', { n: snapshot.kpis.stockoutsPrevented })}
            </span>
          </div>
        </div>
        <div className="hidden sm:flex w-11 h-11 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 items-center justify-center shrink-0">
          <ArrowLeftRight className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
        </div>
      </button>
    </section>
  );
};
