import { Router } from 'express';
import { ShockScenario } from '../../shared/types.ts';
import { getStore, isValidIsoDate } from '../middleware/sessionStore.ts';

export function createInventoryRouter(): Router {
  const router = Router();

  router.post('/inventory/adjust', (req, res) => {
    const facilityId =
      typeof req.body?.facilityId === 'string' ? req.body.facilityId.trim() : '';
    const sku = typeof req.body?.sku === 'string' ? req.body.sku.trim() : '';
    const deltaUnits = typeof req.body?.deltaUnits === 'number' ? req.body.deltaUnits : 0;
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 120)
        : undefined;

    if (
      !facilityId ||
      !sku ||
      deltaUnits === 0 ||
      !Number.isInteger(deltaUnits) ||
      Math.abs(deltaUnits) > 5000
    ) {
      res.status(400).json({
        error:
          'Valid facilityId, sku, and non-zero integer deltaUnits (-5000..5000) required.',
      });
      return;
    }

    try {
      res.json(getStore(req).adjustInventoryStock(facilityId, sku, deltaUnits, reason));
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.post('/inventory/import-csv', (req, res) => {
    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    if (!csvText.trim()) {
      res.status(400).json({ error: 'csvText payload is required.' });
      return;
    }

    try {
      const result = getStore(req).importBatchesFromCsv(csvText);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/scenarios/:id/toggle', (req, res) => {
    const scenarioId = req.params.id as ShockScenario['id'];
    try {
      const snapshot = getStore(req).toggleScenario(scenarioId);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.post('/batches/:id/verify', (req, res) => {
    const batchNumber =
      typeof req.body?.batchNumber === 'string'
        ? req.body.batchNumber.trim().slice(0, 40)
        : '';
    const expiryDate =
      typeof req.body?.expiryDate === 'string' ? req.body.expiryDate.trim() : '';

    if (!batchNumber || !isValidIsoDate(expiryDate)) {
      res.status(400).json({
        error: 'Valid batchNumber and expiryDate (YYYY-MM-DD) are required.',
      });
      return;
    }

    try {
      const snapshot = getStore(req).verifyIncompleteBatch(
        req.params.id,
        batchNumber,
        expiryDate
      );
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.post('/batches/:id/quarantine', (req, res) => {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 120)
        : undefined;
    try {
      const snapshot = getStore(req).quarantineBatch(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  return router;
}
