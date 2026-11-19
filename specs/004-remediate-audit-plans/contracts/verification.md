# Contract: Standard Verification Routine (Feature 004)

This is the only interface this feature defines — the one routine every plan executor (and evaluator) uses before/after every change (FR-001/FR-002, SC-003). It is **created by Plan 001**; until then the same commands run manually from `backend/`/`frontend/`.

## Pre/post gate battery (per plan execution)

```powershell
# Backend (this machine — conda env, UTF-8 for Persian output)
cd backend
$env:PYTHONIOENCODING="utf-8"
& "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q
# expected: all pass, exit 0 (baseline 49)

# Frontend
cd frontend
npm run typecheck   # after Plan 001 lands; until then: npx tsc --noEmit
npm run lint        # expected: exit 0

# One command from repo root (after Plan 001):
npm run verify
```

## Contract rules

| # | Rule |
|---|---|
| 1 | Every plan runs the full battery **immediately before** starting and **immediately after** finishing; a plan never lands on a red baseline (SC-003). |
| 2 | pytest count may grow across plans (new tests); failures are always a STOP, never "expected". |
| 3 | DB-backed tests (post-Plan 010) skip with an explicit reason when containers are down — a skip is not a failure. |
| 4 | Non-zero exit on a pre-flight gate = drift or regression: report, don't fix mid-plan. |
| 5 | Commit identity is the repo-local `air.regista <air.regista@gmail.com>`; one commit per plan, message per the plan's own convention. |

## Failure semantics

| Situation | Action |
|---|---|
| Gate red before start | Do not start; check drift (plan's "Current state" excerpts) |
| Gate red after finish | Revert the plan's commit; diagnose as BLOCKED |
| npm audit drift (Plan 013 only) | Re-run audit; re-evaluate target version as part of drift check |
