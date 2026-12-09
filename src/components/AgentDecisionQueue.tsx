import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  DecisionProposal,
  ExecutionPacket,
  OptimizationOption,
} from '../../shared/types';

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
        <p className="text-xs text-teal-900/75 dark:text-slate-400 mt-1 max-w-md mx-auto">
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
      <div className="lg:col-span-4 bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-teal-950/10 dark:border-white/10">
          <h2 className="text-sm font-semibold text-teal-950 dark:text-white">
            {filterMode === 'procurement'
              ? 'Vendor Purchase Options'
              : 'Redistribution & Action Queue'}
          </h2>
          <p className="text-xs text-teal-900/70 dark:text-slate-400">
            {filtered.filter((p) => p.status === 'pending').length} waiting for review
          </p>
        </div>

        <div className="divide-y divide-teal-950/10 dark:divide-white/10 max-h-[600px] overflow-y-auto mb-2 mr-1.5">
          {filtered.map((prop) => {
            const isActive = prop.id === activeProposal?.id;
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
                onClick={() => setActiveId(prop.id)}
                className={`w-full text-left px-5 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                  isActive
                    ? 'bg-white/70 dark:bg-white/10'
                    : 'hover:bg-white/40 dark:hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs text-teal-900/70 dark:text-slate-400 truncate">
                    {prop.targetFacilityName} ·{' '}
                    <span className={`font-semibold ${riskColor}`}>
                      {prop.forecast.daysUntilStockout}d left
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-teal-950 dark:text-white mt-0.5 truncate">
                    {prop.medicineName}
                  </div>
                  <div className="text-xs text-teal-900/70 dark:text-slate-400 mt-1 font-mono tabular-nums">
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
                      : 'text-teal-900/30 dark:text-slate-600'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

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
              <div className="text-xs text-teal-900/75 dark:text-slate-400 mt-1 font-mono tabular-nums">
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
              {activeProposal.options.map((opt) => {
                const isSelected = chosenOptionKind === opt.kind;
                const isRecommended =
                  activeProposal.recommendedOptionKind === opt.kind;
                const isDisabled = !opt.feasible || activeProposal.status !== 'pending';

                return (
                  <div
                    key={opt.kind}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                      !opt.feasible
                        ? 'bg-white/35 dark:bg-black/15 border-white/50 dark:border-white/5 opacity-55'
                        : isSelected
                          ? 'bg-white/95 dark:bg-teal-950/50 border-teal-700 dark:border-teal-400 ring-1 ring-teal-700 dark:ring-teal-400'
                          : 'bg-white/60 dark:bg-black/20 border-white/75 dark:border-white/10 hover:bg-white/85 dark:hover:bg-white/5'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isDisabled}
                      aria-pressed={isSelected}
                      onClick={() => setChosenOptionKind(opt.kind)}
                      className="text-left flex-1 flex flex-col justify-between gap-3 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-teal-900/70 dark:text-slate-400">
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
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-teal-900/60 dark:text-slate-400">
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
                                disabled={activeProposal.status !== 'pending'}
                                aria-pressed={qActive}
                                onClick={() => {
                                  setChosenOptionKind('emergency_procurement');
                                  setSelectedVendorName(q.vendorName);
                                }}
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
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-teal-950/10 dark:border-white/10">
            <div>
              <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-2.5">
                How AI Decided
              </h4>
              <div className="space-y-3">
                {activeProposal.agentTrace.map((step) => (
                  <div key={step.agent} className="text-xs">
                    <div className="text-teal-800 dark:text-teal-300 font-semibold">
                      {step.agent}
                    </div>
                    <p className="text-teal-900/80 dark:text-slate-300 mt-0.5 leading-relaxed">
                      {step.summary}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-2.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                Safety Checks
              </h4>
              <div className="space-y-2">
                {activeProposal.complianceChecks.map((chk) => (
                  <div
                    key={chk.rule}
                    className="flex items-start gap-2 text-xs text-teal-900/80 dark:text-slate-300"
                  >
                    {chk.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    )}
                    <span>{chk.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {activeProposal.status === 'pending' && (
            <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-teal-900/70 dark:text-slate-400">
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
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0b2824] dark:bg-teal-600 rounded-xl hover:bg-[#123d37] dark:hover:bg-teal-500 disabled:opacity-50"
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
