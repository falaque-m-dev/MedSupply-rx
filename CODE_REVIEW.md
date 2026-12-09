# Nuclear Code Review — MedSupply-rx

**Reviewed:** 2026-12-10
**Scope:** Full local working tree (32 modified/deleted tracked files + 6 untracked files), not just committed `HEAD`.
**Pull status:** `git pull origin main` → *Already up to date* (`origin/main` = `e303c72`).

> **Important:** the reviewed improvements are **local and uncommitted**. Nothing new was pushed to GitHub, so `.github/workflows/ci.yml` and the other new files are not active on the remote yet.

---

## 1. Submission constraints

| Rule | Status | Evidence |
| --- | --- | --- |
| Repository < 10 MB | **PASS** | Remote size 1.8 MB; tracked files 0.61 MB (40 files). The 190 MB on disk is ignored `node_modules`/`dist`. |
| Repository is public | **PASS** | `visibility: PUBLIC` (`gh repo view falaque-m-dev/MedSupply-rx`). |
| Only one branch | **PASS** | Only `main` (plus its remote-tracking ref). |

## 2. Verification performed

| Command | Result |
| --- | --- |
| `npm run lint` (`tsc --noEmit`) | PASS |
| `npm test` (`tsx --test server/tests/*.test.ts`) | PASS — 17/17 |
| `npm run build` (`vite build`) | PASS — 2.65 s, Leaflet split into its own chunk |
| `npm audit --omit=dev` | 0 production vulnerabilities |

The README's "17 tests" claim is accurate, and the seed data really contains 19 facilities and 39 corridors.

---

## 3. Scorecard

| Criterion | Impact | Score | Verdict |
| --- | --- | --- | --- |
| Code quality | High | **7.5 / 10** | Strong architecture, strict TS, typed contracts; undermined by unsafe casts, memo-busting values and stale-closure workarounds. |
| Security | Medium | **6.5 / 10** | Excellent secret/header/validation posture; broken session isolation and prompt-injection surfaces. |
| Efficiency | Medium | **7 / 10** | Cached snapshots, min-heap FEFO, code splitting; full-pipeline recompute and per-keystroke Leaflet rebuild. |
| Testing | Low | **6 / 10** | Green but shallow; the highest-risk clinical behaviors are untested. |
| Accessibility | Low | **6 / 10** | Good skeletons present; focus trap, map, chart, select and print have real WCAG failures. |
| Problem statement alignment | High | **7 / 10** | Excellent persona/workflow/domain realism; the central "safety critic" promise is not actually enforced. |

**Overall: ~6.8 / 10 — not 10/10 yet.**

---

## 4. Critical findings — must fix before submission

### C1. The 5 safety guardrails are advisory only
`server/engine/optimizer.ts:453-488` computes `complianceChecks` but nothing consumes them. `server/engine/stateStore.ts:393-396` approves an option based solely on `chosenOption.feasible`. Baseline proposals with `DATA_CONFIDENCE_GUARD.passed === false` are approvable today. This invalidates the README's core clinical-safety claim (High Impact alignment).
**Fix:** recompute all five checks at approval time against live state and reject if any hard guard fails. Also gate therapeutic substitution on `requiresPharmacistSignOff`.

### C2. Partial transfers are marked feasible and recommended
`server/engine/optimizer.ts:274`: `transferFeasible = totalTransferred >= Math.min(10, neededUnits)`. Verified baseline: a proposal needing 51 units transfers 13, is flagged `feasible: true`, scores 74, and is auto-recommended.
**Fix:** require `totalTransferred >= neededUnits`, or introduce an explicit partial state with a shortfall that cannot be auto-approved.

### C3. Emergency PO is always feasible even when it arrives after stockout
`server/engine/optimizer.ts:431` hardcodes `feasible: true`; `fulfillmentHours` is never compared with `forecast.daysUntilStockout`. Verified: a proposal with stockout in 1.4 days has a "feasible" 3-day PO.
**Fix:** `feasible = fulfillmentHours / 24 <= daysUntilStockout`; add a `WILL_STOCKOUT_BEFORE_ARRIVAL` rejection reason.

### C4. Execution is not atomic and can create/consume phantom inventory
`server/engine/stateStore.ts:406-427`: legs whose donor batch lacks stock are silently skipped, yet the packet, KPIs, audit log and status overrides are still written. `server/engine/stateStore.ts:428-456`: the substitution batch filter omits `!b.quarantined`, silently drops unmet units, and still credits full `equivalentPrimaryUnits`.
**Fix:** prevalidate every leg and every source batch before the first mutation; credit only units actually consumed; throw before writing anything if validation fails.

---

## 5. High findings

### Security
- **S1 — No auth, shared default session (verified cross-user bleed).** `server/app.ts:16-28`, `22-28`: a missing/invalid `X-Session-Id` maps to the single global `DEFAULT_SESSION`. IDs are client-chosen (`src/utils/api.ts:1`). Fix: reject invalid IDs with 400, issue opaque server-side tokens, authorize all mutations.
- **S2 — Prompt injection via client history.** `server/app.ts:352,361-370` accepts client `role: 'model'` turns verbatim; `geminiService.ts:369-370` embeds untrusted signal text in `systemInstruction`. Fix: only accept `user` role, validate/bound AI-generated `title`/`rationale`, pass snapshot data as delimited `contents`.
- **S3 — No AI timeout or spend cap.** `geminiService.ts:199-245`: `generateContent` has no `AbortSignal`/timeout; a hung upstream holds the request open. Fix: set `httpOptions.timeout` and a global concurrency/budget ceiling.
- **S4 — Startup rejection unhandled.** `server.ts:36`: `startServer()` has no `.catch()`; a port conflict becomes an unhandled rejection. Fix: catch, log, exit(1), add graceful shutdown.

### Accessibility / correctness
- **A1 — Dark-mode print is white-on-white.** `src/index.css:19-35` sets `color` only on `[data-print-root]`; descendant `dark:text-*` classes win. Fix: `[data-print-root] * { color:#0f172a !important; background:transparent !important }` and hide control buttons.
- **A2 — Focus trap escapes the dialog.** `src/hooks/useFocusTrap.ts:64-69` wraps focus only when `activeElement` is exactly first/last/container. Fix: on every Tab, if `!container.contains(document.activeElement)`, force focus to first/last. Add a modal stack and `stopPropagation()`.
- **A3 — Map and chart are mouse-only.** `FacilityOverviewCard.tsx:506-610` (`L.circleMarker` has no keyboard activation); `ForecastChartCard.tsx:288-298,344-353` (per-day data via `onMouseEnter` on non-focusable `<circle>`). Fix: Leaflet keyboard options or an equivalent keyboard-operable facility list; `tabIndex`/`role`/`aria-label` on chart points.
- **A4 — Engine NaN propagation.** `forecaster.ts:93-99` interpolates from unvalidated neighbors — verified `imputeConsumptionSeries([NaN, null, 5], 5)` produces a NaN. Also `forecaster.ts:181-188` yields a zero-width "95% CI" for constant series. Fix: select nearest valid neighbors, add a final finite-value pass, floor RMSE.

---

## 6. Medium / low findings

**Code quality & efficiency**
- `src/App.tsx:646-653` builds a new `Set` every render, busting memos in five child components; callbacks at `1150-1152` do the same. Use `useMemo`/`useCallback`.
- `FacilityOverviewCard.tsx:475-632`: every search keystroke destroys and recreates all markers, tooltips and listeners. Update styles imperatively and debounce.
- `src/App.tsx:499,515,535,587,607`: unchecked `as NetworkSnapshot` casts and `(err as Error).message` can yield blank errors. Validate at the boundary.
- `ExecutionPacketModal.tsx:23-31`: `setTimeout` never cleared; `App.tsx:120-127` theme never subscribes to `matchMedia` changes; `App.tsx:129-143` initial fetch has no `AbortController`.
- `motion/react` is imported by six eagerly-loaded components, so it sits in the main bundle.
- `vite.config.ts:26-30`: asset-copy plugin targets a nonexistent `src/assets`; `closeBundle(error?: Error)` is not a Vite hook signature.

**Security**
- `app.ts:56-84`: limiter keyed only on `req.ip` with no `trust proxy` — behind a proxy all users share one bucket; `hits` map has no hard cap. Sweep on every request and cap entries.
- Default CSP is permissive when `NODE_ENV` is unset (`unsafe-inline`/`unsafe-eval` for scripts). Make secure CSP the default.
- `app.ts:314-321`: `^\d{4}-\d{2}-\d{2}$` accepts impossible dates like `9999-99-99`; verified `diffDays('2026-12-07','2027-13-45') === NaN`.
- `app.ts:235-238,305-308,376-379` and `ErrorBoundary.tsx:23`: raw upstream error messages returned/displayed. Return generic messages; log details server-side.
- `FacilityOverviewCard.tsx:596,625,722,736`: `bindTooltip(string)` writes via `innerHTML`; currently trusted data only, but use DOM nodes/`textContent` as the popup path already does.

**Engine**
- `optimizer.ts:110-123,189-192`: donor surplus double-subtraction; `donorRemainingDaysAfter` understated.
- `optimizer.ts:142-151`: FEFO comparator always prefers verified-expiry batches over imputed ones regardless of days-to-expiry; expired (negative) batches count as near-expiry at `:218`.
- `optimizer.ts:324-356`: substitution feasibility ignores `neededUnits`, breaks on first match, and divides by `conversionRatio` without a zero guard.
- `dataStructures.ts:176-183`: Dijkstra weight mixes hours and rupees (`transitHours + costPerUnit * 0.25`); `distanceKm` unused; negative weights break `visited`-set correctness.
- `stateStore.ts:332-339`: cold-chain toggle sets all "cryo"-labelled routes active regardless of original state.
- `stateStore.ts:214-218`: imputed batches pinned at `daysToExpiry = 1` forever.
- `stateStore.ts:50-52`: fabricated baseline KPIs (3 prevented stockouts, ₹42,500 saved) with `approvedActionsCount = 0`.

**Testing**
- `api.test.ts:131-157`: multi-vendor assertions wrapped in `if (propWithQuotes)` with no assertion that it exists — silently passes.
- Missing tests: infeasible-option rejection, server-assigned approver identity, all five guardrails at approval, NaN/constant-series forecasts, all invalid route params, all cache-invalidating mutators, AI fallback-on-throw.
- Prefer `assert.ok(found)` over non-null assertions on `.find()` results.

**Documentation drift**
- README:24/45 says 14-day runoff curves; code computes 7 days (`forecaster.ts:176-179`).
- README:28 says `findShortestPath`; method is `findOptimalRoute` (`dataStructures.ts:114`).
- README:29-34 lists a different set of five guardrails than `ConstraintCheck` in `shared/types.ts:154-160`.
- README:163 claims focus trapping/reduced-motion are fully respected; both are partially implemented.

---

## 7. Roadmap to 10/10

1. Enforce guardrails at approval and fix partial/late feasibility (**C1–C3**).
2. Make transfer/substitution execution atomic (**C4**).
3. Bind sessions server-side; reject invalid IDs; authorize mutations (**S1**).
4. Close prompt-injection paths; add AI timeout/budget (**S2–S3**).
5. Fix dark-mode print and the focus trap; make map/chart/select keyboard operable (**A1–A3**).
6. Sanitize NaN interpolation and fix confidence intervals (**A4**).
7. Memoize derived values, stop rebuilding markers, lazy-load `motion` components.
8. Add adversarial tests for every item above, especially the clinical guardrails.
9. Align README claims with implementation.
10. **Commit and push** all local changes, including `.github/workflows/ci.yml` and `LICENSE`, keeping the single `main` branch.

---

## 8. Bottom line

The product concept, domain modelling, explanation quality, and operator workflow are genuinely strong and map well to the healthcare vertical. The blocker is that the clinical safety layer is currently presentational rather than enforcing: infeasible, partial, late and low-confidence actions can be approved. Fix items 1–6 and the submission becomes a credible 10/10 across all six criteria.
