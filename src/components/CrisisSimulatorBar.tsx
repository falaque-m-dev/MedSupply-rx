import React, { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  FastForward,
  Snowflake,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react';
import { ClinicalContextSignal, ShockScenario } from '../../shared/types';

interface CrisisSimulatorBarProps {
  scenarios: ShockScenario[];
  clinicalSignals: ClinicalContextSignal[];
  currentSimDate?: string;
  onAdvanceDay?: () => Promise<void>;
  advancingDay?: boolean;
  onToggleScenario: (id: ShockScenario['id']) => void;
  onInjectClinicalNote: (rawText: string) => Promise<void>;
  onToggleSignal: (id: string) => void;
  injectingSignal: boolean;
}

export const CrisisSimulatorBar: React.FC<CrisisSimulatorBarProps> = ({
  scenarios,
  clinicalSignals,
  currentSimDate,
  onAdvanceDay,
  advancingDay = false,
  onToggleScenario,
  onInjectClinicalNote,
  onToggleSignal,
  injectingSignal,
}) => {
  const [noteInput, setNoteInput] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);

  const activeScenarios = scenarios.filter((s) => s.active);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);
    if (noteInput.trim().length < 5) {
      setNoteError('Describe an outbreak, ICU surge, or vendor delay (min 5 chars).');
      return;
    }
    try {
      await onInjectClinicalNote(noteInput.trim());
      setNoteInput('');
    } catch (err) {
      setNoteError((err as Error).message);
    }
  };

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-sm font-semibold text-teal-950 dark:text-white">
              Test a Real-World Disruption (Live Digital Twin)
            </h3>
            {currentSimDate && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-900/10 dark:bg-teal-400/15 text-[11px] font-mono text-teal-900 dark:text-teal-200">
                <CalendarDays className="w-3 h-3" />
                {currentSimDate}
              </span>
            )}
          </div>
          <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5">
            Toggle an emergency scenario, step time forward, or enter a local hospital note to watch forecasts update live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAdvanceDay && (
            <button
              type="button"
              disabled={advancingDay}
              onClick={onAdvanceDay}
              title="Advance simulation clock by 1 day and deduct daily hospital consumption"
              className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 bg-[#0b2824] dark:bg-teal-700 text-white hover:bg-[#123d37] dark:hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              {advancingDay ? 'Advancing...' : '+1 Day'}
            </button>
          )}
          {scenarios.map((sc) => {
            const Icon =
              sc.id === 'cold_chain_offline'
                ? Snowflake
                : sc.id === 'supplier_delay'
                  ? Truck
                  : sc.id === 'dengue_cluster'
                    ? Zap
                    : AlertCircle;

            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onToggleScenario(sc.id)}
                title={sc.description}
                className={`px-3.5 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                  sc.active
                    ? 'bg-rose-600 border-rose-500 text-white hover:bg-rose-700'
                    : 'bg-white/65 dark:bg-white/5 border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {sc.name}
              </button>
            );
          })}
        </div>
      </div>

      {activeScenarios.length > 0 && (
        <div className="px-4 py-2.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300/70 dark:border-amber-700/60 rounded-2xl text-xs text-amber-950 dark:text-amber-200">
          <span className="font-semibold">Live Simulation Active: </span>
          {activeScenarios.map((s) => s.description).join(' · ')}
        </div>
      )}

      <div className="pt-3 border-t border-teal-950/10 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <form onSubmit={handleSubmit} className="flex-1 flex gap-2">
          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            aria-label="Add a clinical or operational advisory note"
            placeholder="Add hospital context (e.g., Monsoon dengue spike at Apollo Jubilee Hills; Dolo 650 vendor closed 3 days)"
            className="flex-1 min-w-0 px-4 py-2.5 text-xs bg-white/70 dark:bg-black/25 border border-white/80 dark:border-white/15 rounded-2xl text-teal-950 dark:text-slate-100 placeholder:text-teal-900/80 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
          />
          <button
            type="submit"
            disabled={injectingSignal}
            className="px-4 py-2.5 bg-[#0b2824] dark:bg-teal-700 text-white text-xs font-medium rounded-2xl hover:bg-[#123d37] dark:hover:bg-teal-800 disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {injectingSignal ? 'Applying...' : 'Apply AI Signal'}
          </button>
        </form>

        {clinicalSignals.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {clinicalSignals.slice(0, 3).map((sig) => (
              <button
                key={sig.id}
                type="button"
                onClick={() => onToggleSignal(sig.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  sig.active
                    ? 'bg-teal-900/10 dark:bg-teal-500/20 border-teal-800/20 dark:border-teal-400/30 text-teal-950 dark:text-teal-200'
                    : 'bg-white/40 dark:bg-white/5 border-white/60 dark:border-white/10 text-teal-900/80 dark:text-slate-400'
                }`}
              >
                {sig.title} (×{sig.demandMultiplier.toFixed(1)})
              </button>
            ))}
          </div>
        )}
      </div>

      {noteError && <p className="text-xs text-rose-700 dark:text-rose-400">{noteError}</p>}
    </div>
  );
};
