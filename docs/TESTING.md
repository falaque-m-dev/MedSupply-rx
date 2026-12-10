# Testing

Run everything: `npm run test:coverage && npm run test:e2e`.

| Layer | Files | What it proves |
|---|---|---|
| Engine and API (Vitest, node) | `server/tests/engine.test.ts`, `api.test.ts` | forecasting, FEFO, guardrails, approval reconciliation, CSV, sessions, headers |
| Middleware and validators | `middleware.test.ts`, `validators.test.ts`, `constants.test.ts` | rate limit, session IDs, error handler, input checks, scoring weights |
| AI layer (mocked SDK) | `providers.test.ts`, `responseCache.test.ts`, `gemini.test.ts` | provider chain (Gemini, Vertex, rules), cache behaviour, model resolution |
| Geo | `geo.test.ts` | coordinates, road maths, Maps URLs |
| Components (Testing Library, jsdom) | `src/tests/*.test.tsx` | modals, scenarios, ledger, CSV export, language and preferences, screen-reader facility list |
| End to end (Playwright, Chromium) | `e2e/medsupply.spec.ts` | the guardrail-blocks-then-approve clinical flow; axe on all views |

**Numbers at time of writing:** 66 Vitest checks in 16 files; about 88% line coverage on `server/engine`, about 66% across `server/`, `src/utils`, `src/hooks`. UI components are covered by Playwright and component tests rather than the coverage figure. CI runs all of it plus typecheck, lint, limits, traceability, audit and both builds.

**Known limits.** Vertex AI was tested against a mocked SDK only. Translations are not tested for linguistic quality.
