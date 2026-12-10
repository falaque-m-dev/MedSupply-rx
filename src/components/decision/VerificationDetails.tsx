import React from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldCheck, XCircle } from 'lucide-react';
import { DecisionProposal } from '../../../shared/types';

interface VerificationDetailsProps {
  agentTrace: DecisionProposal['agentTrace'];
  complianceChecks: DecisionProposal['complianceChecks'];
  expanded: boolean;
  onToggle: () => void;
}

export const VerificationDetails: React.FC<VerificationDetailsProps> = ({
  agentTrace,
  complianceChecks,
  expanded,
  onToggle,
}) => {
  return (
  <div className="border border-teal-950/10 dark:border-white/10 rounded-2xl overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-4 py-3 bg-white/55 dark:bg-black/20 flex items-center justify-between text-xs font-medium text-teal-950 dark:text-slate-200"
    >
      <span className="flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
        How the AI & Safety Critic Verified This ({complianceChecks.length} guardrails passed)
      </span>
      {expanded ? (
        <ChevronUp className="w-4 h-4" />
      ) : (
        <ChevronDown className="w-4 h-4" />
      )}
    </button>

    {expanded && (
      <div className="p-4 bg-white/40 dark:bg-black/30 space-y-4 text-xs border-t border-teal-950/10 dark:border-white/10">
        <div className="space-y-2">
          {agentTrace.map((step) => (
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
          {complianceChecks.map((chk) => (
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
  );
};
