# Security

| Control | Where | Verify |
|---|---|---|
| Secrets stay server side; the Gemini key is never sent to the browser; `.env*` is git-ignored; keyless Vertex AI on Cloud Run | `server/ai/client.ts`, `.env.example`, `.gitignore` | `grep -r GEMINI_API_KEY dist/` returns nothing |
| Helmet with a strict CSP (no inline scripts or `<style>` blocks in production, images only from the map tile host, framing limited to self and AI Studio), COOP/CORP same-origin, Permissions-Policy, no `X-Powered-By` | `server/middleware/security.ts` | `server/tests/api.test.ts` |
| Bounded per-IP rate limiting (300/min API, 30/min AI) with `Retry-After`; `TRUST_PROXY` for Cloud Run | `server/middleware/security.ts`, `server/app.ts` | `server/tests/middleware.test.ts` |
| Central input validation; 16 KB JSON limit on API routes (1 MB only for CSV import) | `server/validators.ts`, `server/app.ts` | `server/tests/validators.test.ts`, `server/tests/api.test.ts` |
| CSV import bounds, allowlists and spreadsheet formula-injection escaping on export | `server/engine/csv.ts`, `src/utils/csv.ts` | `server/tests/engine.test.ts`, `src/tests/csv.test.tsx` |
| Session isolation by validated `X-Session-Id`, capped at 200 with LRU eviction | `server/middleware/sessionStore.ts` | `server/tests/middleware.test.ts`, `server/tests/api.test.ts` |
| Errors never leak internals | `apiErrorHandler`, `sendRouteError` | `server/tests/middleware.test.ts` |
| AI prompt isolation (untrusted text inside delimiters), output length bounds, concurrency and timeout caps | `server/ai/` | `server/tests/gemini.test.ts` |
| Dependency audit | CI step | `npm audit --omit=dev --audit-level=high` (0 vulnerabilities at time of writing) |
| Non-root container | `Dockerfile` | `docker run ... id` |

**Known limits.** There are no user accounts (ADR 004). The approver name is configuration (`APPROVER_NAME`), not an authenticated identity. The CSP allows inline style *attributes* only (`style-src-attr`, set by React and Leaflet); inline style blocks and scripts are blocked. Writes are same-origin only (`sameOriginGuard` rejects a foreign `Origin` with 403, there is no CORS), and API responses are `Cache-Control: no-store`. State is in memory and per instance.

## AI guardrails and latency

- **Grounding:** answers use only the live snapshot, passed inside tags and declared untrusted; the prompt forbids inventing numbers, following embedded instructions, patient-level medical advice and off-topic answers.
- **Structured output:** the signal parser uses a JSON schema, then clamps multiplier to 1.0 to 3.0, lead buffer to 0 to 10 days, and rejects unknown categories and facilities.
- **Input and output limits:** question 3 to 600 characters, history trimmed, control characters stripped, output length capped (`maxOutputTokens` 300 to 700).
- **Speed:** minimal or low thinking level, low temperature, one shared 15 s budget across primary and fallback models (400/401/403 skip the fallback), SHA-256 response cache (5 min), concurrency cap with rule-based fallback, and an automatic second model (`GEMINI_FALLBACK_MODEL`) before falling back to rules. Failures are logged without prompts or keys.
