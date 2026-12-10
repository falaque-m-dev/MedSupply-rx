import React from 'react';
import { AlertTriangle, ArrowLeftRight, CalendarClock } from 'lucide-react';
import { DecisionProposal } from '../../../shared/types';

export type CardTone = 'red' | 'green' | 'amber' | 'teal' | 'slate';

export interface RecommendationListItem {
  id: string;
  heading: string;
  summary: string;
  cta: string;
  tone: CardTone;
  icon: React.ReactNode;
  onAction: () => void;
}

export const TONE_STYLES: Record<CardTone, { card: string; button: string; numberBadge: string }> = {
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
    button: 'bg-teal-800 hover:bg-teal-900 dark:bg-teal-700 dark:hover:bg-teal-800 text-white',
    numberBadge: 'bg-teal-800/15 text-teal-900 dark:bg-teal-400/20 dark:text-teal-200',
  },
  slate: {
    card: 'bg-white/65 dark:bg-black/25 border-white/80 dark:border-white/10',
    button: 'bg-[#0b2824] hover:bg-[#123d37] dark:bg-teal-700 dark:hover:bg-teal-800 text-white',
    numberBadge: 'bg-teal-900/10 text-teal-900 dark:bg-white/10 dark:text-slate-200',
  },
};

export function describeProposalItem(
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

