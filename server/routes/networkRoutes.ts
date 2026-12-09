import { Router } from 'express';
import { getStore } from '../middleware/sessionStore.ts';

export function createNetworkRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'medsupply-hyderabad-intelligence' });
  });

  router.get('/network/snapshot', (req, res) => {
    res.json(getStore(req).getSnapshot());
  });

  router.post('/network/reset', (req, res) => {
    res.json(getStore(req).reset());
  });

  router.post('/network/advance-day', (req, res) => {
    const rawDays = req.body?.days;
    if (
      rawDays !== undefined &&
      (typeof rawDays !== 'number' || !Number.isInteger(rawDays) || rawDays < 1 || rawDays > 7)
    ) {
      res.status(400).json({ error: 'days must be an integer between 1 and 7.' });
      return;
    }
    res.json(getStore(req).advanceDay(rawDays ?? 1));
  });

  return router;
}
