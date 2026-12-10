# Requirements Traceability

**Scope.** MedSupply serves the *Chief Pharmacist / Hospital Supply Director* of a hospital network (demo: seeded networks for Hyderabad, Delhi, Mumbai and Bengaluru). It answers one question: *which medicines will run out or expire, and what is the safest action today?* Everything below supports that story. The guided tour, live demo dock and theme switcher are supporting features, not requirements.

`npm run check:trace` fails if any path below does not exist or a row has no test.

| ID | Requirement | Persona | Implementation | Verified by |
|---|---|---|---|---|
| REQ-01 | Forecast days to stockout per facility and medicine, with trend, confidence and a 7-day horizon | Chief Pharmacist | `server/engine/forecaster.ts` | `server/tests/engine.test.ts` |
| REQ-02 | Rescue near-expiry stock by FEFO transfers between facilities, choosing multi-hop or split-donor routes | Supply Director | `server/engine/transferOption.ts`, `server/engine/dataStructures.ts` | `server/tests/engine.test.ts` |
| REQ-03 | Block cold-chain medicines on unrefrigerated corridors and when the cold-chain hub is offline | Chief Pharmacist | `server/engine/dataStructures.ts`, `server/engine/critic.ts` | `server/tests/engine.test.ts` |
| REQ-04 | Never leave a donor below its safety floor, never ship stock that expires in transit, never move expiry risk to another shelf | Chief Pharmacist | `server/engine/critic.ts` | `server/tests/engine.test.ts` |
| REQ-05 | Impute missing clinic records conservatively and block approval when data confidence is too low | Clinic Pharmacist | `server/engine/imputation.ts`, `server/engine/critic.ts` | `server/tests/engine.test.ts`, `e2e/medsupply.spec.ts` |
| REQ-06 | Offer clinically approved therapeutic substitution requiring pharmacist sign-off | Clinical Pharmacist | `server/engine/substitutionOption.ts` | `server/tests/engine.test.ts` |
| REQ-07 | Generate emergency purchase quotes from several vendors and reject orders that arrive too late | Procurement Officer | `server/engine/procurementOption.ts` | `server/tests/api.test.ts`, `server/tests/engine.test.ts` |
| REQ-08 | Approve a decision atomically: revalidate guardrails, move stock, write an audit event, produce a printable packet | Chief Pharmacist | `server/engine/approval.ts`, `server/engine/packet.ts` | `server/tests/engine.test.ts`, `e2e/medsupply.spec.ts` |
| REQ-09 | Import clinic stock from CSV with strict bounds and reject bad rows | Clinic Pharmacist | `server/engine/csv.ts` | `server/tests/engine.test.ts`, `server/tests/api.test.ts` |
| REQ-10 | Simulate shocks (dengue surge, supplier delay, cold-chain outage, holiday) and advance the clock | Supply Director | `server/engine/stateMutations.ts`, `server/engine/stateStore.ts` | `server/tests/api.test.ts`, `server/tests/engine.test.ts` |
| REQ-11 | Parse advisory notes, explain decisions and answer questions with AI grounded in live state, always with a deterministic fallback | Chief Pharmacist | `server/ai/copilot.ts`, `server/ai/explainer.ts`, `server/ai/signalParser.ts`, `server/ai/fallbacks.ts` | `server/tests/providers.test.ts`, `server/tests/responseCache.test.ts`, `server/tests/api.test.ts` |
| REQ-12 | Protect the service: security headers, bounded rate limiting, input validation, session isolation, safe errors | Operator | `server/middleware/security.ts`, `server/middleware/sessionStore.ts`, `server/validators.ts` | `server/tests/middleware.test.ts`, `server/tests/validators.test.ts`, `server/tests/api.test.ts` |
| REQ-13 | Be usable by everyone: keyboard and screen-reader operation, WCAG AA contrast in both themes, language switch (English, Hindi, Telugu, Urdu with RTL), high-contrast and large-text modes | All users | `src/i18n/index.ts`, `src/components/layout/PreferencesMenu.tsx`, `src/components/map/FacilityStatusList.tsx` | `e2e/medsupply.spec.ts`, `src/tests/i18n.test.tsx`, `src/tests/FacilityStatusList.test.tsx` |
| REQ-14 | Show road routes and distances between facilities, with offline corridor estimates and Google Maps hand-off | Logistics Coordinator | `src/utils/geo/routing.ts`, `src/utils/geo/distance.ts` | `server/tests/geo.test.ts` |
