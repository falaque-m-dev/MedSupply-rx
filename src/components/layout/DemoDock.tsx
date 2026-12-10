import React from 'react';
import { CheckCircle2, Play, RotateCcw, Square, X } from 'lucide-react';
import { ExecutionPacket } from '../../../shared/types';
import { DemoState } from '../../hooks/useLiveDemo';

interface DemoDockProps {
  demoState: DemoState;
  onStartDemo: () => void;
  onStopDemo: () => void;
  onResetNetwork: () => void;
  onOpenPacket: (packet: ExecutionPacket) => void;
}

export const DemoDock: React.FC<DemoDockProps> = ({
  demoState,
  onStartDemo,
  onStopDemo,
  onResetNetwork,
  onOpenPacket,
}) => {
  return (
    <>
      {(demoState.active || demoState.label) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-36 lg:bottom-20 end-3 sm:end-6 z-30 max-w-sm rounded-2xl px-4 py-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/15 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.2)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] flex items-center gap-3"
        >
          {demoState.active ? (
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono font-semibold text-teal-800 dark:text-teal-300">
              {demoState.active
                ? `LIVE DEMO · STEP ${demoState.step} OF ${demoState.total}`
                : 'LIVE DEMO COMPLETE'}
            </div>
            <div className="text-xs font-medium text-teal-950 dark:text-white truncate mt-0.5">
              {demoState.label}
            </div>
            {!demoState.active && demoState.completedPacket && (
              <button
                type="button"
                onClick={() => onOpenPacket(demoState.completedPacket!)}
                className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Open Dispatch Manifest ({demoState.completedPacket.packetId})
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onStopDemo}
            aria-label="Dismiss live demo banner"
            className="p-1 rounded-full text-teal-900/80 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white hover:bg-teal-950/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="fixed bottom-20 lg:bottom-5 end-3 sm:end-6 z-30 flex items-center gap-2.5">
        <div className="relative group">
          <div
            id="live-demo-tooltip"
            role="tooltip"
            className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute bottom-full end-0 mb-2.5 w-64 rounded-2xl p-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/10 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.18)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] text-start"
          >
            <div className="text-[11.5px] font-semibold text-teal-950 dark:text-white">
              {demoState.active ? 'Stop Live Demo' : 'Automatic Live Demo'}
            </div>
            <p className="text-[11px] text-teal-900/80 dark:text-slate-300 mt-1 leading-snug">
              {demoState.active
                ? 'Cancels the automated simulation run right away.'
                : 'Runs an end-to-end walkthrough: dengue surge, clinical note, map transfer route, manifest approval, and +1 Day clock.'}
            </p>
          </div>

          <button
            type="button"
            data-tour-id="tour-live-demo"
            onClick={demoState.active ? onStopDemo : onStartDemo}
            aria-describedby="live-demo-tooltip"
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-full backdrop-blur-2xl border shadow-[0_10px_30px_rgba(12,38,34,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/25 dark:focus:ring-teal-400/30 ${
              demoState.active
                ? 'bg-rose-600/95 hover:bg-rose-700 text-white border-rose-400/50'
                : 'bg-[#0b2824]/95 dark:bg-teal-700/95 hover:bg-[#123d37] dark:hover:bg-teal-800 text-white border-white/25 dark:border-teal-300/30'
            }`}
          >
            {demoState.active ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop Demo</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Live Demo</span>
              </>
            )}
          </button>
        </div>

        <div className="relative group">
          <div
            id="reset-network-tooltip"
            role="tooltip"
            className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute bottom-full end-0 mb-2.5 w-64 rounded-2xl p-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/10 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.18)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] text-start"
          >
            <div className="text-[11.5px] font-semibold text-teal-950 dark:text-white">
              Reset Simulations &amp; Stock
            </div>
            <p className="text-[11px] text-teal-900/80 dark:text-slate-300 mt-1 leading-snug">
              Restores starting hospital stock, turns off crisis simulations and AI signals, and clears active routes and search filters.
            </p>
          </div>

          <button
            type="button"
            onClick={onResetNetwork}
            aria-describedby="reset-network-tooltip"
            className="px-3.5 py-2.5 text-xs font-medium text-teal-950 dark:text-slate-100 bg-white/85 dark:bg-[#0d1f1d]/90 backdrop-blur-2xl border border-white/90 dark:border-white/15 rounded-full shadow-[0_10px_30px_rgba(12,38,34,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] hover:bg-white dark:hover:bg-[#132c29] flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/25 dark:focus:ring-teal-400/30"
          >
            <RotateCcw className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 transition-transform duration-300 group-hover:-rotate-45" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </>
  );
};
