import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useFocusTrap } from '../hooks/useFocusTrap';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  DecisionProposal,
  ExecutionPacket,
  OptimizationOption,
} from '../../shared/types';

interface ActionDetailModalProps {
  proposal: DecisionProposal | null;
  onClose: () => void;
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

export const ActionDetailModal: React.FC<ActionDetailModalProps> = ({
  proposal,
  onClose,
  onApprove,
  onReject,
  onRequestAIExplanation,
  onOpenPacket,
  onShowRouteOnMap,
}) => {
  const [chosenOption, setChosenOption] = useState<OptimizationOption['kind']>(
    'inter_facility_transfer'
  );
  const [selectedVendorName, setSelectedVendorName] = useState<string | undefined>(undefined);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap(dialogRef, Boolean(proposal), onClose);

  useEffect(() => {
    if (proposal?.recommendedOptionKind) {
      setChosenOption(proposal.recommendedOptionKind);
    }
    const procOpt = proposal?.options.find((o) => o.kind === 'emergency_procurement');
    setSelectedVendorName(procOpt?.procurementDetail?.vendorName);
    setAiText(null);
    setAiError(null);
    setShowTechnicalDetails(false);
  }, [proposal?.id, proposal?.recommendedOptionKind, proposal?.options]);

  if (!proposal) return null;

  const recommended =
    proposal.options.find((o) => o.kind === proposal.recommendedOptionKind) ??
    proposal.options[0];

  const handleApprove = async () => {
    setSubmitting(true);
    try {
      const pkt = await onApprove(
        proposal.id,
        chosenOption,
        chosenOption === 'emergency_procurement' ? selectedVendorName : undefined
      );
      onClose();
      if (pkt) onOpenPacket(pkt);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExplain = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await onRequestAIExplanation(proposal.id);
      setAiText(res);
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="action-detail-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <button
          type="button"
          aria-label="Close proposal dialog"
          tabIndex={-1}
          onClick={onClose}
          className="fixed inset-0 bg-teal-950/35 dark:bg-black/65 backdrop-blur-md cursor-default"
        />
        <motion.div
          ref={dialogRef}
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 bg-white/90 dark:bg-[#0d1f1d]/90 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-teal-950 dark:text-slate-100"
        >
          <div className="px-6 py-4 border-b border-teal-950/10 dark:border-white/10 flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-teal-800 dark:text-teal-300 font-medium">
                {proposal.targetFacilityName} ·{' '}
                {proposal.forecast.daysUntilStockout <= 5.5
                  ? `Runs out in ${proposal.forecast.daysUntilStockout} days`
                  : proposal.triggerType === 'fefo_expiry_rescue'
                    ? 'Expiring stock rescue available'
                    : `Low stock watch (${proposal.forecast.daysUntilStockout} days left)`}
              </div>
              <h3
                id="action-detail-title"
                className="text-lg font-semibold text-teal-950 dark:text-white mt-0.5"
              >
                {proposal.medicineName}
              </h3>
              <p className="text-xs text-teal-900/70 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                On hand: {proposal.forecast.currentStock} units · Daily usage:{' '}
                {proposal.forecast.effectiveDailyDemand}/day (
                {proposal.forecast.trendVelocityPct >= 0 ? '+' : ''}
                {proposal.forecast.trendVelocityPct}% trend)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close action details"
              className="p-2 text-teal-900/60 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white rounded-full hover:bg-teal-950/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300">
                  Choose a Safe Mitigation Plan
                </h4>
                <div className="flex items-center gap-3">
                  {onShowRouteOnMap &&
                    proposal.options.some(
                      (o) => o.kind === 'inter_facility_transfer' && o.feasible && o.legs?.length
                    ) && (
                      <button
                        type="button"
                        onClick={() => onShowRouteOnMap(proposal)}
                        className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                      >
                        View Route on Map
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={handleExplain}
                    disabled={aiLoading}
                    className="text-xs font-medium text-teal-800 dark:text-teal-300 hover:underline flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiLoading ? 'Asking AI...' : 'Ask AI to Explain'}
                  </button>
                </div>
              </div>

              {aiError && (
                <div className="mb-3 p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-700 dark:text-rose-200">
                  {aiError}
                </div>
              )}

              {aiText && (
                <div className="mb-3 p-3.5 bg-white/70 dark:bg-black/25 border border-teal-950/10 dark:border-teal-500/30 rounded-2xl text-xs text-teal-950 dark:text-slate-200 leading-relaxed">
                  {aiText}
                </div>
              )}

              <div className="space-y-2.5">
                {proposal.options.map((opt) => {
                  const selected = chosenOption === opt.kind;
                  const isRec = recommended.kind === opt.kind;
                  const isDisabled = !opt.feasible || proposal.status !== 'pending';

                  return (
                    <div
                      key={opt.kind}
                      className={`w-full rounded-2xl border transition-all p-4 space-y-2.5 ${
                        !opt.feasible
                          ? 'bg-white/40 dark:bg-black/15 border-white/50 dark:border-white/5 opacity-55'
                          : selected
                            ? 'bg-white dark:bg-teal-950/50 border-teal-700 dark:border-teal-400 ring-1 ring-teal-700 dark:ring-teal-400'
                            : 'bg-white/65 dark:bg-black/20 border-white/80 dark:border-white/10 hover:bg-white dark:hover:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isDisabled}
                        aria-pressed={selected}
                        onClick={() => setChosenOption(opt.kind)}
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
                          <div className="text-teal-900/70 dark:text-slate-400">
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
                                  disabled={proposal.status !== 'pending'}
                                  aria-pressed={isQSelected}
                                  onClick={() => {
                                    setChosenOption('emergency_procurement');
                                    setSelectedVendorName(q.vendorName);
                                  }}
                                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-mono transition-colors cursor-pointer disabled:cursor-not-allowed ${
                                    isQSelected
                                      ? 'bg-teal-900/10 dark:bg-teal-400/20 border-teal-700/40 dark:border-teal-400/50 text-teal-950 dark:text-white font-semibold'
                                      : 'bg-white/60 dark:bg-black/25 border-white/70 dark:border-white/10 text-teal-900/75 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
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
                })}
              </div>
            </div>

            <div className="border border-teal-950/10 dark:border-white/10 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTechnicalDetails((v) => !v)}
                className="w-full px-4 py-3 bg-white/55 dark:bg-black/20 flex items-center justify-between text-xs font-medium text-teal-950 dark:text-slate-200"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  How the AI & Safety Critic Verified This ({proposal.complianceChecks.length} guardrails passed)
                </span>
                {showTechnicalDetails ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {showTechnicalDetails && (
                <div className="p-4 bg-white/40 dark:bg-black/30 space-y-4 text-xs border-t border-teal-950/10 dark:border-white/10">
                  <div className="space-y-2">
                    {proposal.agentTrace.map((step) => (
                      <div key={step.agent}>
                        <div className="font-semibold text-teal-800 dark:text-teal-300">
                          {step.agent}
                        </div>
                        <p className="text-teal-900/80 dark:text-slate-300 mt-0.5">
                          {step.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="pt-3 border-t border-teal-950/10 dark:border-white/10 space-y-1.5">
                    {proposal.complianceChecks.map((chk) => (
                      <div key={chk.rule} className="flex items-start gap-2">
                        {chk.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                        )}
                        <span className="text-teal-900/85 dark:text-slate-300">
                          {chk.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-4 bg-white/60 dark:bg-black/25 border-t border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-teal-900/70 dark:text-slate-400">
              {proposal.status === 'pending'
                ? 'Approving updates facility stock and creates a printable manifest'
                : `Status: ${proposal.status}`}
            </span>
            <div className="flex items-center gap-2.5">
              {proposal.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      await onReject(proposal.id);
                      onClose();
                    }}
                    className="px-4 py-2 text-xs font-medium text-teal-950 dark:text-slate-200 bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleApprove}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0b2824] dark:bg-teal-600 rounded-xl hover:bg-[#123d37] dark:hover:bg-teal-500 disabled:opacity-50"
                  >
                    {submitting ? 'Approving...' : 'Approve & Create Dispatch Plan'}
                  </button>
                </>
              ) : (
                proposal.executionPacket && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPacket(proposal.executionPacket!);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800"
                  >
                    Open Dispatch Manifest
                  </button>
                )
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
