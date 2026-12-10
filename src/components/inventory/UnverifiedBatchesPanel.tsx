import React, { useState } from 'react';
import { Check, ShieldAlert } from 'lucide-react';
import { Facility, InventoryBatch } from '../../../shared/types';

interface UnverifiedBatchesPanelProps {
  batches: InventoryBatch[];
  facilityMap: Map<string, Facility>;
  onVerifyBatch: (batchId: string, batchNumber: string, expiryDate: string) => Promise<void>;
  onQuarantineBatch?: (batchId: string) => Promise<void>;
}

export const UnverifiedBatchesPanel: React.FC<UnverifiedBatchesPanelProps> = ({
  batches: incompleteBatches,
  facilityMap,
  onVerifyBatch,
  onQuarantineBatch,
}) => {
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [batchNoInput, setBatchNoInput] = useState('');
  const [expiryInput, setExpiryInput] = useState('2027-04-15');
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const handleSaveBatch = async (batchId: string) => {
    setVerifyError(null);
    if (!batchNoInput.trim()) {
      setVerifyError('Enter a valid physical batch number.');
      return;
    }
    try {
      await onVerifyBatch(batchId, batchNoInput.trim(), expiryInput);
      setEditingBatchId(null);
      setBatchNoInput('');
    } catch (err) {
      setVerifyError((err as Error).message);
    }
  };

  return (
    <div className="bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/70 dark:border-white/10 shadow-[0_8px_32px_rgba(12,38,34,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.4)] rounded-3xl overflow-hidden">
      <div className="p-5 border-b border-teal-950/10 dark:border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-semibold text-teal-950 dark:text-white">
              Expiring &amp; Unverified Clinic Records ({incompleteBatches.length})
            </h3>
            <p className="text-xs text-teal-900/80 dark:text-slate-400 mt-0.5">
              Missing batch logs get a safe 18-day limit until verified, or can be quarantined to recover vendor credit.
            </p>
          </div>
        </div>
      </div>

      {incompleteBatches.length === 0 ? (
        <div className="p-6 text-xs text-teal-900 dark:text-slate-300 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          All clinic batch records are verified and complete.
        </div>
      ) : (
        <div className="divide-y divide-teal-950/10 dark:divide-white/10">
          {incompleteBatches.map((b) => (
            <div
              key={b.id}
              className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
            >
              <div>
                <div className="font-semibold text-teal-950 dark:text-white">
                  {facilityMap.get(b.facilityId)?.name ?? b.facilityId} · {b.sku}
                </div>
                <div className="text-teal-900/80 dark:text-slate-400 mt-0.5 font-mono">
                  {b.quantity} units ·{' '}
                  {b.missingFields.length > 0
                    ? `Missing: ${b.missingFields.join(', ')}`
                    : `Expiring in ${b.daysToExpiry}d`}{' '}
                  · Shelf Limit: {b.daysToExpiry}d
                </div>
              </div>

              {editingBatchId === b.id ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={batchNoInput}
                    onChange={(e) => setBatchNoInput(e.target.value)}
                    aria-label="Batch number"
                    placeholder="Batch # (e.g. CEF-CHM-882)"
                    className="px-3 py-1.5 bg-white/80 dark:bg-black/30 border border-teal-950/15 dark:border-white/15 rounded-xl text-xs font-mono text-teal-950 dark:text-white w-44"
                  />
                  <input
                    type="date"
                    value={expiryInput}
                    onChange={(e) => setExpiryInput(e.target.value)}
                    aria-label="Batch expiry date"
                    className="px-3 py-1.5 bg-white/80 dark:bg-black/30 border border-teal-950/15 dark:border-white/15 rounded-xl text-xs font-mono text-teal-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveBatch(b.id)}
                    className="px-3.5 py-1.5 bg-[#0b2824] dark:bg-teal-700 text-white rounded-xl font-medium hover:bg-[#123d37] dark:hover:bg-teal-800 whitespace-nowrap shrink-0"
                  >
                    Save Record
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBatchId(null);
                      setVerifyError(null);
                    }}
                    className="px-2.5 py-1.5 text-teal-900/80 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white"
                  >
                    Cancel
                  </button>
                  {verifyError && (
                    <span className="text-rose-700 dark:text-rose-400 w-full">{verifyError}</span>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  {onQuarantineBatch && (
                    <button
                      type="button"
                      disabled={busyKey === b.id}
                      onClick={async () => {
                        setBusyKey(b.id);
                        try {
                          await onQuarantineBatch(b.id);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      className="px-3 py-1.5 bg-amber-500/15 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/30 rounded-xl font-medium hover:bg-amber-500/25 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      Quarantine / Credit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBatchId(b.id);
                      setBatchNoInput(b.batchNumber ?? '');
                    }}
                    className="px-3.5 py-1.5 bg-white/75 dark:bg-white/10 text-teal-950 dark:text-slate-100 border border-white/80 dark:border-white/15 rounded-xl font-medium hover:bg-white dark:hover:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Verify Batch Details
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
