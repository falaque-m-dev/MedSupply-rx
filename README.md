# MedSupply — Clinical Supply-Chain & Inventory Balancing Intelligence

**MedSupply** is an interactive clinical pharmacy operations platform for hospital networks in **Hyderabad, Telangana** (19 hospitals, clinics, and depots across 6 zones). It spots medicine shortages days before shelves run dry, prevents near-expiry wastage through First-Expired-First-Out (FEFO) redistribution, validates every clinical action against 5 safety guardrails, and generates printable dispatch manifests with live street-map routing.

---

## 1. Chosen Vertical

**Healthcare & Clinical Pharmacy Operations**

Hospital pharmacies simultaneously face two costly operational failures:
- **Preventable stockouts** of essential drugs (e.g., *Paracetamol / Dolo 650*, *Electral ORS*, *Ceftriaxone*, *Insulin Glargine*) during sudden dengue/monsoon surges or vendor shutdowns.
- **Preventable expiry wastage** caused by decentralized silos where one hospital throws away near-expiry batches while a hospital 6 km away faces an acute shortage.

MedSupply acts as a **context-aware clinical operations assistant** designed for Chief Pharmacists and Hospital Supply Directors, combining predictive analytics, constraint-checked logistics, and explainable recommendations in Indian Rupees (`₹`).

---

## 2. Approach & Logic

### A. Predictive Demand & Record Imputation Engine (`server/engine/forecaster.ts`)
- **Holt's Double Exponential Smoothing (Linear Trend):** Tracks both baseline daily consumption level and demand acceleration (`trendVelocityPct`) rather than relying on flat historical averages.
- **Missing-Record Imputation & Safety Guardrails:** Real-world clinic logs often arrive with missing batch IDs, missing expiry dates, or null consumption days. Instead of crashing or over-optimistically assuming infinite shelf life, the forecaster linearly interpolates short consumption gaps and assigns a conservative **18-day expiry floor** (`confidenceScore` penalized accordingly) until a pharmacist verifies the physical batch.
- **Context Multipliers:** Clinical advisories (e.g., *Monsoon dengue admission spike*) and live disruption toggles (*Dengue Cluster*, *Supplier Delay*, *Cold-Chain Offline*) dynamically recalculate the 14-day runoff projection (a 7-day Holt horizon extended linearly for visualization) and lead-time buffers.

### B. Optimization, FEFO Allocation & Safety Critic (`server/engine/optimizer.ts` & `dataStructures.ts`)
- **Min-Heap FEFO Allocator:** Uses a custom `MinHeap` ordered by `daysToExpiry` so batches expiring within 15–45 days are prioritized for safe inter-hospital transfer before they go waste.
- **Graph Shortest-Path Routing (`SupplyGraph`):** Models 39 directional inter-hospital corridors across Hyderabad using Dijkstra pathfinding (`findOptimalRoute`) with travel-time, distance, freight cost (`₹`), and cold-chain (`2–8°C`) edge attributes.
- **5-Constraint Clinical Safety Critic:** Every recommendation is audited against five `ConstraintCheck` rules, and approval re-validates hard guards against live state before execution:
  1. **COLD_CHAIN_COMPATIBILITY:** Refrigerated medicines (`Insulin`, biologicals) are blocked from standard couriers when `cold_chain_offline` is active unless a verified cryo-carrier route exists.
  2. **DONOR_SAFETY_FLOOR:** Transfers never leave a donor hospital with fewer than **7 days** of local patient coverage (`safetyFloorDays`).
  3. **TRANSIT_SHELF_LIFE:** Transfers are rejected if remaining shelf life does not exceed transit time plus clinically safe usage window.
  4. **FEFO_WASTE_SHIFT_GUARD:** Near-expiry stock is only moved where receiving dispense velocity prevents downstream expiry waste.
  5. **DATA_CONFIDENCE_GUARD:** Low-confidence or imputed records block approval until a pharmacist verifies the source data.
- **Three Optimization Options:** Transfers, therapeutic substitutions, and multi-vendor emergency procurement are scored and ranked; partial-coverage or late-arriving options are marked infeasible, not auto-approved.

### C. Smart Assistant & Zero-Fail Resilience (`server/ai/geminiService.ts`)
- When `GEMINI_API_KEY` is configured on the server, unstructured clinical advisories, proposal explanations, and Supply Assistant Q&A use structured Gemini prompts grounded strictly in the live network JSON snapshot.
- If no API key is present or an upstream call is unavailable, deterministic domain-rule parsers and snapshot-grounded summarizers provide instant zero-fail clinical insights with INR metrics and constraint citations.

---

## 3. How the Solution Works

1. **Scope by Zone or Hospital:** Select your active Hyderabad locality (`My Area` selector — *Charminar*, *Jubilee Hills*, *Secunderabad*, *Somajiguda*, *Gachibowli*, *Kukatpally*) or pick a specific facility in the sidebar.
2. **Monitor KPIs & 14-Day Forecast:** Review total tracked SKUs, 7-day stockout risks, expiring inventory value (`₹`), and suggested transfers, paired with the interactive 14-day runoff chart (7-day Holt horizon extended linearly).
3. **Inspect Live Hyderabad Map & Directions:** Interactive Leaflet street map plots verified hospital coordinates color-coded by stock health (*Healthy Surplus*, *Watch*, *Stockout Risk*), fetches live road geometry via OSRM with local Hyderabad corridor fallback, and launches accurate **Google Maps** driving directions using complete verified facility addresses.
4. **Simulate Real-World Disruptions:** Toggle crisis scenarios, step the simulation clock forward (`+1 Day`), adjust batch counts (`-25u` / `+50u`), quarantine expiring stock for vendor credit, or inject natural-language hospital advisories.
5. **Approve & Issue Printable Manifests:** Compare *Inter-Hospital Transfer*, *Reserve Substitution*, and *Emergency Purchase Order* side-by-side, approve with one click, inspect stock deltas updating live, and open printable JSON/PDF-ready dispatch manifests in **Reports & Audit**.
6. **Guided Onboarding & Live Demo:** First-time users get an interactive 6-step spotlight walkthrough (`Guide` button) and a 1-click **Live Demo** runner (bottom-right dock alongside **Reset**) that demonstrates crisis injection, advisory parsing, map routing, manifest approval, and simulation clock progression end-to-end.

---

## 4. Tech Stack & Repository Structure

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Leaflet, Lucide Icons, Motion
- **Backend:** Express (`server.ts` / `server/app.ts`), TypeScript (`tsx`), `@google/genai`
- **Testing:** Node.js native test runner (`tsx --test server/tests/*.test.ts`)

```text
├── shared/types.ts                  # Shared TypeScript contracts & domain types
├── server/
│   ├── app.ts                       # Helmet/CSP, rate limits, sessions, validated routes
│   ├── ai/geminiService.ts          # Structured AI parser, explainer & Supply Assistant
│   ├── engine/
│   │   ├── dataStructures.ts        # MinHeap (FEFO) & SupplyGraph (Dijkstra routing)
│   │   ├── forecaster.ts            # Holt's linear-trend forecaster & record imputation
│   │   ├── optimizer.ts             # Multi-option optimizer & 5-constraint safety critic
│   │   ├── seedData.ts              # 19 Hyderabad hospitals, 39 corridors, initial batches
│   │   └── stateStore.ts            # Cached digital-twin state & ledger mutations
│   └── tests/                       # API, engine, AI config & geo test suites
├── src/
│   ├── hooks/useFocusTrap.ts        # Keyboard focus trap + Escape + focus restore
│   ├── utils/geo.ts                 # Verified Hyderabad addresses, OSRM & Google Maps URLs
│   ├── utils/api.ts                 # Session-aware fetch wrapper + typed JSON errors
│   ├── components/                  # Map, Forecast Chart, Decision Queue, Modals, Tour
│   └── App.tsx                      # Main dashboard, theme toggle, Live Demo runner
├── .github/workflows/ci.yml         # Typecheck + tests + build on every push/PR
└── server.ts                        # Unified Express + Vite server (PORT env, default 3000)
```

### Architecture

```text
Browser (React 19 + Vite)
  │  session-scoped fetch (X-Session-Id)
  ▼
Express API (server/app.ts)
  ├── Helmet/CSP + Permissions-Policy
  ├── per-IP rate limiting (300/min, 30/min for AI)
  ├── strict input validation
  ├── per-session SupplyStateStore (cached snapshots)
  │     ├── Forecaster (Holt linear trend + imputation)
  │     ├── Optimizer (MinHeap FEFO + Dijkstra routing + safety critic)
  │     └── Ledger mutations (transfer / substitution / PO)
  └── Gemini service (env-configurable model, deterministic fallback)
```

---

## 5. Running & Testing Locally

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack server (default http://localhost:3000)
npm run dev

# 3. Type-check and build production bundle
npm run lint
npm run build

# 4. Run automated backend, engine, AI-config, security, and geo test suites
npm test
```

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `3000` | HTTP port for the combined Express + Vite server |
| `GEMINI_API_KEY` | No | — | Enables live Gemini parsing, explanations, and Q&A |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Gemini model id; override if your key targets a different model |
| `NODE_ENV` | No | — | Set to `production` for stricter CSP and static serving |

> **Optional AI Configuration:** Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to enable live Gemini responses; without a key, the app runs seamlessly using its deterministic clinical intelligence fallback. `GEMINI_MODEL` lets you target any model your key can access.

### API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service health probe |
| `GET` | `/api/network/snapshot` | Full network snapshot (facilities, forecasts, proposals, KPIs) |
| `POST` | `/api/network/reset` | Restore the baseline simulation |
| `POST` | `/api/network/advance-day` | Advance the simulation clock (`days` 1–7) |
| `POST` | `/api/inventory/adjust` | Simulate stock movement (`facilityId`, `sku`, `deltaUnits`) |
| `POST` | `/api/scenarios/:id/toggle` | Toggle a shock scenario |
| `POST` | `/api/signals/parse` | Parse a clinical advisory into a demand/lead-time signal |
| `POST` | `/api/signals/toggle/:id` | Activate or mute a clinical signal |
| `POST` | `/api/proposals/:id/approve` | Approve an option and issue a dispatch packet |
| `POST` | `/api/proposals/:id/reject` | Defer a proposal |
| `POST` | `/api/proposals/:id/explain` | Generate a grounded AI explanation |
| `POST` | `/api/batches/:id/verify` | Verify an incomplete batch record |
| `POST` | `/api/batches/:id/quarantine` | Quarantine a batch for vendor credit |
| `POST` | `/api/copilot` | Ask the Supply Assistant a grounded question |

All mutating endpoints validate and bound their inputs, and the approver identity is assigned server-side so the audit trail cannot be spoofed by the client.

---

## 6. Security & Privacy

- **Server-side secrets:** `GEMINI_API_KEY` never reaches the browser.
- **Headers:** Helmet with an explicit Content-Security-Policy (no framing, no object embedding), `X-Content-Type-Options: nosniff`, strict referrer policy, and a restrictive `Permissions-Policy`.
- **Rate limiting:** per-IP throttling (300 requests/min overall, 30/min for AI routes) with `Retry-After`.
- **Session isolation:** the frontend sends an opaque `X-Session-Id`; each browser gets its own `SupplyStateStore`, invalid IDs are rejected with 400, and requests without a header use a documented demo session.
- **Input hardening:** bounded integers, string length caps, enum allow-lists, real calendar-date validation, a hard rate-limit entry cap, and optional `TRUST_PROXY` support; malformed JSON returns a clean 400.
- **No unsafe HTML:** React escapes output, Leaflet popups and tooltips use DOM nodes/`textContent`, and there is no `dangerouslySetInnerHTML`.
- **AI prompt-injection guardrails:** the copilot is grounded on a compact JSON snapshot, client-supplied history is restricted to `user` roles, generated titles/rationales are length-bounded, AI calls have a 15s timeout, and every AI path has a deterministic, safety-checked fallback.

## 7. Accessibility

- Dialogs use `role="dialog"`, `aria-modal`, labelled headings, a stacked **focus trap**, initial focus, Escape-to-close, and focus restoration; Tab can never escape the active dialog.
- A **skip-to-content** link, semantic landmarks, and `scope="col"` table headers.
- Icon-only controls carry `aria-label`s; form inputs have accessible names even when using placeholders.
- Map pins are keyboard-focusable buttons (Enter/Space opens details), and every forecast chart point is focusable with a per-point `aria-label`.
- The forecast SVG also exposes a `<title>`/`<desc>` summary of each series and projected stockout day.
- Live regions announce errors, assistant updates, and demo progress; focus-visible styles and `prefers-reduced-motion` are respected.
- Dark mode follows `prefers-color-scheme` until the user explicitly chooses a theme (persisted), and later OS theme changes are observed until then.

## 8. Testing & CI

- `npm test` runs the Node test runner suites covering the engine (FEFO heap, Dijkstra graph, forecasting, imputation, optimization, packet approval), API integration, security headers/CSP, session isolation, snapshot caching, AI model resolution, and geo utilities.
- `.github/workflows/ci.yml` runs `npm ci`, typecheck, tests, and a production build on every push/PR.
- TypeScript runs in **strict mode** with unused-symbol checks.

## 9. Mapping to Evaluation Criteria

| Criterion | How MedSupply addresses it |
| --- | --- |
| **Problem statement alignment** | Purpose-built for hospital pharmacy stockouts and expiry waste in Hyderabad, with unit costs in ₹ and a clear operator persona. |
| **Code quality** | Strict TypeScript, typed shared contracts, separated engine/AI/API layers, cached state, and focused components. |
| **Security** | Server-held secrets, helmet/CSP, rate limits, input validation, session isolation, server-assigned approver. |
| **Efficiency** | Cached snapshots with invalidation, min-heap FEFO allocation, Dijkstra routing, and a code-split Leaflet chunk. |
| **Testing** | 17 automated engine, API, security, caching, AI-config, and geo tests plus CI. |
| **Accessibility** | Focus-trapped dialogs, labels, skip link, chart descriptions, live regions, and theme persistence. |

---

## 10. Assumptions Made

- **Digital Twin Persistence:** Hospital stock counts, batch logs, and approved manifests run in an isolated in-memory store (`SupplyStateStore`) initialized from realistic Hyderabad facility templates so judges and testers can freely run chaos scenarios and click **Reset** without mutating external production databases.
- **Urban Travel Time Estimation:** When live OSRM road-routing requests succeed, real road polylines are displayed with a `1.35x` Hyderabad urban traffic multiplier; when external routing is offline/rate-limited, calibrated haversine corridors (`1.28x` road winding factor, `24 km/h` average city speed) ensure uninterrupted routing.
- **Clinical Policy Defaults:** A mandatory **7-day donor reserve floor** (`safetyFloorDays`), an **18-day conservative expiry cap** for unverified paper clinic logs, and **60% vendor credit recovery** on quarantined near-expiry stock are used as baseline hospital pharmacy guardrails.
- **Currency & Locale:** All procurement quotes, transfer costs, and waste-savings metrics are modeled in Indian Rupees (`₹`) calibrated for Telangana hospital pharmacy procurement.
- **Synthetic Data:** Facility names, coordinates, batches, consumption logs, vendor quotes, and corridors are realistic but **synthetic seed data** for demonstration. They are not live hospital records and must not be used for real clinical decisions.

---

## 11. Limitations & Next Steps

- The store is intentionally in-memory per session; production deployment would add a database and durable audit trail.
- Authentication/SSO and role-based approval would replace the demo approver identity.
- Live Gemini usage depends on a valid API key and model entitlement; the deterministic fallback keeps the app fully functional without one.
- Road routing depends on public OSRM availability and falls back to calibrated corridors when offline.

---

## License

Released under the [MIT License](./LICENSE).
