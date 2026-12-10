# Contributing

## Checks (all must pass; CI runs the same)

```bash
npm ci
npm run typecheck && npm run lint && npm run check:limits && npm run check:trace
npm run test:coverage && npm run build && npm run build:server
npm run test:e2e        # Playwright + axe (WCAG A/AA, both themes, all views)
```

Optional local hooks (typecheck, lint and size limits before each commit, and commit message format):

```bash
npm run hooks:install
```

## Commit messages

`type(scope): what and why`, where type is one of `feat fix refactor test docs ci chore perf`.
The body should say what was verified, for example `Verified: 41 tests, axe clean on 6 views`.

## Rules of the codebase

- Source files stay at or under 300 lines (data, tests and types exempt). See `docs/DECISIONS.md` (ADR 003).
- `server/engine` is pure and deterministic: no I/O, network or AI imports. The AI explains, it never computes.
- Every requirement in `docs/TRACEABILITY.md` points at a real file and test; `npm run check:trace` enforces it.
