# Plan 001: Establish a one-command verification baseline and conventions doc

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository (no commits exist). Plans were written against the working tree as of 2026-11-19. Before starting, re-open each file in "Current state" and confirm the excerpts still match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (everything else depends on this)
- **Category**: dx / tests
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

The repo has a real 49-test backend suite, ESLint, and TypeScript — but no single command proves the system works. The root `package.json` has `"test": "echo \"Error: no test specified\" && exit 1"`, the frontend has no `typecheck` script, and the only verification recipes are scattered across per-feature spec quickstarts. Every other plan in this directory ends with "run the gates" — this plan creates them. It is the prerequisite for all risky changes (especially plan 013, the Next.js upgrade).

## Current state

- `package.json` (repo root) — tooling-only manifest (name `"6"`, deps: `@dietrichgebert/ponytail`, `rea-agents`); its `test` script intentionally fails.
- `frontend/package.json` — scripts: `dev`, `build`, `start`, `lint` only. TypeScript 5.4.5 is a devDependency but `tsc` is never invoked by any script.
- `backend/pytest.ini` — exists; pytest runs from `backend/` with the conda env `ai_bootcamp` (Python 3.12). Tests do NOT need Docker: `backend/tests/conftest.py` uses a `MockRedis` and `ASGITransport`, so the default suite runs anywhere Python deps are installed. One exception: `backend/tests/test_import_benchmark.py` has no `test_` functions (its `main()` is manual-only) — pytest ignores it.
- `backend/.env` must exist for the app to import (`pydantic-settings`); it does on this machine, with `ENVIRONMENT`, `DATABASE_URL`, `REDIS_URL` etc.
- `AGENTS.md` (repo root) — Persian doc explicitly scoped to REA tooling only (`AGENTS.md:1-3` says "این فایل فقط درباره‌ی استفاده از REA است"). It does NOT document the codebase's gates.
- Known-good gate baseline (verified at audit time): pytest **49/49 passed**, `npm run lint` exit 0, `npx tsc --noEmit` exit 0.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Backend tests (this machine) | `cd backend; $env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` | `49 passed` |
| Backend tests (generic, env activated) | `cd backend && python -m pytest -q` | all pass, exit 0 |
| Frontend lint | `cd frontend && npm run lint` | exit 0, no warnings |
| Frontend typecheck (after this plan) | `cd frontend && npm run typecheck` | exit 0 |
| Frontend build | `cd frontend && npm run build` | exit 0 |

(On Windows PowerShell, set `$env:PYTHONIOENCODING="utf-8"` before pytest — pytest output includes Persian strings.)

## Scope

**In scope** (the only files you should modify):
- `package.json` (root) — replace the failing `test` script
- `frontend/package.json` — add `typecheck` script
- `README.md` (create at repo root)
- `AGENTS.md` — append a short "Codebase conventions & gates" section (append only; do not touch the existing REA content)

**Out of scope** (do NOT touch):
- `backend/**`, `frontend/src/**` — no code changes in this plan
- `specs/**`, `docs/**` — the spec workflow docs are managed by `/speckit.*` commands
- Do NOT initialize git (that is the operator's separate decision)
- Do NOT add CI workflows yet (no remote exists; plan 022 covers config/deploy, CI needs git first)

## Git workflow

No git repository exists. Make changes directly on the working tree. If the operator has initialized git by the time you execute: create branch `advisor/001-verification-baseline`, one commit at the end, message `chore: add verification baseline (verify scripts + README conventions)`.

## Steps

### Step 1: Add `typecheck` to frontend scripts

In `frontend/package.json`, inside `"scripts"`, add:

```json
"typecheck": "tsc --noEmit",
```

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 2: Fix the root `test` script and add `verify`

In root `package.json`, replace `"scripts"` with:

```json
"scripts": {
  "rea": "rea",
  "test:backend": "cd backend && python -m pytest -q",
  "test:frontend": "cd frontend && npm run typecheck && npm run lint",
  "verify": "npm run test:backend && npm run test:frontend"
},
```

Note: `python` must resolve to the `ai_bootcamp` env on this machine (conda). Document that in the README (step 3). If `python` is not on PATH in your shell, running `npm run verify` on this machine may fail — that is acceptable; the canonical invocation is documented in README and each plan uses the explicit interpreter path.

**Verify**: `npm run test:frontend` in repo root → runs tsc + lint, exit 0. (Leave `test:backend` unverified if `python` isn't on PATH — see STOP conditions if it fails for a reason other than PATH.)

### Step 3: Create root `README.md`

Write a concise README (English or Persian — match the project's bilingual convention; headers in Persian are fine) with exactly these sections:

1. **Project**: Peyvand CRM — Persian sales CRM (Next.js 14 frontend, FastAPI backend, PostgreSQL, Redis + ARQ worker). Spec-driven repo: features live in `specs/<NNN-feature>/`.
2. **Layout**: one line each for `backend/` (FastAPI app in `app/`, tests in `tests/`, Alembic in `alembic/`), `frontend/` (Next.js App Router), `specs/`, `docs/`, `plans/`.
3. **Setup** (documented truthfully for this machine):
   - Python: conda env `ai_bootcamp` (Python 3.12) — `backend/requirements.txt`
   - Frontend: `cd frontend && npm install` (lockfile `frontend/package-lock.json` exists — use `npm ci` for reproducible installs)
   - Infra: `docker compose up -d postgres redis` (compose file at root; services: postgres :5432, redis :6379)
   - DB init: `cd backend && alembic upgrade head` then `python -m app.initial_data` (seed users; dev OTP bypass exists for seeded phones)
4. **Verification gates** (the canonical table):
   - Backend: `cd backend && python -m pytest -q` → 49+ passed
   - Frontend: `npm run typecheck` + `npm run lint` (both exit 0)
   - Or one command from root: `npm run verify`
5. **Known caveat**: `docker compose up -d` alone starts a backend whose database has no tables unless `alembic upgrade head` has run (fix tracked in plans/021).

### Step 4: Append conventions section to `AGENTS.md`

Append (do not modify existing content) a section titled `## کدبیس و گیتها (Codebase gates)` containing, in Persian or English:
- Tests live in `backend/tests/`; run with pytest from `backend/`; suite must stay green.
- Frontend gates: `npm run typecheck` and `npm run lint` from `frontend/`.
- Migrations: Alembic, `backend/alembic/versions/`; new migrations get sequential `00NN_` prefixes; always include a working `downgrade()`.
- Error messages user-facing are Persian (`detail="..."`); comments can be Persian or English.
- Datetime convention: store UTC-aware (`datetime.now(timezone.utc)`); see `backend/app/services/deal_service.py` `ensure_utc`.
- Point to `plans/README.md` for pending improvement work.

**Verify**: `Get-Content AGENTS.md -Tail 20` shows the new section and the REA content above it is unchanged.

## Test plan

No code tests — this plan is verified by the gate commands themselves. The full gate battery IS the test:

- `cd backend && python -m pytest -q` → all pass (49 baseline)
- `cd frontend && npm run typecheck` → exit 0
- `cd frontend && npm run lint` → exit 0

## Done criteria

- [ ] `frontend/package.json` contains `"typecheck": "tsc --noEmit"`; `npm run typecheck` exits 0
- [ ] Root `package.json` `test:frontend` script runs tsc+lint successfully; `test` no longer prints the failing echo
- [ ] `README.md` exists with all 5 sections; setup commands match reality
- [ ] `AGENTS.md` has the new section, original content untouched
- [ ] `plans/README.md` status row for 001 updated to DONE

## STOP conditions

Stop and report if:
- `npm run typecheck` exits non-zero — report the errors instead of fixing them here (type errors are pre-existing issues to triage separately; at audit time it was exit 0).
- pytest fails or the count differs wildly from 49 (± a few is fine — later plans may have added tests).
- `frontend/package.json` or root `package.json` structure differs materially from what's described.

## Maintenance notes

- Every later plan's "Done criteria" references these gates; keep them working.
- When git is initialized, add CI (GitHub Actions: pytest job + typecheck/lint job). Deferred because no remote exists.
- When the benchmark test (`test_import_benchmark.py`) gains a `test_` entrypoint (plan 010/014 area), it joins the default suite — revisit `verify`.
