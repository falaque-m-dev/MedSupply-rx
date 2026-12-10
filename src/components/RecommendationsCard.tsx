import React, { useMemo } from 'react';
import { BellRing, CheckCircle2, Sparkles, Zap } from 'lucide-react';
import {
  ClinicalContextSignal,
  DecisionProposal,
  ShockScenario,
} from '../../shared/types';
import {
  RecommendationListItem,
  TONE_STYLES,
  describeProposalItem,
} from './recommendations/describeProposal';

interface RecommendationsCardProps {
  proposals: DecisionProposal[];
  scenarios?: ShockScenario[];
  clinicalSignals?: ClinicalContextSignal[];
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
  onSelectProposal: (proposal: DecisionProposal) => void;
  onViewTransferRoute?: (proposal: DecisionProposal) => void;
  onViewAllDecisions: () => void;
}

export const RecommendationsCard: React.FC<RecommendationsCardProps> = ({
  proposals,
  scenarios = [],
  clinicalSignals = [],
  selectedFacilityId,
  allowedFacilityIds,
  onSelectProposal,
  onViewTransferRoute,
  onViewAllDecisions,
}) => {
  const pending = useMemo(
    () =>
      proposals.filter(
        (p) =>
          p.status === 'pending' &&
          (!selectedFacilityId || p.targetFacilityId === selectedFacilityId) &&
          (!allowedFacilityIds || allowedFacilityIds.has(p.targetFacilityId))
      ),
    [proposals, selectedFacilityId, allowedFacilityIds]
  );

  const listItems = useMemo<RecommendationListItem[]>(() => {
    const items: RecommendationListItem[] = [];

    for (const sc of scenarios) {
      if (!sc.active) continue;
      if (selectedFacilityId && sc.affectedFacilityId && sc.affectedFacilityId !== selectedFacilityId) {
        continue;
      }
      if (!selectedFacilityId && allowedFacilityIds && sc.affectedFacilityId && !allowedFacilityIds.has(sc.affectedFacilityId)) {
        continue;
      }

      const matchingProp = pending.find(
        (p) =>
          (!sc.affectedFacilityId || p.targetFacilityId === sc.affectedFacilityId) &&
          (!sc.affectedCategories || sc.affectedCategories.includes(p.forecast.category))
      );

      items.push({
        id: `scenario-${sc.id}`,
        heading: `Scenario: ${sc.name}`,
        summary: sc.description,
        cta: matchingProp ? 'Inspect' : 'Queue',
        tone: 'amber',
        icon: <Zap className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />,
        onAction: () => {
          if (matchingProp) {
            onSelectProposal(matchingProp);
          } else {
            onViewAllDecisions();
          }
        },
      });
    }

    for (const prop of pending) {
      items.push(describeProposalItem(prop, onSelectProposal, onViewTransferRoute));
    }

    for (const sig of clinicalSignals) {
      if (!sig.active) continue;
      if (sig.facilityId !== 'all') {
        if (selectedFacilityId && sig.facilityId !== selectedFacilityId) continue;
        if (!selectedFacilityId && allowedFacilityIds && !allowedFacilityIds.has(sig.facilityId)) {
          continue;
        }
      }

      const impactParts: string[] = [];
      if (sig.demandMultiplier > 1) {
        impactParts.push(`+${Math.round((sig.demandMultiplier - 1) * 100)}% demand`);
      }
      if (sig.leadTimeBufferDays > 0) {
        impactParts.push(`+${sig.leadTimeBufferDays}d lead buffer`);
      }

      const matchingProp = pending.find(
        (p) =>
          (sig.facilityId === 'all' || p.targetFacilityId === sig.facilityId) &&
          (sig.category === 'all' || p.forecast.category === sig.category)
      );

      items.push({
        id: `signal-${sig.id}`,
        heading: `Advisory: ${sig.title}`,
        summary: impactParts.length > 0
          ? `${impactParts.join(' · ')} — ${sig.rationale || sig.rawText}`
          : sig.rationale || sig.rawText,
        cta: matchingProp ? 'Review' : 'Queue',
        tone: 'teal',
        icon: <BellRing className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 shrink-0" />,
        onAction: () => {
          if (matchingProp) {
            onSelectProposal(matchingProp);
          } else {
            onViewAllDecisions();
          }
        },
      });
    }

    return items;
  }, [
    scenarios,
    pending,
    clinicalSignals,
    selectedFacilityId,
    allowedFacilityIds,
    onSelectProposal,
    onViewTransferRoute,
    onViewAllDecisions,
  ]);

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-4 flex flex-col h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-teal-900 dark:text-teal-300 shrink-0" />
          </div>
          <h2 className="text-sm font-semibold text-teal-950 dark:text-slate-100 truncate">
            AI Recommendations
          </h2>
          {listItems.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-teal-900/10 dark:bg-teal-400/15 text-teal-900 dark:text-teal-200 tabular-nums shrink-0">
              {listItems.length}
            </span>
          )}
        </div>
        {pending.length > 0 && (
          <button
            type="button"
            onClick={onViewAllDecisions}
            className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Queue ({pending.length})
          </button>
        )}
      </div>

      <div className="mt-2.5 flex-1 min-h-[240px] xl:min-h-0 relative flex flex-col">
        <div className="flex-1 min-h-0 max-h-[340px] xl:max-h-none overflow-y-auto pr-1 space-y-2 xl:absolute xl:inset-0">
          {listItems.length === 0 ? (
            <div className="h-full min-h-[200px] p-4 bg-white/60 dark:bg-black/25 border border-white/70 dark:border-white/10 rounded-2xl text-center flex flex-col items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
              <div className="text-xs font-semibold text-teal-950 dark:text-white">
                All Critical Actions Completed
              </div>
              <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-1">
                Hospital medicine levels are currently protected.
              </p>
            </div>
          ) : (
            listItems.map((item, idx) => {
              const toneStyle = TONE_STYLES[item.tone];
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-2xl border ${toneStyle.card} flex items-center justify-between gap-2.5`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-mono font-semibold tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${toneStyle.numberBadge}`}
                    >
                      {idx + 1}
                    </span>
                    <div className="mt-1">{item.icon}</div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-teal-950 dark:text-white truncate">
                        {item.heading}
                      </div>
                      <p className="text-[11px] text-teal-900/80 dark:text-slate-300 mt-0.5 leading-snug line-clamp-2">
                        {item.summary}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onAction}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${toneStyle.button}`}
                  >
                    {item.cta}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
