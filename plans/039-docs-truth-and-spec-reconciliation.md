# Plan 039: Documentation Truth, Spec Reconciliation, and README Accuracy

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- README.md PLAN.md docs/00-STATE.md specs/018-autonomous-role-ai-assistant/`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: docs
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

The codebase has evolved through Specs 012 to 018 and Plans 001 to 033, but several core documentation files contain outdated claims:
1. `README.md:5` states `Next.js 14 (App Router)`, but the frontend runs Next.js 16 (`frontend/package.json`).
2. `README.md:26` claims `49+ passed` backend tests, whereas the test suite now contains 227+ tests.
3. `README.md:31-33` lists an obsolete caveat regarding missing tables on `docker compose up -d`, which was resolved by `backend/entrypoint.sh`.
4. `specs/018-autonomous-role-ai-assistant/tasks.md:41` and `spec.md:241` reference `0018_ai_chat_sessions.py` as the migration name, while the actual generated file in `backend/alembic/versions/` is `0006_ai_chat_sessions.py`.
5. `PLAN.md` and `docs/00-STATE.md` contain references to open questions that were ratified in later specs.

## Current state

- `README.md:5`:
  `Peyvand CRM — Persian sales CRM. Frontend: Next.js 14 (App Router)...`
- `README.md:26`:
  `| Backend tests | ... | 49+ passed |`
- `README.md:31-33`:
  `docker compose up -d alone starts a backend whose database has no tables...`
- `specs/018-autonomous-role-ai-assistant/tasks.md:41`:
  `- [X] T006 Create Alembic migration script backend/alembic/versions/0018_ai_chat_sessions.py...`

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Count tests | `cd backend && python -m pytest --collect-only -q` | 227+ tests collected |
| Git diff check | `git diff --stat README.md docs/00-STATE.md` | clean docs diff |

## Scope

**In scope**:
- `README.md`
- `PLAN.md`
- `docs/00-STATE.md`
- `specs/018-autonomous-role-ai-assistant/tasks.md`
- `specs/018-autonomous-role-ai-assistant/spec.md`

**Out of scope**:
- Modifying actual application code or test logic.

## Git workflow

- Branch: `advisor/039-docs-truth-pass`
- Commit message: `docs: reconcile readme, spec 018 migration references, and state documentation`

## Steps

### Step 1: Update README.md version and test statistics
In `README.md`:
1. Change `Next.js 14` to `Next.js 16` in line 5.
2. In the verification gates table, update the expected test count from `49+ passed` to `227+ passed (backend)` and add `88 passed (frontend Vitest)`.
3. Update or remove the known caveat in lines 31-33, clarifying that `backend/entrypoint.sh` automatically runs `alembic upgrade head` and data seeding.

### Step 2: Correct migration revision references in Spec 018
In `specs/018-autonomous-role-ai-assistant/tasks.md:41` and `spec.md:241`:
Replace references to `0018_ai_chat_sessions.py` with the actual file name `0006_ai_chat_sessions.py`.

### Step 3: Reconcile `PLAN.md` and `docs/00-STATE.md`
Review `docs/00-STATE.md` and `PLAN.md` to ensure:
- Completed specs 013-018 and plans 001-033 are noted consistently.
- Decided architectural choices (arq, SQLAlchemy 2 async, dual SMS providers, LangGraph ReAct assistant) are marked resolved.

**Verify**: `git diff README.md specs/018-autonomous-role-ai-assistant/tasks.md` accurately reflects code truth.

## Done criteria

- [ ] `README.md` references Next.js 16 and true test counts.
- [ ] Spec 018 files cite `0006_ai_chat_sessions.py`.
- [ ] No stale caveats in `README.md`.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- None.
