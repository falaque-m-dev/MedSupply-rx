import React from 'react';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { DecisionProposal } from '../../../shared/types';

interface DecisionReasoningProps {
  agentTrace: DecisionProposal['agentTrace'];
  complianceChecks: DecisionProposal['complianceChecks'];
}

export const DecisionReasoning: React.FC<DecisionReasoningProps> = ({
  agentTrace,
  complianceChecks,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-teal-950/10 dark:border-white/10">
      <div>
        <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-2.5">
          How AI Decided
        </h4>
        <div className="space-y-3">
          {agentTrace.map((step) => (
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
          {complianceChecks.map((chk) => (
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
  );
};
