# MedSupply: Clinical Supply Chain & Inventory Balancing Intelligence

**MedSupply** is a production ready clinical pharmacy operations and predictive supply chain intelligence platform built for hospital networks in **Hyderabad, Telangana** (`19` hospitals, clinics, and depots across `6` city zones). It detects medicine shortages days before shelves run empty, rescues near expiry inventory through First Expired First Out (FEFO) inter hospital cascade transfers, enforces `5` hard clinical safety guardrails before any dispatch, and generates printable execution manifests backed by live street routing.
<img width="1906" height="935" alt="Screenshot 2026-12-10 033220" src="https://github.com/user-attachments/assets/703413f8-1498-41a4-bf88-57c1f40cc5ef" />


## 1. Challenge Vertical & Problem Statement Alignment

**Vertical:** Healthcare & Clinical Pharmacy Operations

Hospital pharmacy networks routinely suffer from two simultaneous, expensive operational failures:

1. **Preventable acute stockouts:** Essential medicines such as *Paracetamol (Dolo 650)*, *Electral ORS*, *Ceftriaxone*, and *Insulin Glargine* run out during sudden dengue or monsoon admission surges, vendor holidays, or courier delays.
2. **Preventable expiry wastage:** Decentralized hospital silos discard expiring batches in one neighborhood while another hospital a few kilometers away faces a critical shortage of the exact same drug.

MedSupply solves both problems together as a dynamic, context aware clinical operations assistant built for Chief Pharmacists and Hospital Supply Directors, reporting every transfer, substitution, procurement quote, and rescued waste value in Indian Rupees (`₹`).

## 2. Production Grade End to End System Architecture

### Runtime & Request Architecture

```mermaid
flowchart TB
    Browser["Browser Client (React 19, TypeScript, Tailwind CSS v4, Leaflet)"]
    Proxy["Production Edge / TLS Reverse Proxy (Nginx, Caddy, Cloud Run, ALB)"]
    Server["Unified Node 22 Server (server.ts / dist-server/server.mjs)"]
    Security["Security Middleware (server/middleware/security.ts)"]
    Session["Session Store Isolation (server/middleware/sessionStore.ts)"]
    Routes["Modular Express Routers (networkRoutes, inventoryRoutes, proposalRoutes, aiRoutes)"]
    Forecaster["Holt Forecaster & Record Imputation (server/engine/forecaster.ts)"]
    Optimizer["FEFO MinHeap, Dijkstra SupplyGraph & 5 Guardrail Critic (server/engine/optimizer.ts)"]
    AI["Gemini AI Service with Deterministic Fallback (server/ai/geminiService.ts)"]
    Maps["External Map Routing (OSRM Driving API + Google Maps Dispatch Links)"]

    Browser -->|HTTPS / JSON + X-Session-Id| Proxy
    Proxy -->|HTTP Forwarded Headers| Server
    Browser -->|Direct Road Geometry Requests| Maps
    Server --> Security
    Security --> Routes
    Routes --> Session
    Session --> Forecaster
    Forecaster --> Optimizer
    Routes --> AI
    AI -.->|Live Snapshot Grounding| Session
```

### Multi Agent Decision & Execution Pipeline

```mermaid
flowchart LR
    Data["Batch Logs, Usage Series, Active Shocks & Advisories"] --> Sanitize["Sanitizer & Imputation (18d Expiry Floor, Confidence Scoring)"]
    Sanitize --> Holt["Holt Double Exponential Smoothing (alpha 0.42, beta 0.28)"]
    Holt --> Queue["Urgency MinHeap (Stockout <= 9.5d or Near Expiry >= 30u)"]
    Queue --> Opt1["Option 1: FEFO Transfer (MinHeap + 39 Corridor Dijkstra)"]
    Queue --> Opt2["Option 2: Therapeutic Substitution (Local Inpatient Reserve)"]
    Queue --> Opt3["Option 3: Emergency PO (Contract, Expedited, TSMSIDC Depot)"]
    Opt1 --> Critic["5 Constraint Clinical Safety Critic"]
    Opt2 --> Critic
    Opt3 --> Critic
    Critic --> Approve["Pharmacist Approval (Revalidates Live Guards & Deducts Stock)"]
    Approve --> Packet["Printable Execution Packet (Manifest, Substitution, or PO)"]
```

### Production Container Deployment Topology

```mermaid
flowchart LR
    Builder["Stage 1 Builder (node:22-alpine): npm ci, vite build, esbuild server bundle"]
    Runner["Stage 2 Runner (node:22-alpine): npm ci omit dev, USER node, dist & dist-server"]
    Health["Docker HEALTHCHECK: GET /api/health every 30s"]
    Runtime["HTTP Service Port 3000 (NODE_ENV=production)"]

    Builder -->|Copies dist/ and dist-server/| Runner
    Runner --> Runtime
    Health --> Runtime
```

### How a Production Grade Deployment Looks in Practice

1. **Modular Backend & Clean Frontend Separation:** API concerns are cleanly split across middleware (`server/middleware/security.ts`, `server/middleware/sessionStore.ts`) and domain routers (`server/routes/networkRoutes.ts`, `inventoryRoutes.ts`, `proposalRoutes.ts`, `aiRoutes.ts`), while frontend logic separates hooks (`useTheme`, `useNetworkState`, `useLiveDemo`, `useFocusTrap`), map/geo utilities (`src/utils/geo/*`), layout panels (`src/components/layout/*`), and map widgets (`src/components/map/*`).
2. **Stateless Container Build:** The `Dockerfile` uses a two stage `node:22-alpine` build. Stage 1 compiles the React single page application (`vite build` with split vendor and Leaflet chunks) and bundles `server.ts` into a zero transpiler ESM artifact (`dist-server/server.mjs` at roughly `145 KB`). Stage 2 installs only production `dependencies` (`npm ci --omit=dev`), copies only `dist/` and `dist-server/`, drops privileges to `USER node`, and runs an internal HTTP readiness check against `/api/health`.
3. **Environment Controlled Edge Hardening:** Locally over Docker HTTP (`http://localhost:3000`), `TRUST_PROXY=false` blocks `X-Forwarded-For` header spoofing and `FORCE_HTTPS=false` avoids breaking local HTTP assets. Behind TLS termination in production (Nginx, Caddy, Cloudflare, AWS ALB, or Google Cloud Run), setting `TRUST_PROXY=true` and `FORCE_HTTPS=true` enables accurate per client IP rate limiting behind proxies and enforces strict HTTPS asset upgrades.
4. **Production Upgrade Path Beyond the Digital Twin:** To keep submissions reproducible and zero config for reviewers, state currently lives in per session `SupplyStateStore` instances (`MAX_SESSIONS = 200` with LRU eviction) seeded with realistic Hyderabad data. Moving into live hospital ERP production requires only replacing the in memory store with PostgreSQL or Firestore persistence, wiring clinical OIDC/SSO authentication in place of the demo approver identity, and forwarding approved execution packets to hospital warehouse dispatch webhooks.

## 3. Algorithmic & AI Logic (`server/engine` & `server/ai`)

### A. Predictive Demand & Record Imputation Engine (`server/engine/forecaster.ts`)

1. **Holt Double Exponential Smoothing:** Computes level (`alpha = 0.42`) and trend (`beta = 0.28`) across consumption time series, yielding `effectiveDailyDemand`, `trendVelocityPct`, `7` day demand horizon, and `95%` confidence intervals (`RMSE` based margin) rather than lagging flat averages.
2. **Missing Consumption Gap Imputation:** Clinic logs often arrive with null days. Short gaps are filled via nearest neighbor linear interpolation blended with the peer facility median for that SKU, penalizing `historyConfidence` proportionally (`0.55 + 0.45 * completeness`).
3. **Unverified Batch Sanitization (`sanitizeBatch`):** Paper or partial clinic entries are never discarded or given infinite shelf life:
   1. Missing `expiryDate` applies a conservative **18 day expiry floor** (`imputedExpiry = true`, confidence `-0.25`).
   2. Missing `batchNumber` reduces confidence by `-0.15`.
   3. Unverified `coldChainLog` reduces confidence by `-0.10` (confidence floored at `0.25`).
4. **Dynamic Multiplier Stacking:** Active shock scenarios and clinical advisories compound `demandMultiplier` and supplier `leadTimeBufferDays` in real time across matching facilities and therapeutic categories (`critical <= 5.5d` remaining, `warning <= 9.5d` or `>= 25` near expiry units).

### B. Optimization, FEFO Allocation & 5 Guardrail Safety Critic (`server/engine/optimizer.ts` & `dataStructures.ts`)

1. **Urgency & FEFO `MinHeap` Priority Queues:** Facilities at acute risk (`daysUntilStockout <= 9.5`) or holding `>= 30` near expiry units (`1` to `45` days left) enter an urgency heap. Donor batches enter a separate FEFO heap ordered by fewest days to expiry first, verified records ahead of imputed ones, and shortest transit time.
2. **Dijkstra Corridor Pathfinding (`SupplyGraph`):** Models `39` directional logistics corridors across Hyderabad weighted by `transitHours * 2.5 + costPerUnit * 0.4`, blocking non refrigerated edges whenever a medicine requires `2°C` to `8°C` storage or `cold_chain_offline` disables cryo carriers.
3. **Three Ranked Resolution Options per Proposal:**
   1. **Inter Facility FEFO Transfer:** Computes single hop, multi hop, or split donor routes, freight cost (`₹`), transit hours, and downstream expiry waste rescued (`₹`). Partial transfers that fail to satisfy the full `12` day target deficit are marked infeasible so incomplete stopgaps cannot be auto approved.
   2. **Local Therapeutic Substitution:** Evaluates clinically approved equivalents inside the target hospital's inpatient reserve (such as Dolo `650` to Crocin `650`, Augmentin `625` to Amoxicillin `500`, Ceftriaxone `1g` to Amoxicillin `500`, Electral ORS to Normal Saline IV `1L`) at `1h` fulfillment, enforcing conversion ratios and mandatory clinical pharmacist sign off.
   3. **Emergency Multi Vendor Purchase Order:** Generates `3` selectable supplier quotes (`contract`, `expedited` Telangana Rapid Pharma Express, and `public_depot` TSMSIDC Central Buffer Depot) factoring active supply delay and advisory buffers, marking orders infeasible when arrival ETA exceeds remaining coverage days.
4. **Five Clinical Safety Checks (`ConstraintCheck`):**
   1. **COLD_CHAIN_COMPATIBILITY:** Blocks unrefrigerated corridors and facilities lacking cold storage for biologics such as Insulin Glargine.
   2. **DONOR_SAFETY_FLOOR:** Guarantees donor hospitals always retain at least `7` days (`safetyFloorDays`) of local patient supply.
   3. **TRANSIT_SHELF_LIFE:** Verifies remaining batch shelf life minus courier transit time meets `minDispensingWindowDays`.
   4. **FEFO_WASTE_SHIFT_GUARD:** Restricts near expiry batch transfers strictly to receiver dispense velocity capacity so expiry risk is never shifted onto another shelf.
   5. **DATA_CONFIDENCE_GUARD:** Blocks approval when `confidenceScore < 0.65` until a pharmacist verifies missing batch records in the ledger.
5. **Atomic Server Side Reconciliation (`stateStore.ts`):** Approving any proposal re checks hard guardrails against current batch quantities, rejects depleted or quarantined batches, moves physical units across donor and target batch ledgers, logs an immutable server side audit event, updates KPIs, and emits a printable `ExecutionPacket`.

### C. Grounded AI Intelligence with Zero Fail Fallback (`server/ai/geminiService.ts`)

1. **Three Integrated AI Capabilities:** Unstructured clinical signal parsing (`parseClinicalContextSignal` returning schema constrained JSON), proposal executive explanation (`explainProposalWithAI`), and operational Q&A (`askSupplyCopilot`).
2. **Operational Guardrails:** Concurrent external calls are capped (`12` max in flight), HTTP timeouts enforce a `15s` ceiling, untrusted user text and snapshot fields are isolated inside `<clinical_note>` and `<network_snapshot_json>` delimiters, chat history rejects non `user` roles, and output strings are sanitized and length bounded.
3. **Deterministic Zero Fail Fallback:** When `GEMINI_API_KEY` is omitted or an upstream API call fails, deterministic regex, domain rule, and live snapshot aggregators handle signal extraction, cost/constraint explanations, and INR grounded copilot answers instantaneously.

## 4. Complete Application Features & User Walkthrough

1. **Six Focused Workspaces:** Switch seamlessly between `Dashboard`, `Inventory`, `Predictions`, `Redistribution`, `Procurement`, and `Reports`.
2. **Hyderabad Zone & Locality Scope:** Pick from `10` Hyderabad areas (`Charminar`, `Jubilee Hills`, `Banjara Hills`, `Secunderabad`, `Somajiguda`, `Ameerpet`, `Gachibowli`, `Madhapur / HITEC City`, `Balanagar`, `Kukatpally`) via `My Area` or select any hospital directly in `AppSidebar` sorted by live road distance and drive minutes.
3. **Search Across Entities & SKUs:** Filter sidebar facilities instantly by hospital name, neighborhood, facility code, street address, or stocked medicine SKU (for example `Dolo 650`), displaying current unit counts inline.
4. **Interactive Street Map & Turn by Turn Routing (`FacilityOverviewCard.tsx`, `src/components/map/*`, `src/utils/geo/*`):** Color coded Leaflet markers indicate `Healthy Surplus`, `Watch`, or `Stockout Risk`. Selecting directions or a transfer fetches live OSRM road geometry with a `1.35x` Hyderabad traffic multiplier, falls back seamlessly to `15` pre calibrated inter zone and `6` intra zone Hyderabad arterial corridors (`1.28x` road factor, `24 km/h`), and launches verified Google Maps driving directions.
5. **14 Day Demand Runoff Chart (`ForecastChartCard.tsx`):** Interactive SVG timeline comparing baseline consumption against trend and advisory adjusted `14` day runoff (`7` day Holt horizon extended linearly), displaying confidence bounds and projected stockout day.
6. **Live Chaos & Clock Controls (`CrisisSimulatorBar.tsx`, `InventoryLedger.tsx`):**
   1. Toggle `4` network shocks (`Dengue / Viral Fever Surge`, `Supplier Truck Delay`, `Cold-Chain Hub Offline`, `Public Holiday Courier Closure`).
   2. Advance the simulation clock (`+1 Day` to `+7 Days`) to dispense daily FEFO consumption and decay imputed expiry windows.
   3. Adjust SKU counts (`-25u` / `+50u`), verify unverified clinic batch records with real calendar validation, or quarantine near expiry batches to recover `60%` vendor credit.
   4. Inject free text clinical notes directly into the forecaster.
7. **Decision Queue, Inspection Modal & Audit Reports (`AgentDecisionQueue.tsx`, `ActionDetailModal.tsx`, `ExecutionPacketModal.tsx`, `ExecutionPacketsView.tsx`):** Inspect full `3` agent trace steps (`Forecaster Agent`, `Optimizer Agent`, `Compliance & Safety Critic`), compare all `3` options side by side, choose among `3` procurement vendor quotes, request an AI executive rationale, approve dispatch, inspect or print formatted PDF manifests, and export manifests or audit activity logs to CSV under **Reports**.
8. **Clinic CSV Import & Formula Safe CSV Export (`InventoryLedger.tsx`, `server/engine/csv.ts`, `src/utils/csv.ts`):** Download a preformatted `Sample CSV`, upload clinic stock sheets (`HYD-D`, `HYD-F`, SKUs, optional `batchNumber`, `expiryDate`, and `coldChainVerified`) directly inside **Inventory** where missing fields automatically trigger the `18` day conservative expiry floor, and export filtered inventory/prediction tables as formula safe CSV files.
9. **Supply Assistant, Guided Tour & 1 Click Live Demo (`SupplyCopilotDrawer.tsx`, `GuidedTourModal.tsx`, `DemoDock.tsx`, `useLiveDemo.ts`):** Includes a slide over operational chat drawer, a `6` step spotlight onboarding tour (`Guide`), a persisted OS synced light/dark theme toggle (`useTheme.ts`), and a `6` step automated **Live Demo** dock alongside **Reset**.

## 5. Seeded Hyderabad Network Coverage

1. **Facilities (`19` total across `6` zones):** `4` in *Charminar & Old City* (including rural PHC clinic and tertiary hospitals), `4` in *Jubilee & Banjara Hills*, `3` in *Secunderabad & Begumpet*, `3` in *Somajiguda & Ameerpet*, `3` in *Gachibowli & HITEC City*, and `2` in *Balanagar & Kukatpally*.
2. **Medicine Catalog (`17` SKUs across `9` clinical categories):** Covers `8` primary high visibility SKUs (`MED-DOLO650`, `MED-ASPIRIN`, `MED-PAND`, `MED-ORS`, `MED-VITA`, `MED-VITB`, `MED-VITD`, `MED-CETZ`) plus `9` acute care and therapeutic equivalent SKUs (`MED-CROCIN650`, `MED-AUG625`, `MED-AZI500`, `MED-INS`, `MED-NS1`, `MED-AMX500`, `MED-AMX250`, `MED-CEF1G`, `MED-NOR4`).
3. **Logistics & Telemetry Baseline:** `39` directional transfer corridors, `73` initial inventory batches (including deliberately incomplete records to exercise verification guardrails), `72` daily consumption series, and simulation anchor date `2026-12-07`.

## 6. Tech Stack & Repository Structure

1. **Frontend:** React 19, TypeScript (strict mode), Vite 8, Tailwind CSS v4, Leaflet, Lucide Icons, Motion
2. **Backend:** Express 4, Helmet 9, TypeScript (`tsx` in development, `esbuild` ESM bundle in production containers), `@google/genai`
3. **Quality, Testing & CI:** TypeScript `6.0` (`tsc --noEmit`), ESLint 10 (`eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `typescript-eslint`), Vitest 5 (`node` + `jsdom` + `@testing-library/react`), Playwright + `@axe-core/playwright`, GitHub Actions CI

```text
.
├── .dockerignore                    Excludes build output, git, tests, and env files from image context
├── .env.example                     Tracked environment template with safe defaults
├── .github/workflows/ci.yml         Automated typecheck, ESLint, Vitest, and production build workflow
├── .gitignore                       Ignores dependencies and build artifacts while keeping .env.example
├── Dockerfile                       Multi stage Node 22 Alpine container with healthcheck
├── LICENSE                          MIT License
├── README.md                        Complete architecture, features, deployment, and contributing guide
├── docker-compose.yml               One command local Docker deployment configuration
├── eslint.config.mjs                Flat ESLint config enforcing TypeScript, hooks, and JSX a11y rules
├── index.html                       Entry HTML with favicon links and theme metadata
├── metadata.json                    Application metadata manifest
├── package.json                     Scripts for dev, production bundling, typecheck, lint, test, and e2e
├── playwright.config.ts             Chromium headless E2E & webServer configuration
├── vitest.config.ts                 Dual workspace Vitest runner (client jsdom + server node)
├── tsconfig.json                    Strict TypeScript compiler configuration
├── public/favicon.ico               Multi resolution brand icon (16px, 32px, 48px)
├── server.ts                        Unified HTTP entrypoint (Vite middleware dev, static dist prod)
├── shared/
│   └── types.ts                     Shared contracts across backend, AI service, engine, and React UI
├── e2e/
│   └── medsupply.spec.ts            Full browser workflow & WCAG axe-core accessibility spec
├── server/
│   ├── app.ts                       Composes Express app, security middleware, and API routers
│   ├── middleware/
│   │   ├── security.ts              Helmet CSP, Permissions Policy, bounded rate limiters & error handler
│   │   └── sessionStore.ts          X-Session-Id validation and LRU isolated SupplyStateStore registry
│   ├── routes/
│   │   ├── networkRoutes.ts         Health, snapshot, reset, and simulation clock endpoints
│   │   ├── inventoryRoutes.ts       Stock adjustments, batch verify, and batch quarantine endpoints
│   │   ├── proposalRoutes.ts        Proposal approval, deferral, and scenario toggles
│   │   └── aiRoutes.ts              Rate limited clinical advisory parse, rationale explain & copilot chat
│   ├── ai/
│   │   └── geminiService.ts         Structured Gemini prompts with timeout, concurrency & rule fallbacks
│   ├── engine/
│   │   ├── csv.ts                   Bounded clinic batch CSV parser & record safety validator
│   │   ├── dataStructures.ts        FEFO MinHeap & SupplyGraph Dijkstra router
│   │   ├── forecaster.ts            Holt linear trend model, gap imputation & batch sanitizer
│   │   ├── optimizer.ts             Multi option optimizer, 5 constraint critic & packet builder
│   │   ├── seedData.ts              19 Hyderabad facilities, 39 corridors, 17 SKUs, 73 batches
│   │   └── stateStore.ts            Cached digital twin state, stock mutations & audit trail
│   └── tests/
│       ├── api.test.ts              End to end API workflow, CSV upload, headers & session tests
│       ├── engine.test.ts           Data structure, forecasting, CSV import, optimization & guard tests
│       ├── gemini.test.ts           Environment model resolution tests
│       └── geo.test.ts              Hyderabad coordinates, corridor math & Google Maps URL tests
└── src/
    ├── App.tsx                      Shell layout, view routing, modal coordination & scope management
    ├── main.tsx                     React root wrapped in ErrorBoundary
    ├── index.css                    Tailwind v4 theme variables & accessible motion preferences
    ├── hooks/
    │   ├── useFocusTrap.ts          Modal focus trapping, Escape handling & focus restore
    │   ├── useLiveDemo.ts           6 step automated Live Demo state machine
    │   ├── useNetworkState.ts       Snapshot state and typed API action handlers
    │   └── useTheme.ts              Persisted and OS synced light/dark theme hook
    ├── utils/
    │   ├── api.ts                   Session scoped fetch client (X-Session-Id) & typed error parsing
    │   ├── csv.ts                   Formula safe CSV serializers for inventory, manifests & logs
    │   ├── geo.ts                   Facade re exporting modular Hyderabad geo helpers
    │   └── geo/
    │       ├── distance.ts          Haversine road scaling, search matching & Google Maps URLs
    │       ├── hyderabadData.ts     Verified zones, simulated areas & hospital search queries
    │       └── routing.ts           Multi stop Hyderabad corridor & live OSRM road route builder
    ├── tests/
    │   ├── setup.ts                 Vitest jsdom & Testing Library setup (matchMedia, ResizeObserver)
    │   ├── ActionDetailModal.test.tsx    Modal dialog, Escape closing, AI rationale & approve tests
    │   ├── CrisisSimulatorBar.test.tsx   Scenario toggles, clock advance & note validation tests
    │   ├── InventoryLedger.test.tsx      Stock adjustment, CSV upload & batch verification UI tests
    │   ├── KpiAndHeader.test.tsx         Header actions & KPI workspace navigation tests
    │   └── csv.test.tsx                  Formula injection escaping & Reports CSV export tests
    └── components/
        ├── ActionDetailModal.tsx    Option trade off comparison, vendor quotes & AI rationale dialog
        ├── AgentDecisionQueue.tsx   Pending and resolved proposals grid
        ├── CrisisSimulatorBar.tsx   Shock toggles, advisory input & simulation clock bar
        ├── ErrorBoundary.tsx        Graceful top level React recovery fallback
        ├── ExecutionPacketModal.tsx Printable transfer manifest, substitution order & PO viewer
        ├── ExecutionPacketsView.tsx Reports & audit log tab with packet export
        ├── FacilityOverviewCard.tsx Interactive Leaflet street map composition card
        ├── ForecastChartCard.tsx    14 day interactive SVG demand runoff chart
        ├── GlassSelect.tsx          Accessible custom dropdown selector
        ├── GuidedTourModal.tsx      6 step spotlight onboarding walkthrough
        ├── InventoryLedger.tsx      Batch table with stock adjustment, quarantine & batch verification
        ├── RecommendationsCard.tsx  Dashboard top action summary cards
        ├── SupplyCopilotDrawer.tsx  Slide over grounded clinical assistant drawer
        ├── layout/
        │   ├── AppHeader.tsx        Zone badge, Guide trigger, theme switcher & Assistant toggle
        │   ├── AppSidebar.tsx       Navigation links, My Area switcher & searchable facility list
        │   ├── DemoDock.tsx         Floating Reset and Live Demo control bar
        │   └── KpiStrip.tsx         Interactive scoped KPI summary cards
        └── map/
            ├── FacilityDirectoryList.tsx Facility cards inside Overview directory panel
            ├── RouteDirectionsPanel.tsx  Step by step road route viewer & Google Maps launch bar
            └── mapConfig.ts         Carto tile themes and DOM safe marker popup builders
```

## 7. Running & Deploying Locally

### Option A: Docker Compose (Recommended for Production Parity)

```bash
# 1. Optional: copy environment template and add GEMINI_API_KEY if desired
cp .env.example .env

# 2. Build the production image and start the container on http://localhost:3000
docker compose up --build
```

Works cleanly out of the box even without copying `.env` or supplying `GEMINI_API_KEY`, using deterministic clinical rules automatically when unkeyed.

### Option B: Plain Docker Build & Run

```bash
docker build -t medsupply .
docker run --rm -p 3000:3000 --env-file .env medsupply
```

### Option C: Local Node.js Development, Production Bundle & Quality Checks

```bash
# 1. Install dependencies
npm install

# 2. Optional: create .env from template
cp .env.example .env

# 3. Start unified Express + Vite dev server (http://localhost:3000)
npm run dev

# 4. Run full static checks and automated unit/API/component tests
npm run typecheck
npm run lint
npm test

# 5. Run Chromium browser E2E + axe-core WCAG audit (first run installs Chromium)
npx playwright install chromium
npm run test:e2e

# 6. Build and test the exact production server bundle without Docker
npm run build && npm run build:server
NODE_ENV=production npm run start:prod
```

## 8. Environment Configuration (`.env.example`)

`.env.example` is explicitly tracked in `.gitignore` (`!.env.example`) so contributors can commit and share the configuration template while `.env` files with credentials remain ignored.

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP port bound on `0.0.0.0` by Express |
| `NODE_ENV` | No | `production` in Docker | Serves `dist/` with strict production `scriptSrc` when `production`; leave unset for `npm run dev` |
| `GEMINI_API_KEY` | No | Empty | Enables live Gemini parsing, explanations, and copilot Q&A when present |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Target Gemini model ID; override for any model supported by your key (such as `gemini-2.5-flash`) |
| `TRUST_PROXY` | No | `false` | Set `true` behind reverse proxies (Nginx, Caddy, Cloud Run) so rate limiting reads `X-Forwarded-For` |
| `FORCE_HTTPS` | No | `false` | Set `true` only behind HTTPS/TLS termination so CSP emits `upgrade-insecure-requests` |

## 9. API Endpoint Reference (`15` Endpoints)

All mutating endpoints strictly validate inputs, bound string and integer ranges, and assign approver identity server side (`Dr. Elena Vance, PharmD`) so audit trails cannot be forged by clients.

| Method | Endpoint | Rate Tier | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Standard | Container & liveness health probe (`status: ok`) |
| `GET` | `/api/network/snapshot` | Standard | Full cached session snapshot (facilities, forecasts, proposals, KPIs) |
| `POST` | `/api/network/reset` | Standard | Restore baseline Hyderabad simulation state |
| `POST` | `/api/network/advance-day` | Standard | Advance simulation clock (`days` integer `1` to `7`) and deduct FEFO consumption |
| `POST` | `/api/inventory/adjust` | Standard | Adjust facility SKU stock (`-5000` to `5000` non zero integer) |
| `POST` | `/api/inventory/import-csv` | Standard | Validate and import clinic CSV batch logs with `18` day fallback expiry guard |
| `POST` | `/api/scenarios/:id/toggle` | Standard | Toggle crisis shock scenario and cryo corridor states |
| `POST` | `/api/signals/parse` | AI (`30/min`) | Parse free text advisory into multiplier and lead time buffer signal |
| `POST` | `/api/signals/toggle/:id` | Standard | Enable or mute an active clinical signal |
| `POST` | `/api/proposals/:id/approve` | Standard | Revalidate safety guards, update stock batches, and issue `ExecutionPacket` |
| `POST` | `/api/proposals/:id/reject` | Standard | Defer proposal and record reason in audit log |
| `POST` | `/api/proposals/:id/explain` | AI (`30/min`) | Generate grounded 3 sentence clinical logistics rationale |
| `POST` | `/api/batches/:id/verify` | Standard | Verify missing `batchNumber` and real ISO `expiryDate` (`YYYY-MM-DD`) |
| `POST` | `/api/batches/:id/quarantine` | Standard | Quarantine batch and recover `60%` vendor return credit |
| `POST` | `/api/copilot` | AI (`30/min`) | Answer operational pharmacy question grounded in live session JSON |

## 10. Security, Efficiency & Accessibility Implementation

### Security Controls (`server/middleware/security.ts` & `sessionStore.ts`)

1. **Server Held Secrets:** `GEMINI_API_KEY` stays strictly in Node server memory and never ships in client bundles.
2. **HTTP Security Headers:** Helmet disables `X-Powered-By`, enforces `X-Content-Type-Options: nosniff`, sets `strict-origin-when-cross-origin` referrer policy, sets `Permissions-Policy: camera=(), microphone=(), geolocation=()`, restricts `objectSrc` to `'none'`, and scopes `frameAncestors` cleanly.
3. **Bounded Per IP Rate Limiting:** Standard API limit `300` requests/min and AI endpoint limit `30` requests/min returning `429` with `Retry-After` and automatic map pruning (`2000` to `5000` entry caps) to prevent memory exhaustion.
4. **Session Isolation:** Clients pass an alphanumeric `X-Session-Id` (`6` to `64` chars); malformed IDs return `400`, and up to `200` concurrent `SupplyStateStore` sessions run in LRU isolation.
5. **XSS & JSON Hardening:** React escapes all UI output, Leaflet markers and tooltips populate DOM `textContent` directly without `dangerouslySetInnerHTML`, JSON payloads cap at `1mb`, and malformed JSON returns a clean `400`.
6. **CSV Upload Bounds & Formula Escaping:** `POST /api/inventory/import-csv` enforces `64 KB` payload limits, `200` batch rows max, `1` to `10,000` quantity bounds, real calendar ISO date verification, and strict facility/SKU allowlists, while client CSV exports prefix leading `=`, `+`, `-`, `@`, tab, or carriage return cells against spreadsheet formula injection.

### Efficiency & Performance

1. **Snapshot Memoization:** `SupplyStateStore` caches `getSnapshot()` across repeated reads and invalidates only upon state mutations.
2. **Code Splitting:** Heavy modals, drawers, reports, and the Leaflet mapping chunk load lazily via `React.lazy` plus manual Vite chunks (`react-vendor`, `motion-vendor`, `icons-vendor`, `FacilityOverviewCard`).
3. **Asymptotic Engine Bounds:** Heap priority extraction and bounded adjacency graph pathfinding keep snapshot recalculation sub `15ms`.

### Inclusive & Accessible Design

1. **Keyboard & Focus Management:** Skip link (`Skip to main content`), focus trapped modals with `Escape` closing and focus restoration (`useFocusTrap`), backdrop dismiss buttons outside static dialog containers, keyboard operable map markers (`Enter`/`Space`), and visible focus indicators.
2. **Assistive Visualization Labels:** Every forecast chart data point is focusable with individual `aria-label` values alongside SVG `<title>` and `<desc>` summaries; table headers use `scope="col"`; error banners and assistant updates use ARIA live regions.
3. **Theme & Motion Preferences:** Respects `prefers-reduced-motion` and tracks OS `prefers-color-scheme` changes automatically until a user explicitly saves a light/dark override.

## 11. Automated Testing (`30` Unit, API & UI Tests + Playwright E2E)

1. **`npm test` (Vitest dual project workspace, `9` files / `30` passing checks):**
   1. `server/tests/api.test.ts` (`5` tests): API integration flows, clinic CSV upload, CSP/security headers, input bounds, and session isolation.
   2. `server/tests/engine.test.ts` (`12` tests): `MinHeap`, Dijkstra routing, Holt trend acceleration, record imputation, `7` day donor safety floor, CSV schema validation, partial/late rejection, confidence guard, snapshot caching, and substitution sign off.
   3. `server/tests/gemini.test.ts` (`1` test): `GEMINI_MODEL` resolution and fallback behavior.
   4. `server/tests/geo.test.ts` (`4` tests): Hyderabad verified coordinates, road scaling math, Google Maps URL generation, and facility/SKU search.
   5. `src/tests/ActionDetailModal.test.tsx`, `CrisisSimulatorBar.test.tsx`, `InventoryLedger.test.tsx`, `KpiAndHeader.test.tsx`, `csv.test.tsx` (`8` tests across `5` files): React Testing Library + JSDOM UI rendering, modal Escape handling, advisory validation, stock adjustments, CSV upload & formula escaping, Reports exports, batch verification, and navigation state updates.
2. **`npm run test:e2e` (`e2e/medsupply.spec.ts`):** Launches the full Vite/Express server against Chromium, exercises zone/advisory injection, redistribution inspection, proposal approval, and reports, and verifies zero critical or serious `@axe-core/playwright` WCAG 2.0 A/AA violations.

## 12. Contributing Guide

Contributions that strengthen clinical safety, predictive accuracy, accessibility, or test coverage are welcome. Follow these workflow rules to keep the repository clean and CI green:

### Local Setup & Branch Rules

1. Fork or clone the repository and work inside a single active branch (`main`) if submitting for challenge rules.
2. Keep repository size strictly below `10 MB` (never commit `node_modules/`, `dist/`, `dist-server/`, `playwright-report/`, `test-results/`, `.env`, or large binary assets).
3. Install dependencies with `npm ci` (using Node `22+`).
4. Copy `.env.example` to `.env` only locally when testing with a personal `GEMINI_API_KEY`; never commit `.env` or hardcode secrets anywhere in code.

### Coding Standards

1. **Strict TypeScript:** Write strongly typed modules using shared interfaces from `shared/types.ts`. No `any` bypasses or unused variables.
2. **Modular Boundaries:** Place pure domain math in `server/engine/`, API handlers in `server/routes/`, security/session helpers in `server/middleware/`, reusable state logic in `src/hooks/`, and focused components in `src/components/`.
3. **Accessibility First:** Interactive modals must wire `useFocusTrap`, never attach click handlers to non interactive elements (`jsx-a11y`), and provide explicit accessible names (`aria-label` or `<label>`) on controls and charts.
4. **Security Hygiene:** Never inject raw HTML (`dangerouslySetInnerHTML`, string HTML templates in Leaflet popups) and always bound user input length/range server side.
5. **Test Coverage:** Any new engine rule requires a test under `server/tests/`, any new interactive component requires a Vitest UI test under `src/tests/`, and major user journeys belong in `e2e/medsupply.spec.ts`.

### Pre Commit & Push Verification Commands

Run the full verification pipeline locally before committing (`.github/workflows/ci.yml` enforces the exact same checks automatically on every push):

```bash
# 1. Clean any prior build or test output
npm run clean

# 2. Run strict TypeScript check and ESLint (hooks, TS, and JSX accessibility rules)
npm run typecheck
npm run lint

# 3. Run all 30 unit, API, engine, security, geo, and React component tests
npm test

# 4. Verify production client and server bundles
npm run build && npm run build:server

# 5. Optional: run headless Chromium E2E and axe-core accessibility audit
npx playwright install chromium
npm run test:e2e

# 6. Optional: verify the full Docker production container locally
docker compose up --build

# 7. Clean generated artifacts and confirm repository stays clean and under 10 MB
npm run clean
git status

# 8. Stage, commit, and push to your single active branch (main)
git add .
git commit -m "Complete modularization, testing, Docker setup, and documentation"
git push origin main
```

Verify `.env` is ignored (`git status` must show `.env.example` tracked and never `.env`).

## 13. Assumptions Made & Production Limitations

1. **Synthetic Baseline Dataset:** Hospital details, GPS coordinates, batch stocks, historical usage rates, vendor quotes, and logistics edges are realistic synthetic seed records modeled on Hyderabad healthcare logistics for safe demonstration and testing.
2. **Urban Traffic Calibration:** Live OSRM road polylines scale duration by `1.35x` for Hyderabad urban congestion; offline or rate limited fallback routes apply a calibrated `1.28x` road winding factor at `24 km/h`.
3. **Clinical Pharmacy Defaults:** Baseline policy rules enforce a `7` day donor safety floor (`safetyFloorDays`), an `18` day conservative shelf life cap on unverified batches, and `60%` vendor credit recovery on quarantined stock.
4. **In Memory State Scope:** Session state intentionally resets across container restarts; connecting a durable database and enterprise hospital SSO is the direct next step for multi facility production deployment.

## License

Released under the [MIT License](./LICENSE).
