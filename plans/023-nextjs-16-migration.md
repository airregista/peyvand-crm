# Plan 023: Next.js 15 → 16 migration (clears the last 2 postcss advisories)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: Plans were written against the working tree of 2026-11-20. Re-open the files below and confirm excerpts still match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2 (clears 1 moderate + 1 high advisories on bundled postcss; closes known-gap #1)
- **Effort**: M (major-version migration + React 19 already in place)
- **Risk**: MED (breaking changes between 15 and 16; `next lint` removal)
- **Depends on**: plan 013 (landed — currently on 15.5.29 / React 19.3.1)
- **Category**: security / dependency hygiene
- **Planned at**: git working tree, 2026-11-20

## Why this matters

Plan 013 cleared all 25 direct `next` advisories (3 critical RCEs) by upgrading 14.2.5 → 15.5.29, but 2 advisories remain on the postcss version bundled INSIDE next (`node_modules/next/node_modules/postcss` 8.4.31): GHSA-qx2v-qp2m-jg93 (high, XSS via unescaped `</style>`), GHSA-6g55-p6wh-862q family (moderate/high, arbitrary `.map` file read via sourceMappingURL). npm's resolver says the only fix path is `next@16.4.6` — a breaking major bump deliberately out of plan 013's scope.

**⚠️ UPDATED 2026-11-20 (convergence F1/F5 — CRITICAL):** the audit picture changed. `npm audit` now reports **5 vulnerabilities (2 moderate, 1 high, 2 critical)** — the two CRITICALs are Prototype-Pollution→RCE on **tinypool** (GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr) plus vitest/@vitest/mocker advisories (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8), all introduced by plan 017's vitest@3.2.7. npm's fix path: `vitest@5.1.1`. This plan therefore covers BOTH: Next 16 (postcss) AND vitest 5 (tinypool) — the release criterion is **`npm audit` = 0 vulnerabilities**, not merely the postcss pair.

This plan does the bump under the safety net built by plans 010/017 (real DB tests, vitest, typed contracts).

## Current state

- `frontend/package.json`: `next: ^15.5.28`, `react/react-dom: ^19.0.0`, `lucide-react: ^0.400.0`, `eslint-config-next: ^15.5.28`, `eslint: ^8.57.0`; scripts: `dev/build/start/lint/typecheck/test` — `lint` = `next lint` (REMOVED in Next 16 — must migrate to ESLint CLI directly).
- `.eslintrc.json`: `{ "extends": "next/core-web-vitals" }` (legacy config — Next 16 prefers flat `eslint.config.mjs` with `@eslint/eslintrc` compat or `eslint-config-next` flat export; verify what eslint-config-next@16 ships).
- No `eslint.config.mjs` exists (verified False).
- `npm audit` (as of 2026-11-20): **5 vulnerabilities (2 moderate, 1 high, 2 critical)** — nested postcss under next (1 mod + 1 high) AND tinypool/@vitest/mocker under vitest 3.2.7 (2 critical + 1 mod). Both dependency groups in scope.
- Backend untouched by this plan (pytest 120 is the standalone regression net).
- vitest suite: 5 tests in `frontend/src/lib/__tests__/` incl. token-refresh single-flight and downloadBlob fallback (these must keep passing — they exercise `api.ts` fetch plumbing that Next 16 must not break).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install | `cd frontend && npm install next@16 eslint-config-next@16 vitest@^5` (+ whatever else the codemod output names; vitest 5 brings patched tinypool/@vitest/mocker) | exit 0 |
| Audit after | `npm audit` | **0 vulnerabilities** (postcss AND tinypool gone — the goal) |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint (new CLI) | `npx eslint .` (after config migration) | exit 0 |
| Build | `npm run build` | exit 0, all 14 routes prerendered |
| Unit tests | `npm test` (vitest) | 5 passed |
| Backend gates (untouched, confirm-only) | `cd backend; $env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` | 120 passed |
| Live smoke | `docker compose up -d --build` (plan 021's one command) then login via dev OTP bypass | login works, dashboard renders |

## Scope

**In scope**:
- `frontend/package.json` + `frontend/package-lock.json` — next 16, eslint-config-next 16, **vitest 5** (tinypool/mocker fixes), eslint (16 requires ESLint 9 — check peers), any pinned deps that need bumps
- `.eslintrc.json` → `eslint.config.mjs` migration (flat config) + package.json `lint` script update
- **vitest config/test files** — vitest 3→5 breaking changes (workspace config keys, jsdom bump, @testing-library compat check); migrate `vitest.config` + `__tests__/setup.ts` if the 5 upgrade requires
- Any source files the Next 16 codemods (`npx @next/codemod@latest upgrade latest`) or build errors require touching
- `frontend/Dockerfile` — only if build args/steps reference removed Next 15 behaviors
- `plans/README.md` row for 023

**Out of scope** (do NOT touch):
- `backend/**` — zero backend changes expected
- `frontend/src/**` styling/design tokens — constitution II visuals must be byte-stable
- Next 16 features adoption (Turbopack defaults, cache config) — only what migration requires; flag the rest as follow-up notes

## Git workflow

Git exists (commit-per-plan on master, identity `air.regista`). One commit at the end: `build: migrate Next.js 15 → 16 (clears residual postcss advisories)`.

## Steps

### Step 0: Pre-flight capture

Record in a scratch note (delete before commit): current `npm audit` output (2 vulns), `npm run build` route list (14), vitest 5 passing, current installed versions (`npm ls next react eslint eslint-config-next`).

### Step 1: Codemod + install

1. Run the official upgrade codemod: `cd frontend && npx @next/codemod@latest upgrade latest` — follow its prompts (it bumps package.json and applies transforms). If the codemod fails interactively on PowerShell, do it manually per Next 16 upgrade guide: `npm install next@16 eslint-config-next@16` and handle ESLint 9 peer requirement.
2. **vitest 5 (convergence F1 — CRITICAL):** `npm install -D vitest@^5` — this replaces vulnerable tinypool/@vitest/mocker (2×critical RCE). Check breaking changes: vitest 5 changed some config keys and the jsdom environment wiring — migrate `vitest.config.ts` + `__tests__/setup.ts` (the Node-26 jsdom localStorage bridge plan 017 noted) as needed; @testing-library/react 16 is vitest-5 compatible per its peers.
3. If `eslint` must go to 9: verify `eslint-config-next@16` ships a flat config; migrate `.eslintrc.json` → `eslint.config.mjs` using `@eslint/eslintrc`'s `FlatCompat` for the `next/core-web-vitals` preset (standard pattern in Next 16 templates).

**Verify**: `npm ci --dry-run` exit 0 (lockfile in sync — plan 021's Docker build depends on it).

### Step 2: Lint script migration

`next lint` no longer exists in 16. Update `frontend/package.json` scripts:

```json
"lint": "eslint .",
```

Add the standard Next 16 ignores to `eslint.config.mjs` (`.next/`, `node_modules/`, `out/`) so the build dir isn't linted.

**Verify**: `npm run lint` exit 0 (same cleanliness as before — "No ESLint warnings or errors").

### Step 3: Build + typecheck + unit tests

1. `npm run typecheck` → exit 0. Fix any React 19/Next 16 type fallout ONLY where the compiler names the file (e.g. async request APIs if the codemod didn't catch them — `cookies()`, `headers()` are now async in 16 if not already handled by the 15 migration).
2. `npm run build` → exit 0, all 14 routes prerendered (compare against Step 0 capture; new/dead routes need explanation, not silence).
3. `npm test` → 5 vitest tests pass **under vitest 5** (api.ts plumbing unchanged — if these fail, a Next 16 fetch/cache default changed under you: investigate, don't mock the failure away).

**Verify**: all three green.

### Step 4: Audit + live smoke

1. `npm audit` → **0 vulnerabilities** (postcss gone with next@16's bundled postcss; tinypool/mocker gone with vitest 5). Record output — zero is the release criterion for BOTH dependency groups.
2. `npm ls next react postcss` → next@16.x, single postcss (no nested duplicate), react@19.
3. Live smoke per plan 021's proven path: `docker compose up -d --build` from repo root → all 5 services healthy; frontend :3000 returns 200; login via OTP bypass phone works (dev mode); dashboard + customers + pipeline render.
4. Backend confirm-only: pytest 120 still passing (nothing you did should touch it — a change here means scope creep; investigate).

### Step 5: Tracker + commit

1. Update `plans/README.md` row for plan 023: TODO → DONE.
2. Commit with explicit paths (package files, eslint config, any codemod-touched sources, Dockerfile if touched, plans/README.md row): message `build: migrate Next.js 15 → 16 (clears residual postcss advisories)`.

## Test plan

- Full frontend battery: typecheck + lint + build + vitest — all green.
- `npm audit` zero is the release criterion for this plan.
- Live compose smoke (login + 3 pages) proves runtime parity beyond static gates.
- Backend pytest 120 confirm-only.

## Done criteria

- [ ] `npm ls next` → 16.x; `npm ls vitest` → 5.x; `npm audit` → **0 vulnerabilities** (postcss + tinypool both cleared)
- [ ] `eslint.config.mjs` replaces `.eslintrc.json`; `npm run lint` exit 0 via plain ESLint CLI
- [ ] typecheck + build (14 routes) + vitest 5 + backend pytest 120 — all green
- [ ] Live compose smoke: login + dashboard + customers + pipeline render
- [ ] `plans/README.md` row 023 updated; one commit on master

## STOP conditions

- `npm audit` still shows ANY of the five audited advisories after install (means next 16 still bundles vulnerable postcss, or vitest 5 didn't clear tinypool — report actual output; do not force-fix via overrides unless docs confirm).
- vitest 5 breaking changes require rewriting test LOGIC (not just config migration) — report the diff surface; the single-flight refresh contract must survive unchanged.
- Codemod or build errors that require touching `frontend/src` beyond mechanical type fixes (visual/behavior rewrites) — report the diff surface; that's a scope decision for the parent.
- React 19 → any required bump (e.g. React 20 if next 16 demands it) that breaks vitest/testing-library compat — report instead of pinning workarounds.
- Live smoke login fails with no backend-side explanation — report; may be compose/env, not the upgrade.

## Maintenance notes

- `next lint` removal means CI lint invocations (if added later) must call `eslint .` directly.
- Next 16's cache-by-default changes (fetch caching semantics) are the most likely silent behavior shift — the vitest api tests + live smoke cover the two hot paths (auth refresh, board fetch); a follow-up audit of other fetches is cheap insurance.
- After this plan, the SEC-12/known-gap list in docs shrinks to: localStorage tokens (plan 024) + text/plain softening (plan 025).
- Commit message reflects both fronts: `build: migrate Next.js 15→16 + vitest 3→5 (clears ALL residual advisories: postcss + tinypool)`.
