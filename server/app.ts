import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  apiErrorHandler,
  createHelmetMiddleware,
  createRateLimiter,
  permissionsPolicyMiddleware,
  sameOriginGuard,
} from './middleware/security.ts';
import { createAiRouter } from './routes/aiRoutes.ts';
import { createInventoryRouter } from './routes/inventoryRoutes.ts';
import { createNetworkRouter } from './routes/networkRoutes.ts';
import { createProposalRouter } from './routes/proposalRoutes.ts';

export function createApiApp() {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';

  app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
  app.disable('x-powered-by');

  app.use(compression());
  app.use(createHelmetMiddleware(isProduction));
  app.use(permissionsPolicyMiddleware);
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', sameOriginGuard);
  app.use('/api/inventory/import-csv', express.json({ limit: '1mb' }));
  app.use(express.json({ limit: '16kb' }));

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

  app.use('/api', createNetworkRouter());
  app.use('/api', createInventoryRouter());
  app.use('/api', createProposalRouter(aiLimiter));
  app.use('/api', createAiRouter(aiLimiter));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if ((err as { type?: string })?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body too large.' });
      return;
    }
    next(err);
  });
  app.use(apiErrorHandler);

  return app;
}
