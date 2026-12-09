import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import helmet from 'helmet';
import { OptimizationOption, ShockScenario } from '../shared/types.ts';
import {
  askSupplyCopilot,
  explainProposalWithAI,
  parseClinicalContextSignal,
} from './ai/geminiService.ts';
import { SupplyStateStore } from './engine/stateStore.ts';

const DEFAULT_SESSION = 'default';
const MAX_SESSIONS = 200;
const DEMO_APPROVER = 'Dr. Elena Vance, PharmD';

const sessionStores = new Map<string, SupplyStateStore>();

function getSessionId(req: Request): string {
  const raw = req.header('x-session-id');
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_SESSION;
  }
  if (/^[A-Za-z0-9_-]{6,64}$/.test(raw)) {
    return raw;
  }
  const error = new Error('Invalid X-Session-Id header.') as Error & { statusCode?: number };
  error.statusCode = 400;
  throw error;
}

function getStore(req: Request): SupplyStateStore {
  const sessionId = getSessionId(req);
  const existing = sessionStores.get(sessionId);
  if (existing) {
    // Refresh insertion order so the oldest *unused* session is evicted first.
    sessionStores.delete(sessionId);
    sessionStores.set(sessionId, existing);
    return existing;
  }

  if (sessionStores.size >= MAX_SESSIONS) {
    const oldest = sessionStores.keys().next().value;
    if (oldest !== undefined) sessionStores.delete(oldest);
  }

  const created = new SupplyStateStore();
  sessionStores.set(sessionId, created);
  return created;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function sendRouteError(res: Response, err: unknown): void {
  const status = (err as { statusCode?: number }).statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: (err as Error).message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Unexpected server error.' });
}

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
}

function createRateLimiter({ windowMs, max, message }: RateLimitOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 2000) {
        for (const [ip, value] of hits) {
          if (value.resetAt <= now) hits.delete(ip);
        }
      }
      while (hits.size > 5000) {
        const oldest = hits.keys().next().value;
        if (oldest === undefined) break;
        hits.delete(oldest);
      }
      next();
      return;
    }

    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000).toString());
      res.status(429).json({ error: message });
      return;
    }

    next();
  };
}

export function createApiApp() {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';

  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: isProduction
            ? ["'self'"]
            : ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: [
            "'self'",
            'https://router.project-osrm.org',
            ...(isProduction ? [] : ['ws:', 'wss:']),
          ],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: isProduction ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    createRateLimiter({
      windowMs: 60_000,
      max: 300,
      message: 'Too many requests. Please slow down and try again shortly.',
    })
  );

  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    message: 'AI request limit reached. Please wait a minute before retrying.',
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'medsupply-hyderabad-intelligence' });
  });

  app.get('/api/network/snapshot', (req, res) => {
    res.json(getStore(req).getSnapshot());
  });

  app.post('/api/network/reset', (req, res) => {
    res.json(getStore(req).reset());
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
    res.json(getStore(req).advanceDay(rawDays ?? 1));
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
      res.json(getStore(req).adjustInventoryStock(facilityId, sku, deltaUnits, reason));
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/scenarios/:id/toggle', (req, res) => {
    const scenarioId = req.params.id as ShockScenario['id'];
    try {
      const snapshot = getStore(req).toggleScenario(scenarioId);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/signals/toggle/:id', (req, res) => {
    try {
      const snapshot = getStore(req).toggleClinicalSignal(req.params.id);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/signals/parse', aiLimiter, async (req, res) => {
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
      const store = getStore(req);
      const current = store.getSnapshot();
      const parsed = await parseClinicalContextSignal(rawText, current.facilities);
      const updated = store.addClinicalSignal(parsed);
      res.json({ signal: parsed, snapshot: updated });
    } catch (err) {
      sendRouteError(res, err);
    }
  });

  app.post('/api/proposals/:id/approve', (req, res) => {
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
        res.status(400).json({ error: 'Selected vendorName does not match available supplier quotes.' });
        return;
      }
    }

    try {
      // Approver identity is assigned server-side; the client cannot spoof the audit trail.
      const result = store.approveProposal(req.params.id, optionKind, DEMO_APPROVER, vendorName);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/proposals/:id/reject', (req, res) => {
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 200) : undefined;
    try {
      const snapshot = getStore(req).rejectProposal(req.params.id, reason);
      res.json(snapshot);
    } catch (err) {
      res.status(404).json({ error: (err as Error).message });
    }
  });

  app.post('/api/proposals/:id/explain', aiLimiter, async (req, res) => {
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

  app.post('/api/batches/:id/verify', (req, res) => {
    const batchNumber =
      typeof req.body?.batchNumber === 'string' ? req.body.batchNumber.trim().slice(0, 40) : '';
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

  app.post('/api/batches/:id/quarantine', (req, res) => {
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

  app.post('/api/copilot', aiLimiter, async (req, res) => {
    const question =
      typeof req.body?.question === 'string' ? req.body.question.trim() : '';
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

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if ((err as { type?: string })?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if ((err as { statusCode?: number })?.statusCode === 400) {
      res.status(400).json({ error: (err as Error).message });
      return;
    }
    res.status(500).json({ error: 'Unexpected server error.' });
  });

  return app;
}
