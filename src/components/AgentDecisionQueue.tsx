import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import {
  DecisionProposal,
  ExecutionPacket,
  OptimizationOption,
} from '../../shared/types';
import { DecisionReasoning } from './decision/DecisionReasoning';
import { OptionCard } from './decision/OptionCard';
import { ProposalList } from './decision/ProposalList';

interface AgentDecisionQueueProps {
  proposals: DecisionProposal[];
  selectedFacilityId: string | null;
  allowedFacilityIds?: Set<string> | null;
  filterMode?: 'all' | 'procurement';
  onApprove: (
    proposalId: string,
    optionKind: OptimizationOption['kind'],
    vendorName?: string
  ) => Promise<ExecutionPacket | void>;
  onReject: (proposalId: string) => Promise<void>;
  onRequestAIExplanation: (proposalId: string) => Promise<string>;
  onOpenPacket: (packet: ExecutionPacket) => void;
  onShowRouteOnMap?: (proposal: DecisionProposal) => void;
}

export const AgentDecisionQueue: React.FC<AgentDecisionQueueProps> = ({
  proposals,
  selectedFacilityId,
  allowedFacilityIds,
  filterMode = 'all',
  onApprove,
  onReject,
  onRequestAIExplanation,
  onOpenPacket,
  onShowRouteOnMap,
}) => {
  const filtered = proposals.filter((p) => {
    if (selectedFacilityId && p.targetFacilityId !== selectedFacilityId) return false;
    if (!selectedFacilityId && allowedFacilityIds && !allowedFacilityIds.has(p.targetFacilityId))
      return false;
    if (filterMode === 'procurement') {
      return p.options.some((o) => o.kind === 'emergency_procurement' && o.feasible);
    }
    return true;
  });

  const [activeId, setActiveId] = useState<string | null>(filtered[0]?.id ?? null);
  const [chosenOptionKind, setChosenOptionKind] = useState<
    OptimizationOption['kind']
  >('inter_facility_transfer');
  const [selectedVendorName, setSelectedVendorName] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [aiExplanations, setAiExplanations] = useState<Record<string, string>>({});
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const activeProposal =
    filtered.find((p) => p.id === activeId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (filterMode === 'procurement') {
      setChosenOptionKind('emergency_procurement');
    } else if (activeProposal?.recommendedOptionKind) {
      setChosenOptionKind(activeProposal.recommendedOptionKind);
    }
    const procOpt = activeProposal?.options.find((o) => o.kind === 'emergency_procurement');
    setSelectedVendorName(procOpt?.procurementDetail?.vendorName);
    setExplainError(null);
  }, [activeProposal?.id, activeProposal?.recommendedOptionKind, activeProposal?.options, filterMode]);

  if (filtered.length === 0) {
    return (
      <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 rounded-3xl p-8 text-center">
        <h3 className="text-base font-semibold text-teal-950 dark:text-white">
          No Action Items Needed
        </h3>
        <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-1 max-w-md mx-auto">
          All medicines at the selected hospital have safe inventory buffers.
        </p>
      </div>
    );
  }

  const handleApproveClick = async () => {
    if (!activeProposal) return;
    setSubmitting(true);
    try {
      const pkt = await onApprove(
        activeProposal.id,
        chosenOptionKind,
        chosenOptionKind === 'emergency_procurement' ? selectedVendorName : undefined
      );
      if (pkt) onOpenPacket(pkt);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExplainClick = async () => {
    if (!activeProposal) return;
    setLoadingExplain(true);
    setExplainError(null);
    try {
      const text = await onRequestAIExplanation(activeProposal.id);
      setAiExplanations((prev) => ({ ...prev, [activeProposal.id]: text }));
    } catch (err) {
      setExplainError((err as Error).message);
    } finally {
      setLoadingExplain(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <ProposalList
        proposals={filtered}
        activeId={activeProposal?.id}
        title={filterMode === 'procurement' ? 'Vendor Purchase Options' : 'Redistribution & Action Queue'}
        onSelect={setActiveId}
      />

      {activeProposal && (
        <motion.div
          key={activeProposal.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-8 bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-teal-950/10 dark:border-white/10">
            <div>
              <div className="text-xs text-teal-800 dark:text-teal-300 font-medium">
                {activeProposal.targetFacilityName} · Confidence{' '}
                {(activeProposal.forecast.confidenceScore * 100).toFixed(0)}%
              </div>
              <h3 className="text-lg font-semibold text-teal-950 dark:text-white mt-0.5">
                {activeProposal.medicineName}
              </h3>
              <div className="text-xs text-teal-900/80 dark:text-slate-400 mt-1 font-mono tabular-nums">
                In Stock: {activeProposal.forecast.currentStock} · Usage:{' '}
                {activeProposal.forecast.effectiveDailyDemand}/day (
                {activeProposal.forecast.trendVelocityPct >= 0 ? '+' : ''}
                {activeProposal.forecast.trendVelocityPct}% trend)
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onShowRouteOnMap &&
                activeProposal.options.some(
                  (o) => o.kind === 'inter_facility_transfer' && o.feasible && o.legs?.length
                ) && (
                  <button
                    type="button"
                    onClick={() => onShowRouteOnMap(activeProposal)}
                    className="px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700/50 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900/50 whitespace-nowrap shrink-0"
                  >
                    View Route on Map
                  </button>
                )}
              <button
                type="button"
                onClick={handleExplainClick}
                disabled={loadingExplain}
                className="px-3.5 py-2 text-xs font-medium text-teal-950 dark:text-slate-100 bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
                {loadingExplain ? 'Analyzing...' : 'AI Summary'}
              </button>
              {activeProposal.executionPacket && (
                <button
                  type="button"
                  onClick={() => onOpenPacket(activeProposal.executionPacket!)}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  Open Manifest
                </button>
              )}
            </div>
          </div>

          {explainError && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-700 dark:text-rose-200">
              {explainError}
            </div>
          )}

          {aiExplanations[activeProposal.id] && (
            <div className="p-4 bg-white/60 dark:bg-black/25 border border-white/80 dark:border-teal-500/30 rounded-2xl text-xs text-teal-950 dark:text-slate-200 leading-relaxed">
              {aiExplanations[activeProposal.id]}
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-2.5">
              Compare Solutions
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activeProposal.options.map((opt) => (
                <OptionCard
                  key={opt.kind}
                  opt={opt}
                  isSelected={chosenOptionKind === opt.kind}
                  isRecommended={activeProposal.recommendedOptionKind === opt.kind}
                  locked={activeProposal.status !== 'pending'}
                  selectedVendorName={selectedVendorName}
                  onSelectOption={() => setChosenOptionKind(opt.kind)}
                  onSelectVendor={(vendorName) => {
                    setChosenOptionKind('emergency_procurement');
                    setSelectedVendorName(vendorName);
                  }}
                />
              ))}
            </div>
          </div>

          <DecisionReasoning
            agentTrace={activeProposal.agentTrace}
            complianceChecks={activeProposal.complianceChecks}
          />

          {activeProposal.status === 'pending' && (
            <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-teal-900/80 dark:text-slate-400">
                Pharmacist confirmation updates stock across both hospitals
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onReject(activeProposal.id)}
                  className="px-4 py-2 text-xs font-medium text-teal-950 dark:text-slate-200 bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleApproveClick}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0b2824] dark:bg-teal-700 rounded-xl hover:bg-[#123d37] dark:hover:bg-teal-800 disabled:opacity-50"
                >
                  {submitting ? 'Approving...' : 'Approve & Create Manifest'}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};
