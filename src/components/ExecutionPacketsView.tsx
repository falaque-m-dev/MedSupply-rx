import React from 'react';
import { Download, FileText } from 'lucide-react';
import { AuditEvent, ExecutionPacket, NetworkKPIs } from '../../shared/types';
import {
  downloadCsv,
  exportAuditLogCsv,
  exportDispatchPacketsCsv,
} from '../utils/csv';

interface ExecutionPacketsViewProps {
  packets: ExecutionPacket[];
  auditLog: AuditEvent[];
  kpis: NetworkKPIs;
  onInspectPacket: (packet: ExecutionPacket) => void;
}

export const ExecutionPacketsView: React.FC<ExecutionPacketsViewProps> = ({
  packets,
  auditLog,
  kpis,
  onInspectPacket,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.06)] rounded-3xl px-5 py-4">
          <div className="text-xs text-teal-900/80 dark:text-slate-400">Stockouts Prevented</div>
          <div className="text-2xl font-semibold text-teal-950 dark:text-white font-mono tabular-nums mt-1">
            {kpis.stockoutsPrevented}
          </div>
        </div>
        <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.06)] rounded-3xl px-5 py-4">
          <div className="text-xs text-teal-900/80 dark:text-slate-400">Expiry Wastage Saved</div>
          <div className="text-2xl font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1">
            ₹{kpis.expiryWastageSaved.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.06)] rounded-3xl px-5 py-4">
          <div className="text-xs text-teal-900/80 dark:text-slate-400">Avg Fulfillment Time</div>
          <div className="text-2xl font-semibold text-teal-800 dark:text-teal-300 font-mono tabular-nums mt-1">
            {kpis.avgFulfillmentHours}h
          </div>
        </div>
        <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.06)] rounded-3xl px-5 py-4">
          <div className="text-xs text-teal-900/80 dark:text-slate-400">Network Resilience Score</div>
          <div className="text-2xl font-semibold text-teal-950 dark:text-white font-mono tabular-nums mt-1">
            {kpis.networkResilienceScore}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] rounded-3xl overflow-hidden">
          <div className="p-5 border-b border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-teal-950 dark:text-white">
                Approved Dispatch Manifests & Orders
              </h2>
              <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5">
                Printable transfer manifests, substitution orders, and vendor purchase orders
              </p>
            </div>
            <button
              type="button"
              disabled={packets.length === 0}
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                downloadCsv(
                  `medsupply-dispatch-manifests-${today}.csv`,
                  exportDispatchPacketsCsv(packets)
                );
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white/75 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export Manifests CSV
            </button>
          </div>

          {packets.length === 0 ? (
            <div className="p-8 text-center text-xs text-teal-900/80 dark:text-slate-400">
              No dispatch plans issued yet. Click Take Action or View Plan on the Dashboard to approve a recommendation.
            </div>
          ) : (
            <div className="divide-y divide-teal-950/10 dark:divide-white/10">
              {packets.map((pkt) => (
                <div
                  key={pkt.packetId}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-white/45 dark:hover:bg-white/5 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-teal-800 dark:text-teal-300 font-mono">
                      {pkt.packetId} · {pkt.type.replace(/_/g, ' ')}
                    </div>
                    <div className="text-sm font-semibold text-teal-950 dark:text-white mt-0.5 truncate">
                      {pkt.medicineName} → {pkt.targetFacilityName}
                    </div>
                    <div className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {pkt.totalPrimaryUnits} units · ₹
                      {pkt.estimatedCost.toLocaleString('en-IN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      · Approved by {pkt.approvedBy}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectPacket(pkt)}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-700 rounded-xl hover:bg-[#123d37] dark:hover:bg-teal-800 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Open Manifest
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] rounded-3xl overflow-hidden">
          <div className="p-5 border-b border-teal-950/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-teal-950 dark:text-white">
                Activity Log
              </h2>
              <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5">
                Recent crises, clinical alerts, and pharmacist approvals
              </p>
            </div>
            <button
              type="button"
              disabled={auditLog.length === 0}
              onClick={() => {
                const today = new Date().toISOString().slice(0, 10);
                downloadCsv(
                  `medsupply-activity-log-${today}.csv`,
                  exportAuditLogCsv(auditLog)
                );
              }}
              className="px-3 py-1.5 text-xs font-medium bg-white/75 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Export Activity CSV
            </button>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Activity log entries"
            className="divide-y divide-teal-950/10 dark:divide-white/10 max-h-[460px] overflow-y-auto mb-2 mr-1.5"
          >
            {auditLog.map((evt) => (
              <div key={evt.id} className="p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 text-teal-900/80 dark:text-slate-400 font-mono text-[11px]">
                  <span>{evt.action}</span>
                  <span>{new Date(evt.timestamp).toLocaleTimeString()}</span>
                </div>
                <div className="text-teal-950 dark:text-slate-100 font-medium mt-0.5">
                  {evt.detail}
                </div>
                <div className="text-teal-900/80 dark:text-slate-400 text-[11px] mt-0.5">
                  {evt.actor}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
