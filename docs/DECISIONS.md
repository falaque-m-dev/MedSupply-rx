# Architecture Decision Records

## ADR 001: Single Node service, React SPA, Google platform end to end
**Context.** A hackathon on Google technologies; one deployable unit keeps the demo simple.
**Decision.** One Express 4 server serves the API and the built React 19 app. AI is Google Gemini (`@google/genai`) with Vertex AI as the keyless option on Google Cloud. Hosting is Cloud Run, secrets live in Secret Manager, directions open in Google Maps.
**Consequences.** One container, one health check (`/api/health`). Sessions are in memory, so the demo runs with a single Cloud Run instance (ADR 004).

## ADR 002: The decision engine is deterministic and pure
**Context.** Language models invent numbers. Stock, expiry, transit and cost maths must be reproducible and testable.
**Decision.** `server/engine` contains forecasting, FEFO allocation, routing and the safety critic, and imports nothing that does I/O or calls an AI (enforced by an ESLint `no-restricted-imports` rule). The AI only parses free-text notes, explains decisions and answers questions grounded in a snapshot, with deterministic fallbacks when no model is reachable.
**Consequences.** Every recommendation can be unit tested and replayed. The AI cannot change a number.

## ADR 003: Hand-written source files stay at or under 300 lines
**Context.** Large files hide mixed concerns and are slow to review.
**Decision.** `npm run check:limits` fails CI above 300 lines. Exempt: tests, e2e, seed data, shared type declarations, one geographic data table and translation tables.
**Consequences.** Features are split by responsibility (option builders, critic, packet, snapshot, approval; map hooks; inventory panels).

## ADR 004: No user accounts in the demo; per-session in-memory state
**Context.** The demo must work for any reviewer instantly, with no sign-up.
**Decision.** State is isolated by a validated `X-Session-Id`, capped at 200 sessions with least-recently-used eviction. The approver name comes from `APPROVER_NAME`.
**Consequences.** State is lost on restart and not shared across instances, so deploy with `--max-instances=1`. A real deployment would add identity (for example Identity Platform) and a database.

## ADR 005: AI provider chain
**Decision.** Gemini API key if present, else Vertex AI using the Cloud Run service account (no key to manage), else deterministic rules. `GEMINI_BASE_URL` allows a relay. Keys are server side only and never logged.
**Consequences.** The app always answers, and the AI path works on Google Cloud without secrets.

## ADR 006: Accessibility is verified, not asserted
**Decision.** An axe-core scan (WCAG 2.0 A/AA including colour contrast) runs on every workspace in light and dark themes, and again for each language and accessibility mode, inside the Playwright suite that CI runs.

## ADR: shadcn/ui primitives with semantic tokens, light by default

**Decision.** UI primitives (Button, Card, Badge, Tabs) follow shadcn/ui on Radix with CSS-variable tokens (`--background`, `--card`, `--primary`, `--border`, `--muted-foreground`) defined in `src/index.css`. The look is slate neutrals with one teal accent, Inter and JetBrains Mono (self-hosted via Fontsource, no third-party font requests), and light mode is the default. Status colours are always paired with an icon and text.

**Navigation.** Five destinations (Today, Stock, AI Recommendations, Reports, Network): a left sidebar on desktop and a bottom bar on phones, one nav at a time. Sub-views (Inventory/Predictions, Redistribution/Procurement) are a segmented control inside their tab.

**Why.** Thumb-reachable bottom navigation on phones and a persistent sidebar on desktop, and tokens keep light and dark consistent. Custom SVG charts stay, animated with `motion`, rather than adding a chart library.
