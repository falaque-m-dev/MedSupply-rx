# Code Quality

| Practice | Where | Verify |
|---|---|---|
| Strict TypeScript across client, server and shared contracts | `tsconfig.json`, `shared/types.ts` | `npm run typecheck` |
| Zero lint warnings (ESLint 9, `typescript-eslint`, React hooks, jsx-a11y) | `eslint.config.mjs` | `npm run lint` |
| Hand-written files stay at or under 300 lines | `scripts/check-limits.mjs`, ADR 003 | `npm run check:limits` |
| Decision engine is pure: no I/O, network or AI imports | ESLint `no-restricted-imports`, ADR 002 | `npm run lint` |
| Every tunable number is named and explained | `server/engine/constants.ts` | read the file |
| Layered structure: routes, middleware, engine, AI, shared types; UI split into views, hooks and feature folders | see README section 6 | `npm run check:limits` |
| Requirements map to files and tests | `docs/TRACEABILITY.md` | `npm run check:trace` |
| Decisions are recorded | `docs/DECISIONS.md` | read the file |
| Commit and contribution conventions | `CONTRIBUTING.md`, `.githooks/`, `.editorconfig` | `npm run hooks:install` |

**Known limits.** The largest hand-written files are about 300 lines. Data tables (`server/engine/seed/`, `shared/types.ts`, `src/utils/geo/hyderabadData.ts`, `src/i18n/`) are exempt from the limit by design.
