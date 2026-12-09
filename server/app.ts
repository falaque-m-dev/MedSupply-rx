import express from 'express';
import { OptimizationOption, ShockScenario } from '../shared/types.ts';
import {
  askSupplyCopilot,
  explainProposalWithAI,
  parseClinicalContextSignal,
} from './ai/geminiService.ts';
import { supplyStore } from './engine/stateStore.ts';

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'medsupply-hyderabad-intelligence' });
  });

  app.get('/api/network/snapshot', (_req, res) => {
    res.json(supplyStore.getSnapshot());
  });

  app.post('/api/network/reset', (_req, res) => {
    res.json(supplyStore.reset());
  });

  app.post('/api/network/advance-day', (req, res) => {
    const rawDays = req.body?.days;
    if (
      rawDays !== undefined &&
      (typeof rawDays !== 'number' || !Number.isInteger(rawDays) || rawDays < 1 || rawDays > 7)
    ) {
      res.status(400).json({ error: 'days must be an integer between 1 and 7.' });
      return;
    }
    res.json(supplyStore.advanceDay(rawDays ?? 1));
  });

  app.post('/api/inventory/adjust', (req, res) => {
    const facilityId = typeof req.body?.facilityId === 'string' ? req.body.facilityId.trim() : '';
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
        error: 'Valid facilityId, sku, and non-zero integer deltaUnits (-5000..5000) required.',
      });
      return;
    }

    try {
      res.json(supplyStore.adjustInventoryStock(facilityId, sku, deltaUnits, reason));
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/scenarios/:id/toggle', (req, res) => {
    const scenarioId = req.params.id as ShockScenario['id'];
    try {
      const snapshot = supplyStore.toggleScenario(scenarioId);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/signals/toggle/:id', (req, res) => {
    try {
      const snapshot = supplyStore.toggleClinicalSignal(req.params.id);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/signals/parse', async (req, res) => {
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
    if (!rawText || rawText.length < 5) {
      res.status(400).json({ error: 'Please provide a clinical or operational advisory note (min 5 characters).' });
      return;
    }
    if (rawText.length > 600) {
      res.status(400).json({ error: 'Advisory note must be 600 characters or fewer.' });
      return;
    }

    try {
      const current = supplyStore.getSnapshot();
      const parsed = await parseClinicalContextSignal(rawText, current.facilities);
      const updated = supplyStore.addClinicalSignal(parsed);
      res.json({ signal: parsed, snapshot: updated });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  app.post('/api/proposals/:id/approve', (req, res) => {
    const optionKind = req.body?.optionKind as OptimizationOption['kind'];
    const approverName =
      typeof req.body?.approverName === 'string' && req.body.approverName.trim()
        ? req.body.approverName.trim().slice(0, 80)
        : 'Dr. Elena Vance, PharmD';
    const vendorName =
      typeof req.body?.vendorName === 'string' && req.body.vendorName.trim()
        ? req.body.vendorName.trim().slice(0, 100)
        : undefined;

    const validKinds: OptimizationOption['kind'][] = [
      'inter_facility_transfer',
      'therapeutic_substitution',
      'emergency_procurement',
    ];
    if (!validKinds.includes(optionKind)) {
      res.status(400).json({ error: 'Invalid optionKind supplied.' });
      return;
    }

    if (vendorName && optionKind === 'emergency_procurement') {
      const snapshot = supplyStore.getSnapshot();
      const proposal = snapshot.proposals.find((p) => p.id === req.params.id);
      const poOpt = proposal?.options.find((o) => o.kind === 'emergency_procurement');
      const allowedVendors = new Set<string>([
        ...(poOpt?.procurementDetail?.vendorName ? [poOpt.procurementDetail.vendorName] : []),
        ...(poOpt?.procurementDetail?.vendorQuotes?.map((q) => q.vendorName) ?? []),
      ]);
      if (allowedVendors.size > 0 && !allowedVendors.has(vendorName)) {
        res.status(400).json({ error: 'Selected vendorName does not match available supplier quotes.' });
        return;
      }
    }

    try {
      const result = supplyStore.approveProposal(
        req.params.id,
        optionKind,
        approverName,
        vendorName
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/proposals/:id/reject', (req, res) => {
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
    try {
      const snapshot = supplyStore.rejectProposal(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/proposals/:id/explain', async (req, res) => {
    const snapshot = supplyStore.getSnapshot();
    const proposal = snapshot.proposals.find((p) => p.id === req.params.id);
    if (!proposal) {
      res.status(404).json({ error: 'Proposal not found' });
      return;
    }
    try {
      const explanation = await explainProposalWithAI(proposal);
      res.json({ explanation });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  app.post('/api/batches/:id/verify', (req, res) => {
    const batchNumber =
      typeof req.body?.batchNumber === 'string' ? req.body.batchNumber.trim().slice(0, 40) : '';
    const expiryDate =
      typeof req.body?.expiryDate === 'string' ? req.body.expiryDate.trim() : '';

    if (!batchNumber || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      res.status(400).json({
        error: 'Valid batchNumber and expiryDate (YYYY-MM-DD) are required.',
      });
      return;
    }

    try {
      const snapshot = supplyStore.verifyIncompleteBatch(
        req.params.id,
        batchNumber,
        expiryDate
      );
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/batches/:id/quarantine', (req, res) => {
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 120)
        : undefined;
    try {
      const snapshot = supplyStore.quarantineBatch(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/copilot', async (req, res) => {
    const question =
      typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!question || question.length < 3 || question.length > 600) {
      res.status(400).json({
        error: 'Please enter a valid operational question between 3 and 600 characters.',
      });
      return;
    }

    const sanitizedHistory: Array<{ role: 'user' | 'model'; text: string }> = rawHistory
      .slice(-10)
      .flatMap((entry: unknown) => {
        if (!entry || typeof entry !== 'object') return [];
        const record = entry as { role?: unknown; text?: unknown };
        if (record.role !== 'user' && record.role !== 'model') return [];
        if (typeof record.text !== 'string') return [];
        const trimmedText = record.text.trim().slice(0, 600);
        return trimmedText ? [{ role: record.role, text: trimmedText }] : [];
      });

    try {
      const snapshot = supplyStore.getSnapshot();
      const answer = await askSupplyCopilot(question, snapshot, sanitizedHistory);
      res.json({ answer });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  return app;
}
