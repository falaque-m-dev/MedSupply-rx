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

  it('uploads clinic CSV batch files and surfaces inline safety feedback', async () => {
    const user = userEvent.setup();
    const onVerifyBatch = vi.fn().mockResolvedValue(undefined);
    const onImportCsv = vi
      .fn()
      .mockResolvedValueOnce({ importedCount: 2, flaggedCount: 1 })
      .mockRejectedValueOnce(new Error('Row 2: unknown medicine SKU "BAD-SKU".'));

    render(
      <InventoryLedger
        facilities={SEED_FACILITIES}
        forecasts={forecasts}
        batches={SEED_BATCHES}
        selectedFacilityId={null}
        selectedZone={null}
        mode="inventory"
        onVerifyBatch={onVerifyBatch}
        onImportCsv={onImportCsv}
      />
    );

    const fileInput = screen.getByLabelText('Import clinic batch CSV file') as HTMLInputElement;
    const validFile = new File(
      ['facility,sku,quantity\nHYD-D,MED-ORS,90\nHYD-F,MED-DOLO650,120'],
      'clinic-stock.csv',
      { type: 'text/csv' }
    );
    Object.defineProperty(validFile, 'text', {
      value: async () => 'facility,sku,quantity\nHYD-D,MED-ORS,90\nHYD-F,MED-DOLO650,120',
    });

    await user.upload(fileInput, validFile);
    expect(onImportCsv).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent(
      /Imported 2 clinic batch records \(1 missing batch\/expiry fields placed under 18d safety limit\)/i
    );

    const badFile = new File(['facility,sku,quantity\nHYD-D,BAD-SKU,10'], 'bad.csv', {
      type: 'text/csv',
    });
    Object.defineProperty(badFile, 'text', {
      value: async () => 'facility,sku,quantity\nHYD-D,BAD-SKU,10',
    });

    await user.upload(fileInput, badFile);
    expect(await screen.findByRole('alert')).toHaveTextContent(/unknown medicine SKU/i);
  });
});
