import React from 'react';
import { ChevronRight } from 'lucide-react';
import { DecisionProposal } from '../../../shared/types';

interface ProposalListProps {
  proposals: DecisionProposal[];
  activeId?: string;
  title: string;
  onSelect: (id: string) => void;
}

export const ProposalList: React.FC<ProposalListProps> = ({ proposals, activeId, title, onSelect }) => (
      <div className="lg:col-span-4 bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-teal-950/10 dark:border-white/10">
          <h2 className="text-sm font-semibold text-teal-950 dark:text-white">
            {title}
          </h2>
          <p className="text-xs text-teal-900/80 dark:text-slate-400">
            {proposals.filter((p) => p.status === 'pending').length} waiting for review
          </p>
        </div>

        <div className="divide-y divide-teal-950/10 dark:divide-white/10 max-h-[600px] overflow-y-auto mb-2 mr-1.5">
          {proposals.map((prop) => {
            const isActive = prop.id === activeId;
            const riskColor =
              prop.forecast.riskLevel === 'critical'
                ? 'text-rose-700 dark:text-rose-400'
                : prop.forecast.riskLevel === 'warning'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400';

            return (
              <button
                key={prop.id}
                type="button"
                onClick={() => onSelect(prop.id)}
                className={`w-full text-left px-5 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                  isActive
                    ? 'bg-white/70 dark:bg-white/10'
                    : 'hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-teal-900/80 dark:text-slate-400 truncate">
                    {prop.targetFacilityName} ·{' '}
                    <span className={`font-semibold ${riskColor}`}>
                      {prop.forecast.daysUntilStockout}d left
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-teal-950 dark:text-white mt-0.5 truncate">
                    {prop.medicineName}
                  </div>
                  <div className="text-xs text-teal-900/80 dark:text-slate-400 mt-1 font-mono tabular-nums">
                    {prop.forecast.currentStock} in stock ·{' '}
                    {prop.status === 'approved'
                      ? 'Approved'
                      : prop.status === 'rejected'
                        ? 'Dismissed'
                        : 'Needs Review'}
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 mt-1 shrink-0 ${
                    isActive
                      ? 'text-teal-800 dark:text-teal-300'
                      : 'text-teal-900/80 dark:text-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>
);
