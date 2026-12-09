import { RequestHandler, Router } from 'express';
import { OptimizationOption } from '../../shared/types.ts';
import { explainProposalWithAI } from '../ai/geminiService.ts';
import { DEMO_APPROVER, getStore, sendRouteError } from '../middleware/sessionStore.ts';

export function createProposalRouter(aiLimiter: RequestHandler): Router {
  const router = Router();

  router.post('/proposals/:id/approve', (req, res) => {
    const optionKind = req.body?.optionKind as OptimizationOption['kind'];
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

    const store = getStore(req);

    if (vendorName && optionKind === 'emergency_procurement') {
      const snapshot = store.getSnapshot();
      const proposal = snapshot.proposals.find((p) => p.id === req.params.id);
      const poOpt = proposal?.options.find((o) => o.kind === 'emergency_procurement');
      const allowedVendors = new Set<string>([
        ...(poOpt?.procurementDetail?.vendorName ? [poOpt.procurementDetail.vendorName] : []),
        ...(poOpt?.procurementDetail?.vendorQuotes?.map((q) => q.vendorName) ?? []),
      ]);
      if (allowedVendors.size > 0 && !allowedVendors.has(vendorName)) {
        res.status(400).json({
          error: 'Selected vendorName does not match available supplier quotes.',
        });
        return;
      }
    }

    try {
      const result = store.approveProposal(
        req.params.id,
        optionKind,
        DEMO_APPROVER,
        vendorName
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/proposals/:id/reject', (req, res) => {
    const reason =
      typeof req.body?.reason === 'string'
        ? req.body.reason.trim().slice(0, 200)
        : undefined;
    try {
      const snapshot = getStore(req).rejectProposal(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  router.post('/proposals/:id/explain', aiLimiter, async (req, res) => {
    try {
      const store = getStore(req);
      const snapshot = store.getSnapshot();
      const proposal = snapshot.proposals.find((p) => p.id === req.params.id);
      if (!proposal) {
        res.status(404).json({ error: 'Proposal not found' });
        return;
      }
      const explanation = await explainProposalWithAI(proposal);
      res.json({ explanation });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  return router;
}
