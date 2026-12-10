# Problem Alignment

**Problem.** Hospital pharmacy networks suffer preventable stockouts and preventable expiry waste at the same time, in neighbouring hospitals that do not see each other's stock.

**User.** The Chief Pharmacist or Hospital Supply Director of a hospital network (demo: seeded networks for Hyderabad, Delhi, Mumbai and Bengaluru).

**What the assistant does with context.** It reads stock, batches, consumption history, active shocks (dengue surge, supplier delay, cold-chain outage, holiday) and free-text advisories, then proposes the safest of three actions per risk: an inter-hospital FEFO transfer, a therapeutic substitution, or an emergency purchase. Five hard guardrails (cold chain, donor safety floor, transit shelf life, FEFO waste shift, data confidence) must pass before anything is approved. A pharmacist approves, stock moves atomically, and a printable manifest is produced.

**Traceability.** Each requirement, its code and its tests are listed in [`TRACEABILITY.md`](TRACEABILITY.md) and checked by `npm run check:trace`.

**Assumptions and limits.** All data is simulated. Forecasts use fixed-parameter smoothing and the thresholds in `server/engine/constants.ts` are operational assumptions, not clinically validated. Real use would need integration with a pharmacy system and clinical sign-off of the rules. See the README for the full list.

**Google platform use.** Gemini (`@google/genai`) for parsing, explanations and the assistant; Vertex AI as the keyless option on Google Cloud; Cloud Run for hosting; Secret Manager for the API key; Google Maps hand-off for driving directions; Google Fonts.
