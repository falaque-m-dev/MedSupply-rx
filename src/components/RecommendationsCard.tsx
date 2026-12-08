import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { DecisionProposal } from '../../shared/types';

interface RecommendationsCardProps {
  proposals: DecisionProposal[];
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
  onSelectProposal: (proposal: DecisionProposal) => void;
  onViewTransferRoute?: (proposal: DecisionProposal) => void;
  onViewAllDecisions: () => void;
}

export const RecommendationsCard: React.FC<RecommendationsCardProps> = ({
  proposals,
  selectedFacilityId,
  allowedFacilityIds,
  onSelectProposal,
  onViewTransferRoute,
  onViewAllDecisions,
}) => {
  const pending = proposals.filter(
    (p) =>
      p.status === 'pending' &&
      (!selectedFacilityId || p.targetFacilityId === selectedFacilityId) &&
      (!allowedFacilityIds || allowedFacilityIds.has(p.targetFacilityId))
  );

  const stockoutCard =
    pending.find((p) => p.forecast.riskLevel === 'critical') ?? pending[0];
  const transferCard =
    pending.find(
      (p) =>
        p.id !== stockoutCard?.id &&
        p.recommendedOptionKind === 'inter_facility_transfer'
    ) ?? pending[1];
  const thirdCard =
    pending.find(
      (p) => p.id !== stockoutCard?.id && p.id !== transferCard?.id
    ) ?? pending[2];

  const cards = [stockoutCard, transferCard, thirdCard].filter(
    (c): c is DecisionProposal => Boolean(c)
  );

  const describeRecommendation = (prop: DecisionProposal, slotIdx: number) => {
    const rec = prop.options.find((o) => o.kind === prop.recommendedOptionKind);
    if (slotIdx === 0) {
      return {
        heading: `Prevent Stockout: ${prop.medicineName}`,
        summary: `${prop.targetFacilityName} may run out in ${prop.forecast.daysUntilStockout} days.`,
        cta: 'Take Action',
        tone: 'red' as const,
        icon: <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />,
      };
    }

    if (rec?.kind === 'inter_facility_transfer' && rec.legs && rec.legs.length > 0) {
      const total = rec.legs.reduce((s, l) => s + l.quantity, 0);
      const fromText =
        rec.legs.length > 1
          ? `${rec.legs.length} donor facilities`
          : rec.legs[0].fromFacilityName;
      return {
        heading: 'Redistribute Resources',
        summary: `Transfer ${total} units of ${prop.medicineName} from ${fromText} to ${prop.targetFacilityName}.`,
        cta: 'View Plan',
        tone: 'green' as const,
        icon: <ArrowLeftRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />,
      };
    }

    if (rec?.kind === 'therapeutic_substitution' && rec.substitutionDetail) {
      return {
        heading: 'Therapeutic Substitution',
        summary: `Use ${rec.substitutionDetail.unitsConsumed} reserve ${rec.substitutionDetail.sourceName} on-site at ${prop.targetFacilityName}.`,
        cta: 'Review',
        tone: 'slate' as const,
        icon: <CalendarClock className="w-4 h-4 text-teal-800 dark:text-teal-300 shrink-0" />,
      };
    }

    const leadDays = rec?.procurementDetail
      ? rec.procurementDetail.leadTimeDays + rec.procurementDetail.leadTimeBufferDays
      : 4;
    const qty = rec?.procurementDetail?.recommendedOrderQty ?? 120;
    return {
      heading: 'Procurement Suggestion',
      summary: `Order ${qty} units of ${prop.medicineName} for ${prop.targetFacilityName} (Lead Time: ${leadDays} days).`,
      cta: 'Review',
      tone: 'slate' as const,
      icon: <CalendarClock className="w-4 h-4 text-teal-800 dark:text-teal-300 shrink-0" />,
    };
  };

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-5 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-teal-900 dark:text-teal-300 shrink-0" />
          </div>
          <h2 className="text-sm font-semibold text-teal-950 dark:text-slate-100">
            AI Recommendations
          </h2>
        </div>
        {pending.length > 3 && (
          <button
            type="button"
            onClick={onViewAllDecisions}
            className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0"
          >
            View all ({pending.length})
          </button>
        )}
      </div>

      <div className="mt-3 space-y-3 flex-1 flex flex-col justify-center">
        {cards.length === 0 ? (
          <div className="p-5 bg-white/60 dark:bg-black/25 border border-white/70 dark:border-white/10 rounded-2xl text-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
            <div className="text-xs font-semibold text-teal-950 dark:text-white">
              All Critical Actions Completed
            </div>
            <p className="text-xs text-teal-900/70 dark:text-slate-400 mt-1">
              Hospital medicine levels are currently protected.
            </p>
          </div>
        ) : (
          cards.map((prop, idx) => {
            const info = describeRecommendation(prop, idx);
            const cardBg =
              info.tone === 'red'
                ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-800/60'
                : info.tone === 'green'
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/60'
                  : 'bg-white/65 dark:bg-black/25 border-white/80 dark:border-white/10';

            const btnColors =
              info.tone === 'red'
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : info.tone === 'green'
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-[#0b2824] hover:bg-[#123d37] dark:bg-teal-600 dark:hover:bg-teal-500 text-white';

            return (
              <div
                key={prop.id}
                className={`p-3.5 rounded-2xl border ${cardBg} flex items-center justify-between gap-3`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5">{info.icon}</div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-teal-950 dark:text-white truncate">
                      {info.heading}
                    </div>
                    <p className="text-[11px] text-teal-900/75 dark:text-slate-300 mt-0.5 leading-snug line-clamp-2">
                      {info.summary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (info.cta === 'View Plan' && onViewTransferRoute) {
                      onViewTransferRoute(prop);
                    } else {
                      onSelectProposal(prop);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${btnColors}`}
                >
                  {info.cta}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
