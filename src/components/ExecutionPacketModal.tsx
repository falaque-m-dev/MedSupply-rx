import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Copy, FileCheck2, Printer, X } from 'lucide-react';
import { ExecutionPacket } from '../../shared/types';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface ExecutionPacketModalProps {
  packet: ExecutionPacket | null;
  onClose: () => void;
}

export const ExecutionPacketModal: React.FC<ExecutionPacketModalProps> = ({
  packet,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useFocusTrap(dialogRef, Boolean(packet), onClose);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!packet) return null;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(packet, null, 2));
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="packet-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <button
          type="button"
          aria-label="Close execution packet dialog"
          tabIndex={-1}
          onClick={onClose}
          className="fixed inset-0 bg-teal-950/35 dark:bg-black/65 backdrop-blur-md cursor-default"
        />
        <motion.div
          ref={dialogRef}
          data-print-root
          tabIndex={-1}
          initial={{ opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 bg-white/90 dark:bg-[#0d1f1d]/90 backdrop-blur-2xl border border-white/80 dark:border-white/15 shadow-2xl rounded-3xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden text-teal-950 dark:text-slate-100"
        >
          <div className="px-6 py-4 border-b border-teal-950/10 dark:border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileCheck2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <h3
                  id="packet-modal-title"
                  className="text-base font-semibold text-teal-950 dark:text-white truncate"
                >
                  {packet.type === 'TRANSFER_MANIFEST'
                    ? 'Hospital Transfer Manifest'
                    : packet.type === 'SUBSTITUTION_ORDER'
                      ? 'Therapeutic Substitution Order'
                      : 'Vendor Purchase Order'}
                </h3>
                <p className="text-xs text-teal-900/70 dark:text-slate-400 font-mono tabular-nums">
                  {packet.packetId} · Approved by {packet.approvedBy}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close packet"
              className="p-2 text-teal-900/60 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white rounded-full hover:bg-teal-950/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-5 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-teal-950/10 dark:border-white/10">
              <div>
                <div className="text-xs text-teal-900/70 dark:text-slate-400">Destination</div>
                <div className="font-medium text-teal-950 dark:text-white mt-0.5">
                  {packet.targetFacilityName}
                </div>
              </div>
              <div>
                <div className="text-xs text-teal-900/70 dark:text-slate-400">Medicine</div>
                <div className="font-medium text-teal-950 dark:text-white mt-0.5">
                  {packet.medicineName}
                </div>
              </div>
              <div>
                <div className="text-xs text-teal-900/70 dark:text-slate-400">Quantity</div>
                <div className="font-semibold text-teal-950 dark:text-white font-mono tabular-nums mt-0.5">
                  {packet.totalPrimaryUnits} units
                </div>
              </div>
              <div>
                <div className="text-xs text-teal-900/70 dark:text-slate-400">Estimated Cost</div>
                <div className="font-semibold text-teal-950 dark:text-white font-mono tabular-nums mt-0.5">
                  ₹{packet.estimatedCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {packet.legs && packet.legs.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-2">
                  Pickup & Delivery Schedule
                </h4>
                <div className="border border-teal-950/10 dark:border-white/10 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-white/50 dark:bg-black/25 text-teal-900/70 dark:text-slate-400 border-b border-teal-950/10 dark:border-white/10">
                      <tr>
                        <th scope="col" className="py-2 px-3 font-medium">From</th>
                        <th scope="col" className="py-2 px-3 font-medium">Batch ID</th>
                        <th scope="col" className="py-2 px-3 font-medium text-right">Qty</th>
                        <th scope="col" className="py-2 px-3 font-medium text-right">Expiry</th>
                        <th scope="col" className="py-2 px-3 font-medium text-right">ETA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-teal-950/10 dark:divide-white/10">
                      {packet.legs.map((leg, i) => (
                        <tr key={`${leg.batchId}-${i}`}>
                          <td className="py-2 px-3 text-teal-950 dark:text-white">
                            {leg.fromFacilityName}
                            <div className="text-[11px] text-teal-900/65 dark:text-slate-400">
                              {leg.routePathNames.join(' → ')}
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono text-teal-900 dark:text-slate-300">
                            {leg.batchNumber}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-medium">
                            {leg.quantity}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {leg.daysToExpiry}d
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {leg.transitHours}h
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {packet.substitutionDetail && (
              <div className="p-3.5 bg-white/60 dark:bg-black/25 border border-teal-950/10 dark:border-white/10 rounded-2xl text-xs space-y-1">
                <div className="font-semibold text-teal-950 dark:text-white">
                  Reserve Stock Used: {packet.substitutionDetail.sourceName}
                </div>
                <div className="text-teal-900/80 dark:text-slate-300">
                  {packet.substitutionDetail.equivalenceNote} · Uses{' '}
                  <span className="font-mono font-medium">
                    {packet.substitutionDetail.unitsConsumed}
                  </span>{' '}
                  units to cover{' '}
                  <span className="font-mono font-medium">
                    {packet.substitutionDetail.equivalentPrimaryUnits}
                  </span>{' '}
                  doses.
                </div>
              </div>
            )}

            {packet.procurementDetail && (
              <div className="p-3.5 bg-white/60 dark:bg-black/25 border border-teal-950/10 dark:border-white/10 rounded-2xl text-xs space-y-1">
                <div className="font-semibold text-teal-950 dark:text-white">
                  Supplier: {packet.procurementDetail.vendorName}
                </div>
                <div className="text-teal-900/80 dark:text-slate-300">
                  Order{' '}
                  <span className="font-mono font-medium">
                    {packet.procurementDetail.recommendedOrderQty}
                  </span>{' '}
                  units · Lead time {packet.procurementDetail.leadTimeDays}d +{' '}
                  {packet.procurementDetail.leadTimeBufferDays}d safety buffer
                </div>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-1.5">
                Storage & Handling Instructions
              </h4>
              <p className="text-xs text-teal-900/80 dark:text-slate-300 leading-relaxed bg-white/60 dark:bg-black/25 border border-teal-950/10 dark:border-white/10 rounded-2xl p-3">
                {packet.coldChainInstructions}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-teal-900 dark:text-slate-300 mb-1.5">
                Receiving Checklist
              </h4>
              <ul className="space-y-1.5">
                {packet.receivingChecklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-teal-900/85 dark:text-slate-300"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="px-6 py-3.5 bg-white/60 dark:bg-black/25 border-t border-teal-950/10 dark:border-white/10 flex items-center justify-between gap-3">
            <span className="text-xs text-teal-900/70 dark:text-slate-400">
              Saved to Reports & Audit Log
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyJson}
                className="px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-slate-200 bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 text-xs font-medium text-teal-950 dark:text-slate-200 bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 rounded-xl hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-600 rounded-xl hover:bg-[#123d37] dark:hover:bg-teal-500 whitespace-nowrap shrink-0"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
