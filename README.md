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
- **Context Multipliers:** Clinical advisories (e.g., *Monsoon dengue admission spike*) and live disruption toggles (*Dengue Cluster*, *Supplier Delay*, *Cold-Chain Offline*) dynamically recalculate 14-day runoff curves and lead-time buffers.

### B. Optimization, FEFO Allocation & Safety Critic (`server/engine/optimizer.ts` & `dataStructures.ts`)
- **Min-Heap FEFO Allocator:** Uses a custom `MinHeap` ordered by `daysToExpiry` so batches expiring within 15–45 days are prioritized for safe inter-hospital transfer before they go waste.
- **Graph Shortest-Path Routing (`SupplyGraph`):** Models 39 directional inter-hospital corridors across Hyderabad using Dijkstra pathfinding (`findShortestPath`) with travel-time, distance, freight cost (`₹`), and cold-chain (`2–8°C`) edge attributes.
- **5-Constraint Clinical Safety Critic:** Every transfer, substitution, and emergency purchase order is evaluated against:
  1. **Donor Safety Floor:** Transfers never leave a donor hospital with fewer than **7 days** of local patient coverage (`safetyFloorDays`).
  2. **Cold-Chain Compliance:** Refrigerated medicines (`Insulin`, biologicals) are blocked from standard couriers when `cold_chain_offline` is active unless a verified cryo-carrier route exists.
  3. **Shelf-Life Buffer:** Transfers are rejected if remaining shelf life does not exceed transit time plus clinically safe usage window.
  4. **Therapeutic Substitution Rules:** Surfaces vetted on-site alternative regimens only when transfer cannot meet urgency.
  5. **Multi-Vendor Emergency Procurement:** Compares supplier quotes on landed cost (`₹`), reliability %, and delay-adjusted lead times.

### C. Smart Assistant & Zero-Fail Resilience (`server/ai/geminiService.ts`)
- When `GEMINI_API_KEY` is configured on the server, unstructured clinical advisories, proposal explanations, and Supply Assistant Q&A use structured Gemini prompts grounded strictly in the live network JSON snapshot.
- If no API key is present or an upstream call is unavailable, deterministic domain-rule parsers and snapshot-grounded summarizers provide instant zero-fail clinical insights with INR metrics and constraint citations.

---

## 3. How the Solution Works

1. **Scope by Zone or Hospital:** Select your active Hyderabad locality (`My Area` selector — *Charminar*, *Jubilee Hills*, *Secunderabad*, *Somajiguda*, *Gachibowli*, *Kukatpally*) or pick a specific facility in the sidebar.
2. **Monitor KPIs & 14-Day Forecast:** Review total tracked SKUs, 7-day stockout risks, expiring inventory value (`₹`), and suggested transfers, paired with the interactive 14-day runoff chart.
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
│   ├── app.ts                       # Hardened Express API routes & input validation
│   ├── ai/geminiService.ts          # Structured AI parser, explainer & Supply Assistant
│   ├── engine/
│   │   ├── dataStructures.ts        # MinHeap (FEFO) & SupplyGraph (Dijkstra routing)
│   │   ├── forecaster.ts            # Holt's Linear Trend forecaster & record imputation
│   │   ├── optimizer.ts             # Multi-option optimizer & 5-constraint safety critic
│   │   ├── seedData.ts              # 19 Hyderabad hospitals, 39 corridors, initial batches
│   │   └── stateStore.ts            # In-memory digital twin state & ledger mutations
│   └── tests/                       # Backend API, engine & geo unit tests
├── src/
│   ├── utils/geo.ts                 # Verified Hyderabad addresses, OSRM & Google Maps URLs
│   ├── components/                  # Map, Forecast Chart, Decision Queue, Modals, Tour
│   └── App.tsx                      # Main dashboard, theme toggle, Live Demo runner
└── server.ts                        # Unified Express + Vite dev/production server (port 3000)
```

---

## 5. Running & Testing Locally

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack server (port 3000)
npm run dev

# 3. Type-check and build production bundle
npm run lint
npm run build

# 4. Run automated backend, engine, security, and geo test suites
npm test
```

> **Optional AI Configuration:** Copy `.env.example` to `.env` and set `GEMINI_API_KEY` to enable live Gemini responses; without a key, the app runs seamlessly using its deterministic clinical intelligence fallback.

---

## 6. Assumptions Made

- **Digital Twin Persistence:** Hospital stock counts, batch logs, and approved manifests run in an isolated in-memory store (`SupplyStateStore`) initialized from realistic Hyderabad facility templates so judges and testers can freely run chaos scenarios and click **Reset** without mutating external production databases.
- **Urban Travel Time Estimation:** When live OSRM road-routing requests succeed, real road polylines are displayed with a `1.35x` Hyderabad urban traffic multiplier; when external routing is offline/rate-limited, calibrated haversine corridors (`1.28x` road winding factor, `24 km/h` average city speed) ensure uninterrupted routing.
- **Clinical Policy Defaults:** A mandatory **7-day donor reserve floor** (`safetyFloorDays`), an **18-day conservative expiry cap** for unverified paper clinic logs, and **60% vendor credit recovery** on quarantined near-expiry stock are used as baseline hospital pharmacy guardrails.
- **Currency & Locale:** All procurement quotes, transfer costs, and waste-savings metrics are modeled in Indian Rupees (`₹`) calibrated for Telangana hospital pharmacy procurement.
