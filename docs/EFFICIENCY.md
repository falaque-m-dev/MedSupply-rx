# Efficiency

All figures below were measured on a development laptop; re-run the commands to reproduce.

## Measured

| What | Result | How to reproduce |
|---|---|---|
| Full cold snapshot (forecast, optimise, critic) for 19 facilities and 17 medicines | about 0.8 ms median, 2.4 ms p95 | `server/tests/performance.test.ts` (budget: under 50 ms) |
| Recompute after a change (toggle a shock, then read) | about 0.5 ms median | same test |
| Repeated snapshot read | cached, effectively 0 ms (budget: under 5 ms) | same test |
| Snapshot API payload | 159 KB raw, 17.9 KB gzip (89% smaller) | `curl -H 'Accept-Encoding: gzip' localhost:3000/api/network/snapshot \| wc -c` |
| Main JS bundle | 98.6 KB raw, 28.4 KB gzip on the wire | `curl` the hashed file under `/assets/` |
| Hashed build assets | `Cache-Control: public, max-age=31536000, immutable`; `index.html` is revalidated | `curl -I localhost:3000/assets/<file>` |
| Lighthouse (production build served locally, emulated mobile, headless Chromium) | performance 89, accessibility 97, best practices 96, SEO 100; first contentful paint 2.8 s, layout shift 0.025, 456 KiB total | `npx lighthouse@12 http://localhost:3000/` |

Because the engine already answers in about a millisecond, caching shortest paths between facilities was evaluated and deliberately not added.

## Design choices that keep it cheap

| Practice | Where | Verify |
|---|---|---|
| Gzip for API and static responses | `server/app.ts` (`compression`) | `server/tests/performance.test.ts` |
| Long-lived caching of hashed assets | `server.ts` | `curl -I` as above |
| Heap-based urgency and FEFO queues; Dijkstra over a small corridor graph | `server/engine/dataStructures.ts` | `server/tests/engine.test.ts` |
| Snapshot memoisation, invalidated only on mutation | `server/engine/stateStore.ts` | `server/tests/engine.test.ts` |
| AI response cache (SHA-256 key, LRU 200 entries, 5 min TTL); errors and fallbacks never cached | `server/ai/responseCache.ts` | `server/tests/responseCache.test.ts` |
| Bounded memory: 200 sessions, rate-limiter map capped at 5000, AI concurrency cap | `sessionStore.ts`, `security.ts`, `server/ai/client.ts` | `server/tests/middleware.test.ts` |
| Code splitting: modals, drawer, reports and the map load lazily; vendor chunks split | `src/components/lazyComponents.ts`, `vite.config.ts` | `npm run build` |
| Small image: multi-stage build, production dependencies only | `Dockerfile` | `docker build .` |

## Known limits

- The Lighthouse run is local and throttled, not the deployed Cloud Run URL. Run it again against the live URL for a real-network figure.
- The first Lighthouse run could not compute a performance score (trace processing error on the older bundled Chromium); the second run did. Treat the performance score as indicative.
- Map tiles and fonts come from third-party hosts and are outside this server's control.
- No sustained load test was run.
