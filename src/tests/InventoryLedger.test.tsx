import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InventoryLedger } from '../components/InventoryLedger';
import { SEED_BATCHES, SEED_FACILITIES } from '../../server/engine/seedData';
import { computeForecasts } from '../../server/engine/forecaster';
import { SEED_CATALOG, SEED_CONSUMPTION, SEED_SCENARIOS, SEED_SIGNALS } from '../../server/engine/seedData';

describe('InventoryLedger', () => {
  const forecasts = computeForecasts(
    SEED_FACILITIES,
    SEED_CATALOG,
    SEED_BATCHES,
    SEED_CONSUMPTION,
    SEED_SIGNALS,
    SEED_SCENARIOS
  );

  it('filters inventory rows, adjusts stock counts, and verifies unverified batches', async () => {
    const user = userEvent.setup();
    const onVerifyBatch = vi.fn().mockResolvedValue(undefined);
    const onAdjustStock = vi.fn().mockResolvedValue(undefined);
    const onQuarantineBatch = vi.fn().mockResolvedValue(undefined);

    render(
      <InventoryLedger
        facilities={SEED_FACILITIES}
        forecasts={forecasts}
        batches={SEED_BATCHES}
        selectedFacilityId={null}
        selectedZone={null}
        mode="inventory"
        onVerifyBatch={onVerifyBatch}
        onAdjustStock={onAdjustStock}
        onQuarantineBatch={onQuarantineBatch}
      />
    );

    expect(screen.getAllByText(/Osmania General Hospital/i).length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole('button', { name: '-25u' })[0]);
    expect(onAdjustStock).toHaveBeenCalledTimes(1);

    const verifyButtons = screen.getAllByRole('button', { name: /Verify/i });
    expect(verifyButtons.length).toBeGreaterThan(0);

    await user.click(verifyButtons[0]);
    const batchInput = screen.getByLabelText(/Batch number/i);
    await user.clear(batchInput);
    await user.type(batchInput, 'VER-BATCH-2026');
    await user.click(screen.getByRole('button', { name: 'Save Record' }));

    expect(onVerifyBatch).toHaveBeenCalledTimes(1);
    expect(onVerifyBatch.mock.calls[0][1]).toBe('VER-BATCH-2026');
  });
});
