import { RequestHandler, Router } from 'express';
import { askSupplyCopilot, parseClinicalContextSignal } from '../ai/geminiService.ts';
import { getStore, sendRouteError } from '../middleware/sessionStore.ts';

export function createAiRouter(aiLimiter: RequestHandler): Router {
  const router = Router();

  router.post('/signals/toggle/:id', (req, res) => {
    try {
      const snapshot = getStore(req).toggleClinicalSignal(req.params.id);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.post('/signals/parse', aiLimiter, async (req, res) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
    if (!rawText || rawText.length < 5) {
      res.status(400).json({
        error: 'Please provide a clinical or operational advisory note (min 5 characters).',
      });
      return;
    }
    if (rawText.length > 600) {
      res.status(400).json({ error: 'Advisory note must be 600 characters or fewer.' });
      return;
    }

    try {
      const store = getStore(req);
      const current = store.getSnapshot();
      const parsed = await parseClinicalContextSignal(rawText, current.facilities);
      const updated = store.addClinicalSignal(parsed);
      res.json({ signal: parsed, snapshot: updated });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  router.post('/copilot', aiLimiter, async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!question || question.length < 3 || question.length > 600) {
      res.status(400).json({
        error: 'Please enter a valid operational question between 3 and 600 characters.',
      });
      return;
    }

    const sanitizedHistory: Array<{ role: 'user'; text: string }> = rawHistory
      .slice(-10)
      .flatMap((entry: unknown) => {
        if (!entry || typeof entry !== 'object') return [];
        const record = entry as { role?: unknown; text?: unknown };
        if (record.role !== 'user') return [];
        if (typeof record.text !== 'string') return [];
        const trimmedText = record.text.trim().slice(0, 600);
        return trimmedText ? [{ role: 'user' as const, text: trimmedText }] : [];
      });

    try {
      const snapshot = getStore(req).getSnapshot();
      const answer = await askSupplyCopilot(question, snapshot, sanitizedHistory);
      res.json({ answer });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  return router;
}
