import type { NextFunction, Request, RequestHandler, Response } from 'express';
import helmet from 'helmet';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message: string;
}

export function createRateLimiter({
  windowMs,
  max,
  message,
}: RateLimitOptions): RequestHandler {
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

export function createHelmetMiddleware(isProduction: boolean): RequestHandler {
  return helmet({
    xFrameOptions: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: isProduction
          ? ["'self'"]
          : ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        styleSrc: isProduction ? ["'self'"] : ["'self'", "'unsafe-inline'"],
        styleSrcAttr: ["'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://server.arcgisonline.com', 'https://services.arcgisonline.com'],
        connectSrc: [
          "'self'",
          'https://router.project-osrm.org',
          ...(isProduction ? [] : ['ws:', 'wss:']),
        ],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'", 'https://aistudio.google.com', 'https://*.aistudio.google.com'],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: process.env.FORCE_HTTPS === 'true' ? [] : null,
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
}

export function permissionsPolicyMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

export function apiErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if ((err as { type?: string })?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON request body.' });
    return;
  }
  if ((err as { statusCode?: number })?.statusCode === 400) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }
  res.status(500).json({ error: 'Unexpected server error.' });
}

export function sameOriginGuard(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.header('origin');
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = '';
    }
    if (originHost !== req.header('host')) {
      res.status(403).json({ error: 'Cross-origin requests are not allowed.' });
      return;
    }
  }
  next();
}
