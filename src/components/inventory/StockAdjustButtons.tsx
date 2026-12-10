import React, { useState } from 'react';

type Adjust = (facilityId: string, sku: string, deltaUnits: number, reason?: string) => Promise<void>;

interface StockAdjustButtonsProps {
  facilityId: string;
  sku: string;
  onAdjustStock: Adjust;
}

export const StockAdjustButtons: React.FC<StockAdjustButtonsProps> = ({ facilityId, sku, onAdjustStock }) => {
  const [busy, setBusy] = useState(false);
  const run = async (delta: number, reason: string) => {
    setBusy(true);
    try {
      await onAdjustStock(facilityId, sku, delta, reason);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(-25, 'Simulated emergency surge / batch drop')}
        title="Simulate sudden 25-unit stock drop"
        className="min-h-8 rounded-md bg-red-50 px-2.5 font-mono text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50 dark:bg-red-500/15 dark:text-red-300 cursor-pointer"
      >
        -25u
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(50, 'Simulated emergency restock')}
        title="Simulate 50-unit emergency restock"
        className="min-h-8 rounded-md bg-green-50 px-2.5 font-mono text-xs font-medium text-green-800 hover:bg-green-100 disabled:opacity-50 dark:bg-green-500/15 dark:text-green-300 cursor-pointer"
      >
        +50u
      </button>
    </div>
  );
};
