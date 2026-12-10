import type { InventoryBatch } from '../../shared/types.ts';

export function deductFefo(
  batches: InventoryBatch[],
  facilityId: string,
  sku: string,
  units: number
): number {
  let remaining = units;
  const facBatches = batches
    .filter(
      (b) => b.facilityId === facilityId && b.sku === sku && b.quantity > 0 && !b.quarantined
    )
    .sort((a, b) => a.daysToExpiry - b.daysToExpiry);

  for (const batch of facBatches) {
    if (remaining <= 0) break;
    const used = Math.min(batch.quantity, remaining);
    batch.quantity -= used;
    remaining -= used;
  }
  return units - remaining;
}
