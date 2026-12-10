# MedSupply: Clinical Supply Chain & Inventory Balancing Intelligence

**MedSupply** is a clinical pharmacy operations and predictive supply chain intelligence platform built for hospital networks in four Indian metros: **Hyderabad** (default), **Delhi**, **Mumbai** and **Bengaluru**. Pick a city, then an area, and every map, zone, forecast, recommendation and AI answer re-scopes to that network. It detects medicine shortages days before shelves run empty, rescues near expiry inventory through First Expired First Out (FEFO) inter hospital cascade transfers, enforces `5` hard clinical safety guardrails before any dispatch, and generates printable execution manifests backed by live street routing.

## Screenshots

### Web

![Today: KPIs, 14-day stockout forecast, AI recommendations and the city network map](docs/screenshots/web-today.png)

### Multiple cities and search

| City switcher (Mumbai) | Sidebar medicine and hospital search |
| --- | --- |
| <img src="docs/screenshots/web-city-mumbai.png" alt="Mumbai network selected via the city and area dropdowns" width="400"> | <img src="docs/screenshots/web-search.png" alt="Sidebar search listing hospitals that stock Dolo 650 with distance and drive time" width="400"> |

| Stock | AI Recommendations | Reports | Network |
| --- | --- | --- | --- |
| <img src="docs/screenshots/web-stock.png" alt="Stock tab: inventory table" width="240"> | <img src="docs/screenshots/web-ai.png" alt="AI Recommendations tab: action queue, compared options and safety checks" width="240"> | <img src="docs/screenshots/web-reports.png" alt="Reports tab: manifests and activity log" width="240"> | <img src="docs/screenshots/web-network.png" alt="Network tab: area filter, hospitals and disruption simulator" width="240"> |

### Mobile

City and area dropdowns sit under the logo on phones: <img src="docs/screenshots/mobile-city-bengaluru.png" alt="Mobile header with city and area dropdowns (Bengaluru)" width="170">

| Today | Stock | AI Recommendations | Reports | Network |
| --- | --- | --- | --- | --- |
| <img src="docs/screenshots/mobile-today.png" alt="Mobile Today tab" width="170"> | <img src="docs/screenshots/mobile-stock.png" alt="Mobile Stock tab with medicine cards" width="170"> | <img src="docs/screenshots/mobile-ai.png" alt="Mobile AI Recommendations tab" width="170"> | <img src="docs/screenshots/mobile-reports.png" alt="Mobile Reports tab" width="170"> | <img src="docs/screenshots/mobile-network.png" alt="Mobile Network tab" width="170"> |

## 1. Challenge Vertical & Problem Statement Alignment

**Vertical:** Healthcare & Clinical Pharmacy Operations

Hospital pharmacy networks routinely suffer from two simultaneous, expensive operational failures:

1. **Preventable acute stockouts:** Essential medicines such as *Paracetamol (Dolo 650)*, *Electral ORS*, *Ceftriaxone*, and *Insulin Glargine* run out during sudden dengue or monsoon admission surges, vendor holidays, or courier delays.
2. **Preventable expiry wastage:** Decentralized hospital silos discard expiring batches in one neighborhood while another hospital a few kilometers away faces a critical shortage of the exact same drug.

MedSupply solves both problems together as a dynamic, context aware clinical operations assistant built for Chief Pharmacists and Hospital Supply Directors, reporting every transfer, substitution, procurement quote, and rescued waste value in Indian Rupees (`₹`).

### Assumptions & Limitations

- **Simulated data.** All facilities, stock, batches and consumption history are seeded demo data for four city networks (Hyderabad, Delhi, Mumbai, Bengaluru), anchored to `2026-12-07`. Nothing connects to a real pharmacy or ERP system.
- **Recommendations, not clinical decisions.** Forecasts use fixed-parameter Holt smoothing and the thresholds in `server/engine/constants.ts` are operational assumptions, not clinically validated. A pharmacist must approve every action.
- **Demo-grade identity.** There are no user accounts. Sessions are isolated by a client-supplied `X-Session-Id`, held in memory and lost on restart. The approver name is a fixed demo value.
- **Optional AI.** Without `GEMINI_API_KEY`, the deterministic fallback answers all assistant requests.
- **External routing.** Road geometry comes from the public OSRM service; if it is unreachable, the app uses pre-calibrated corridor estimates.

### Evidence by criterion

| Criterion | Evidence | Verify |
|---|---|---|
| Code quality | [`docs/CODE_QUALITY.md`](docs/CODE_QUALITY.md), [`docs/DECISIONS.md`](docs/DECISIONS.md) | `npm run typecheck && npm run lint && npm run check:limits` |
| Security | [`docs/SECURITY.md`](docs/SECURITY.md) | `npm test` |
| Efficiency | [`docs/EFFICIENCY.md`](docs/EFFICIENCY.md) | `npm run build` |
| Testing | [`docs/TESTING.md`](docs/TESTING.md) | `npm run test:coverage && npm run test:e2e` |
| Accessibility | [`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md) | `npm run test:e2e` |
| Problem alignment | [`docs/PROBLEM_ALIGNMENT.md`](docs/PROBLEM_ALIGNMENT.md), [`docs/TRACEABILITY.md`](docs/TRACEABILITY.md) | `npm run check:trace` |

## 2. End to End System Architecture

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

### Multi-Stage Decision & Execution Pipeline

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
2. **Dijkstra Corridor Pathfinding (`SupplyGraph`):** Models `39` directional logistics corridors across the selected city weighted by `transitHours * 2.5 + costPerUnit * 0.4`, blocking non refrigerated edges whenever a medicine requires `2°C` to `8°C` storage or `cold_chain_offline` disables cryo carriers.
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
3. **Google provider chain and cache:** Gemini API key, else Vertex AI via the Cloud Run service account, else deterministic rules. Explanation and assistant answers are cached (SHA-256 key, LRU `200` entries, `5` min TTL); fallbacks and errors are never cached.
4. **Deterministic Zero Fail Fallback:** When `GEMINI_API_KEY` is omitted or an upstream API call fails, deterministic regex, domain rule, and live snapshot aggregators handle signal extraction, cost/constraint explanations, and INR grounded copilot answers instantaneously.

## 4. Complete Application Features & User Walkthrough

1. **Five Focused Tabs:** `Today` (KPIs, forecast, map), `Stock` (Inventory / Predictions), `AI Recommendations` (Redistribution / Procurement action queue), `Reports`, and `Network` (area, hospital filter and the disruption simulator). Sidebar on desktop, bottom bar on phones.
2. **City, Zone & Locality Scope:** Choose a city (`Hyderabad`, `Delhi`, `Mumbai`, `Bengaluru`), then one of its areas via `My Area` (Hyderabad has `10`: `Charminar`, `Jubilee Hills`, `Banjara Hills`, `Secunderabad`, `Somajiguda`, `Ameerpet`, `Gachibowli`, `Madhapur / HITEC City`, `Balanagar`, `Kukatpally`), or search and select any hospital directly in `AppSidebar` by hospital, area or medicine, sorted by live road distance and drive minutes or select any hospital directly in `AppSidebar` sorted by live road distance and drive minutes.
3. **Search Across Entities & SKUs:** Filter facilities instantly by hospital name, neighborhood, facility code, street address, or stocked medicine SKU (for example `Dolo 650`), displaying current unit counts inline.
4. **Interactive Street Map & Turn by Turn Routing (`FacilityOverviewCard.tsx`, `src/components/map/*`, `src/utils/geo/*`):** Color coded Leaflet markers indicate `Healthy Surplus`, `Watch`, or `Stockout Risk`. Selecting directions or a transfer fetches live OSRM road geometry with a `1.35x` urban traffic multiplier, falls back seamlessly to pre calibrated inter zone and intra zone arterial corridors (`1.28x` road factor, `24 km/h`; `15` inter zone and `6` intra zone for Hyderabad, generated corridors for other cities), and launches verified Google Maps driving directions.
5. **14 Day Demand Runoff Chart (`ForecastChartCard.tsx`):** Interactive SVG timeline comparing baseline consumption against trend and advisory adjusted `14` day runoff (`7` day Holt horizon extended linearly), displaying confidence bounds and projected stockout day.
6. **Live Chaos & Clock Controls (`CrisisSimulatorBar.tsx`, `InventoryLedger.tsx`):**
   1. Toggle `4` network shocks (`Dengue / Viral Fever Surge`, `Supplier Truck Delay`, `Cold-Chain Hub Offline`, `Public Holiday Courier Closure`).
   2. Advance the simulation clock (`+1 Day` to `+7 Days`) to dispense daily FEFO consumption and decay imputed expiry windows.
   3. Adjust SKU counts (`-25u` / `+50u`), verify unverified clinic batch records with real calendar validation, or quarantine near expiry batches to recover `60%` vendor credit.
   4. Inject free text clinical notes directly into the forecaster.
7. **Decision Queue, Inspection Modal & Audit Reports (`AgentDecisionQueue.tsx`, `ActionDetailModal.tsx`, `ExecutionPacketModal.tsx`, `ExecutionPacketsView.tsx`):** Inspect full `3` agent trace steps (`Forecaster Agent`, `Optimizer Agent`, `Compliance & Safety Critic`), compare all `3` options side by side, choose among `3` procurement vendor quotes, request an AI executive rationale, approve dispatch, inspect or print formatted PDF manifests, and export manifests or audit activity logs to CSV under **Reports**.
8. **Clinic CSV Import & Formula Safe CSV Export (`InventoryLedger.tsx`, `server/engine/csv.ts`, `src/utils/csv.ts`):** Download a preformatted `Sample CSV`, upload clinic stock sheets (`HYD-D`, `HYD-F`, SKUs, optional `batchNumber`, `expiryDate`, and `coldChainVerified`) directly inside **Inventory** where missing fields automatically trigger the `18` day conservative expiry floor, and export filtered inventory/prediction tables as formula safe CSV files.
9. **Supply Assistant, Guided Tour & 1 Click Live Demo (`SupplyCopilotDrawer.tsx`, `GuidedTourModal.tsx`, `DemoDock.tsx`, `useLiveDemo.ts`):** Includes a slide over operational chat drawer, a `6` step spotlight onboarding tour (`Guide`), a persisted OS synced light/dark theme toggle (`useTheme.ts`), and a `6` step automated **Live Demo** dock alongside **Reset**.

## 5. Seeded Network Coverage

Hyderabad is the default city. Delhi, Mumbai and Bengaluru use the same engine with their own deterministic seeded facilities, zones, routes, batches, consumption and clinical scenarios. Switching city resets that session to the city's baseline; `POST /api/network/reset` keeps the chosen city.

| City | Facilities | Zones | Routes | Seeded proposals |
| :--- | :--- | :--- | :--- | :--- |
| Hyderabad (default) | `19` | `6` | `39` | `16` |
| Delhi | `19` | `5` | `84` | `28` |
| Mumbai | `19` | `5` | `78` | `26` |
| Bengaluru | `19` | `5` | `92` | `25` |

### Supported cities and areas

- **Hyderabad, Telangana** (default): Jubilee Hills, Charminar, Banjara Hills, Secunderabad, Somajiguda, Ameerpet, Gachibowli, Madhapur / HITEC City, Balanagar, Kukatpally
- **Delhi, Delhi NCT:** Connaught Place, AIIMS / Ansari Nagar, Civil Lines, Dilshad Garden, Dwarka
- **Mumbai, Maharashtra:** Fort / CST, Parel, Bandra, Ghatkopar, Vashi
- **Bengaluru, Karnataka:** Shivajinagar, Jayanagar, Hebbal, Indiranagar, Rajajinagar

### Hyderabad baseline

1. **Facilities (`19` total across `6` zones):** `4` in *Charminar & Old City* (including rural PHC clinic and tertiary hospitals), `4` in *Jubilee & Banjara Hills*, `3` in *Secunderabad & Begumpet*, `3` in *Somajiguda & Ameerpet*, `3` in *Gachibowli & HITEC City*, and `2` in *Balanagar & Kukatpally*.
2. **Medicine Catalog (`17` SKUs across `9` clinical categories):** Covers `8` primary high visibility SKUs (`MED-DOLO650`, `MED-ASPIRIN`, `MED-PAND`, `MED-ORS`, `MED-VITA`, `MED-VITB`, `MED-VITD`, `MED-CETZ`) plus `9` acute care and therapeutic equivalent SKUs (`MED-CROCIN650`, `MED-AUG625`, `MED-AZI500`, `MED-INS`, `MED-NS1`, `MED-AMX500`, `MED-AMX250`, `MED-CEF1G`, `MED-NOR4`).
3. **Logistics & Telemetry Baseline:** `39` directional transfer corridors, `73` initial inventory batches (including deliberately incomplete records to exercise verification guardrails), `72` daily consumption series, and simulation anchor date `2026-12-07`.

## 6. Tech Stack & Repository Structure

1. **Frontend:** React 19, TypeScript (strict mode), Vite 8, Tailwind CSS v4, Leaflet, Lucide Icons, Motion
2. **Backend:** Express 4, Helmet 9, TypeScript (`tsx` in development, `esbuild` ESM bundle in production containers), `@google/genai`
3. **Quality, Testing & CI:** TypeScript `6.0` (`tsc --noEmit`), ESLint 9 (`eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `typescript-eslint`), Vitest 5 (`node` + `jsdom` + `@testing-library/react`), Playwright + `@axe-core/playwright`, GitHub Actions CI

```text
.
├── .github/workflows/ci.yml         CI: typecheck, lint, limits, traceability, tests + coverage, audit, build, e2e/a11y
├── scripts/                         check-limits, check-traceability, deploy-cloudrun.sh (Google Cloud Run)
├── docs/                            Per-criterion evidence, TRACEABILITY.md, DECISIONS.md (ADRs)
├── CONTRIBUTING.md, .editorconfig, .githooks/   Contribution rules, commit-message and pre-commit hooks
├── Dockerfile, docker-compose.yml   Multi stage Node 22 image with healthcheck
├── .env.example                     Environment template with safe defaults
├── server.ts                        Unified entrypoint (Vite middleware in dev, static dist in prod)
├── shared/types.ts                  Contracts shared by backend, engine, AI service and UI
├── e2e/medsupply.spec.ts            Playwright: guardrail-then-approve flow + axe (WCAG A/AA) on all 6 views, both themes
├── server/
│   ├── app.ts                       Express composition, security middleware, routers
│   ├── middleware/                  Helmet CSP, rate limiter, error handler, X-Session-Id store
│   ├── routes/                      network, inventory, proposal and AI routers
│   ├── validators.ts                Shared request validators (str, int, oneOf)
│   ├── ai/                          Gemini client (API key, Vertex AI, relay), signal parser, explainer, copilot, fallbacks, response cache
│   ├── engine/
│   │   ├── constants.ts             Every tunable threshold, price factor and score weight (documented)
│   │   ├── forecaster.ts            Holt smoothing, gap imputation, batch sanitising
│   │   ├── dataStructures.ts        FEFO MinHeap and Dijkstra SupplyGraph
│   │   ├── optimizer.ts             Orchestrates the three options per proposal
│   │   ├── transferOption.ts, substitutionOption.ts, procurementOption.ts   The three option builders
│   │   ├── critic.ts                The 5 clinical safety constraints and agent trace
│   │   ├── packet.ts                Execution packet (manifest / substitution / PO) builder
│   │   ├── stateStore.ts            Digital twin state and audit trail (+ stateMutations, batchOps, snapshotBuilder, approval, inventoryOps)
│   │   ├── csv.ts                   Bounded clinic CSV parser and validator
│   │   └── seed/                    Simulated city network data (seedData.ts re-exports it)
│   └── tests/                       API, engine, middleware, constants, Gemini and geo tests
└── src/
    ├── App.tsx                      Shell layout and modal coordination
    ├── i18n/                        English, Hindi, Telugu, Urdu (RTL) interface strings
    ├── hooks/                       Network state, map navigation, live demo, theme, language, accessibility modes, focus trap
    ├── utils/                       API client, formula-safe CSV export, city geo and routing helpers
    ├── components/
    │   ├── views/                   Dashboard and workspace views
    │   ├── decision/                Option cards, reasoning and verification panels
    │   ├── inventory/               Ledger toolbar, forecast table, unverified-batch panel
    │   ├── map/                     Leaflet map hooks, markers, directions and facility directory
    │   ├── layout/                  Top tab bar, KPI strip, demo dock
    │   └── *.tsx                    Modals, charts, queue, copilot drawer and tour
    └── tests/                       React Testing Library component tests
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

### Option D: Google Cloud Run (the hosted demo target)

Prerequisites: a Google Cloud project with billing, and the `gcloud` CLI signed in (`gcloud auth login`).

```bash
# Optional: store a Gemini API key in Secret Manager. Without it, the app uses Vertex AI with the Cloud Run service account.
printf '%s' "$GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=- --project "$PROJECT_ID"

PROJECT_ID=your-project-id REGION=asia-south1 ./scripts/deploy-cloudrun.sh
```

The script enables the required APIs, builds the `Dockerfile` with Cloud Build, deploys to Cloud Run, and prints the service URL.

- **Single instance:** it deploys with `--max-instances 1` because session state is held in memory (see `docs/DECISIONS.md`, ADR 004).
- **AI on Google:** Gemini via API key from Secret Manager, or Gemini on Vertex AI using the service account (grant it `roles/aiplatform.user` if your project does not use the default Compute service account).
- **Proxy settings:** `TRUST_PROXY=true` and `FORCE_HTTPS=true` are set so rate limiting uses the real client IP and the CSP upgrades insecure requests.
- **Health check:** `GET /api/health`.

## 8. Environment Configuration (`.env.example`)

`.env.example` is explicitly tracked in `.gitignore` (`!.env.example`) so contributors can commit and share the configuration template while `.env` files with credentials remain ignored.

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP port bound on `0.0.0.0` by Express |
| `NODE_ENV` | No | `production` in Docker | Serves `dist/` with strict production `scriptSrc` when `production`; leave unset for `npm run dev` |
| `GEMINI_API_KEY` | No | Empty | Enables live Gemini parsing, explanations, and copilot Q&A when present |
| `GEMINI_BASE_URL` | No | Empty | Route Gemini calls through a custom endpoint or gateway in your own Google Cloud project |
| `GOOGLE_GENAI_USE_VERTEXAI` | No | `false` | `true` uses Gemini on Vertex AI with the service account (no API key) when `GEMINI_API_KEY` is empty |
| `GOOGLE_CLOUD_PROJECT` / `GOOGLE_CLOUD_LOCATION` | With Vertex AI | Empty / `global` | Project and region used for Vertex AI |
| `GEMINI_MODEL` | No | `gemini-3.5-flash` | Target Gemini model ID; override for any model supported by your key (such as `gemini-2.5-flash`) |
| `GEMINI_FALLBACK_MODEL` | No | `gemini-3.5-flash-lite` | Tried automatically if the primary model errors or is overloaded; if both fail the deterministic rule-based answer is returned |
| `TRUST_PROXY` | No | `false` | Set `true` behind reverse proxies (Nginx, Caddy, Cloud Run) so rate limiting reads `X-Forwarded-For` |
| `APPROVER_NAME` | No | `Dr. Elena Vance, PharmD` | Display name recorded on approved actions (there are no user accounts) |
| `FORCE_HTTPS` | No | `false` | Set `true` only behind HTTPS/TLS termination so CSP emits `upgrade-insecure-requests` |

## 9. API Endpoint Reference (`17` Endpoints)

All mutating endpoints strictly validate inputs, bound string and integer ranges, and assign approver identity server side (`Dr. Elena Vance, PharmD`) so audit trails cannot be forged by clients.

| Method | Endpoint | Rate Tier | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Standard | Container & liveness health probe (`status: ok`) |
| `GET` | `/api/network/snapshot` | Standard | Full cached session snapshot (facilities, forecasts, proposals, KPIs) |
| `GET` | `/api/cities` | Standard | List supported cities with zones, areas, map centre and facility count |
| `POST` | `/api/network/city` | Standard | Switch the session to a city (`cityId`) and return its baseline snapshot |
| `POST` | `/api/network/reset` | Standard | Restore the baseline simulation state for the session's current city |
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
2. **HTTP Security Headers:** Helmet disables `X-Powered-By`, enforces `X-Content-Type-Options: nosniff`, sets `strict-origin-when-cross-origin` referrer policy, sets `Permissions-Policy: camera=(), microphone=(), geolocation=()`, restricts `objectSrc` to `'none'`, limits `frameAncestors` to `'self'` and AI Studio, blocks inline style blocks (`style-src 'self'`), allows images only from the map tile host, and sets same-origin COOP/CORP. State changing requests with a foreign `Origin` are rejected with `403` and API responses are `no-store`.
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

## 11. Automated Testing

Full detail and known limits: [`docs/TESTING.md`](docs/TESTING.md).

1. **`npm test`: `103` Vitest checks in `21` files** (server `node` project + client `jsdom` project): engine and API workflows, middleware and validators, AI provider chain and cache (mocked SDK), geo maths, language and preferences, screen-reader facility list, and UI behaviour.
2. **`npm run test:coverage`:** about `90%` of lines in `server/engine` and about `72%` across `server/`, `src/utils` and `src/hooks`. UI components are covered by component tests and Playwright, not this figure.
3. **`npm run test:e2e` (Playwright, Chromium), `5` tests:** the safety flow (approval blocked by `DATA_CONFIDENCE_GUARD`, pharmacist verifies the batch, approval succeeds, manifest opens); axe-core (WCAG 2.2 A/AA **including colour contrast**) on all six workspaces in light and dark themes; axe for each language and accessibility mode; and axe on the guided tour dialog.
4. **`npm run check:limits` and `npm run check:trace`:** source files stay at or under `300` lines; every requirement in `docs/TRACEABILITY.md` points at real files and tests. CI runs all of the above.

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

# 3. Size limits, requirement traceability, then all unit, API, engine, security, geo and component tests
npm run check:limits && npm run check:trace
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
git commit -m "feat(scope): what changed and why"   # conventional commits, see CONTRIBUTING.md
git push origin main
```

Verify `.env` is ignored (`git status` must show `.env.example` tracked and never `.env`).

## License

Released under the [MIT License](./LICENSE).
