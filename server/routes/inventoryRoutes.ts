import { Router } from 'express';
import { ShockScenario } from '../../shared/types.ts';
import { getStore, isValidIsoDate } from '../middleware/sessionStore.ts';
import { int, str } from '../validators.ts';

export function createInventoryRouter(): Router {
  const router = Router();

  router.post('/inventory/adjust', (req, res) => {
    const facilityId = str(req.body?.facilityId, 64);
    const sku = str(req.body?.sku, 64);
    const deltaUnits = int(req.body?.deltaUnits, -5000, 5000);
    const reason = str(req.body?.reason, 120) || undefined;

    if (!facilityId || !sku || !deltaUnits) {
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
    const batchNumber = str(req.body?.batchNumber, 40);
    const expiryDate = str(req.body?.expiryDate, 32);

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
    const reason = str(req.body?.reason, 120) || undefined;
    try {
      const snapshot = getStore(req).quarantineBatch(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  return router;
}
