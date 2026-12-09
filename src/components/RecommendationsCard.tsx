import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ClinicalContextSignal,
  DecisionProposal,
  ShockScenario,
} from '../../shared/types';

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

type CardTone = 'red' | 'green' | 'amber' | 'teal' | 'slate';

interface RecommendationListItem {
  id: string;
  heading: string;
  summary: string;
  cta: string;
  tone: CardTone;
  icon: React.ReactNode;
  onAction: () => void;
}

const TONE_STYLES: Record<CardTone, { card: string; button: string; numberBadge: string }> = {
  red: {
    card: 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-800/60',
    button: 'bg-rose-600 hover:bg-rose-700 text-white',
    numberBadge: 'bg-rose-600/15 text-rose-700 dark:bg-rose-500/25 dark:text-rose-200',
  },
  green: {
    card: 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/60',
    button: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    numberBadge: 'bg-emerald-700/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200',
  },
  amber: {
    card: 'bg-amber-50/85 dark:bg-amber-950/35 border-amber-200/90 dark:border-amber-700/60',
    button: 'bg-amber-700 hover:bg-amber-800 text-white',
    numberBadge: 'bg-amber-600/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200',
  },
  teal: {
    card: 'bg-teal-50/80 dark:bg-teal-950/35 border-teal-200/80 dark:border-teal-800/60',
    button: 'bg-teal-800 hover:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500 text-white',
    numberBadge: 'bg-teal-800/15 text-teal-900 dark:bg-teal-400/20 dark:text-teal-200',
  },
  slate: {
    card: 'bg-white/65 dark:bg-black/25 border-white/80 dark:border-white/10',
    button: 'bg-[#0b2824] hover:bg-[#123d37] dark:bg-teal-600 dark:hover:bg-teal-500 text-white',
    numberBadge: 'bg-teal-900/10 text-teal-900 dark:bg-white/10 dark:text-slate-200',
  },
};

function describeProposalItem(
  prop: DecisionProposal,
  onSelectProposal: (p: DecisionProposal) => void,
  onViewTransferRoute?: (p: DecisionProposal) => void
): RecommendationListItem {
  const rec = prop.options.find((o) => o.kind === prop.recommendedOptionKind);
  const isCritical = prop.forecast.riskLevel === 'critical' || prop.forecast.daysUntilStockout <= 5.5;

  if (isCritical) {
    return {
      id: `proposal-${prop.id}`,
      heading: `Prevent Stockout: ${prop.medicineName}`,
      summary: `${prop.targetFacilityName} may run out in ${prop.forecast.daysUntilStockout} days.`,
      cta: 'Take Action',
      tone: 'red',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />,
      onAction: () => onSelectProposal(prop),
    };
  }

  if (rec?.kind === 'inter_facility_transfer' && rec.legs && rec.legs.length > 0) {
    const total = rec.legs.reduce((s, l) => s + l.quantity, 0);
    const fromText =
      rec.legs.length > 1
        ? `${rec.legs.length} donor facilities`
        : rec.legs[0].fromFacilityName;
    return {
      id: `proposal-${prop.id}`,
      heading: `Redistribute: ${prop.medicineName}`,
      summary: `Transfer ${total} units from ${fromText} to ${prop.targetFacilityName}.`,
      cta: 'View Plan',
      tone: 'green',
      icon: <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />,
      onAction: () => {
        if (onViewTransferRoute) {
          onViewTransferRoute(prop);
        } else {
          onSelectProposal(prop);
        }
      },
    };
  }

  if (rec?.kind === 'therapeutic_substitution' && rec.substitutionDetail) {
    return {
      id: `proposal-${prop.id}`,
      heading: `Substitute: ${prop.medicineName}`,
      summary: `Use ${rec.substitutionDetail.unitsConsumed} reserve ${rec.substitutionDetail.sourceName} on-site at ${prop.targetFacilityName}.`,
      cta: 'Review',
      tone: 'slate',
      icon: <CalendarClock className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 shrink-0" />,
      onAction: () => onSelectProposal(prop),
    };
  }

  const leadDays = rec?.procurementDetail
    ? rec.procurementDetail.leadTimeDays + rec.procurementDetail.leadTimeBufferDays
    : 4;
  const qty = rec?.procurementDetail?.recommendedOrderQty ?? 120;
  return {
    id: `proposal-${prop.id}`,
    heading: `Procure: ${prop.medicineName}`,
    summary: `Order ${qty} units for ${prop.targetFacilityName} (Lead Time: ${leadDays} days).`,
    cta: 'Review',
    tone: 'slate',
    icon: <CalendarClock className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 shrink-0" />,
    onAction: () => onSelectProposal(prop),
  };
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

    // 1. Active Digital Twin shock scenario notifications (reflecting active demo/scenario)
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

    // 2. All pending AI recommendations sorted by urgency
    for (const prop of pending) {
      items.push(describeProposalItem(prop, onSelectProposal, onViewTransferRoute));
    }

    // 3. Active clinical / demo advisories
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
              <p className="text-xs text-teal-900/70 dark:text-slate-400 mt-1">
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
                      <p className="text-[11px] text-teal-900/75 dark:text-slate-300 mt-0.5 leading-snug line-clamp-2">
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
