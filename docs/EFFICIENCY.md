# Efficiency

| Practice | Where | Verify |
|---|---|---|
| Heap-based urgency and FEFO queues; Dijkstra over a small corridor graph | `server/engine/dataStructures.ts` | `server/tests/engine.test.ts` |
| Snapshot memoisation, invalidated only on mutation | `server/engine/stateStore.ts` | `server/tests/engine.test.ts` ("Snapshot cache is reused") |
| AI response cache (SHA-256 key, LRU 200 entries, 5 min TTL); errors and fallbacks are never cached | `server/ai/responseCache.ts` | `server/tests/responseCache.test.ts` |
| Bounded memory: 200 sessions, rate-limiter map capped at 5000, AI concurrency cap | `sessionStore.ts`, `security.ts`, `server/ai/client.ts` | `server/tests/middleware.test.ts` |
| Code splitting: modals, drawer, reports and the map load lazily; vendor chunks split | `src/components/lazyComponents.ts`, `vite.config.ts` | `npm run build` (chunk sizes in output) |
| Small image: multi-stage build, production dependencies only | `Dockerfile` | `docker build .` |

**Known limits.** No load test or profiler run was performed; the claims above are structural, not measured latencies.
