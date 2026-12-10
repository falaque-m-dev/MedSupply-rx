# Testing

Run everything: `npm run test:coverage && npm run test:e2e`.

| Layer | Files | What it proves |
|---|---|---|
| Engine and API (Vitest, node) | `server/tests/engine.test.ts`, `api.test.ts` | forecasting, FEFO, guardrails, approval reconciliation, CSV, sessions, headers |
| Middleware and validators | `middleware.test.ts`, `validators.test.ts`, `constants.test.ts` | rate limit, session IDs, error handler, input checks, scoring weights |
| AI layer (mocked SDK) | `providers.test.ts`, `responseCache.test.ts`, `signalParser.test.ts`, `gemini.test.ts` | provider chain (Gemini, Vertex, rules), cache behaviour, response clamping and fallback, prompt isolation |
| Routes and performance | `proposalRoutes.test.ts`, `performance.test.ts` | proposal validation and 404s; engine time budgets; gzip cuts the snapshot by over 80% |
| Geo | `geo.test.ts` | coordinates, road maths, Maps URLs |
| Components and hooks (Testing Library, jsdom) | `src/tests/*.test.tsx` | modals, scenarios, ledger, CSV export, language and preferences, screen-reader facility list, API client (session id, errors, snapshot validation), theme hook |
| End to end (Playwright, Chromium) | `e2e/medsupply.spec.ts` | the guardrail-blocks-then-approve clinical flow; axe on all views |

**Numbers at time of writing:** 103 Vitest checks in 21 files; about 90% line coverage on `server/engine` and about 72% across `server/`, `src/utils` and `src/hooks`. 4 Playwright tests. UI components are covered by Playwright and component tests rather than the coverage figure. CI runs all of it plus typecheck, lint, limits, traceability, audit and both builds.

**Known limits.** Vertex AI was tested against a mocked SDK only. Translations are not tested for linguistic quality.
