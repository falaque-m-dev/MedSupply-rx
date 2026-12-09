import React from 'react';
import { CheckCircle2, ExternalLink, Route as RouteIcon, X } from 'lucide-react';
import { ComputedHyderabadRoute } from '../../utils/geo';

interface RouteDirectionsPanelProps {
  activeRoute: ComputedHyderabadRoute;
  onClose: () => void;
  onReviewProposal?: (proposalId: string) => void;
}

export const RouteDirectionsPanel: React.FC<RouteDirectionsPanelProps> = ({
  activeRoute,
  onClose,
  onReviewProposal,
}) => {
  return (
    <div className="mt-2 p-2.5 rounded-2xl bg-white/85 dark:bg-[#091c1a]/90 border border-teal-700/20 dark:border-teal-400/25 space-y-1.5 max-h-40 overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-950 dark:text-white min-w-0">
          <RouteIcon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
          <span className="truncate">{activeRoute.title}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeRoute.proposalId && onReviewProposal && (
            <button
              type="button"
              onClick={() => onReviewProposal(activeRoute.proposalId!)}
              className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3 h-3" />
              Approve
            </button>
          )}
          <a
            href={activeRoute.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open route in Google Maps"
            className="px-2.5 py-1 rounded-lg bg-[#0b2824] dark:bg-teal-600 hover:bg-[#123d37] dark:hover:bg-teal-500 text-white text-[10.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            aria-label="Close directions"
            onClick={onClose}
            className="p-1 rounded-lg text-teal-900/60 dark:text-slate-400 hover:bg-teal-950/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums text-teal-800 dark:text-teal-300">
        <span className="truncate">
          {activeRoute.distanceKm} km · {activeRoute.driveMinutes} mins via{' '}
          {activeRoute.viaLabel}
        </span>
        <a
          href={activeRoute.googleMapsPinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[10px] text-teal-800/80 dark:text-teal-300/80 hover:underline whitespace-nowrap shrink-0"
        >
          {activeRoute.isLiveRoadRoute ? 'Live · ' : ''}
          {activeRoute.destination.lat.toFixed(4)}°N, {activeRoute.destination.lng.toFixed(4)}°E
        </a>
      </div>

      <div className="space-y-0.5 rounded-xl bg-teal-950/[0.04] dark:bg-white/[0.04] px-2.5 py-1.5 text-[10.5px] leading-snug">
        <div className="truncate text-teal-900/80 dark:text-slate-300">
          <span className="font-semibold text-sky-700 dark:text-sky-300">From:</span>{' '}
          {activeRoute.resolvedOriginAddress}
        </div>
        <div className="truncate text-teal-950 dark:text-slate-100">
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">To:</span>{' '}
          {activeRoute.resolvedDestinationAddress}
        </div>
      </div>

      <ol className="space-y-1 text-[11px] text-teal-950/85 dark:text-slate-200 pt-0.5">
        {activeRoute.steps.map((step, idx) => (
          <li key={idx} className="flex items-start justify-between gap-2 leading-snug">
            <span className="min-w-0">
              <span className="font-mono font-semibold text-teal-800 dark:text-teal-300 mr-1">
                {idx + 1}.
              </span>
              {step.instruction}
            </span>
            <span className="font-mono text-[10px] tabular-nums text-teal-900/60 dark:text-slate-400 shrink-0">
              {step.distanceKm} km
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
