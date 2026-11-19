# Plan 002: Fix deal stage transitions resetting WON/LOST status to OPEN

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below and confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (plan 001 recommended first so you can prove green before/after)
- **Category**: bug
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Dragging a deal card to another column on the pipeline kanban silently reopens WON and LOST deals. The stage-transition payload schema defaults `status` to `OPEN` instead of `None`, so every transition overwrites the deal's status. Won-revenue KPIs (`/reporting/kpi`) and win-rate change whenever a manager tidies the board. One-character-class fix.

## Current state

- `backend/app/schemas/deal.py` — Pydantic request schemas:
  ```python
  # deal.py:50-54
  class DealStageTransition(BaseModel):
      stage_id: uuid.UUID
      status: Optional[DealStatus] = DealStatus.OPEN   # ← BUG: default is truthy, never None
      lost_reason_category: Optional[str] = None
      lost_reason_notes: Optional[str] = None
  ```
- `backend/app/services/deal_service.py:246-248` — the service guards correctly, but the guard never fires:
  ```python
  deal.stage_id = payload.stage_id
  if payload.status:
      deal.status = payload.status
  ```
- `backend/app/schemas/deal.py:38-43` — `DealUpdate` (used by PATCH /deals/{id}) already does it right: `status: Optional[DealStatus] = None`. Match that pattern.
- Frontend callers send `{stage_id}` only: `frontend/src/app/(dashboard)/pipeline/page.tsx:63-68` (kanban drag) — no caller relies on the implicit OPEN default.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` (this machine: `& "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` with `$env:PYTHONIOENCODING="utf-8"`) | all pass |
| Typecheck (frontend, unchanged) | `cd frontend && npm run typecheck` | exit 0 |

## Scope

**In scope**:
- `backend/app/schemas/deal.py` — one line
- `backend/tests/test_deal_stage_transition.py` (create)

**Out of scope** (do NOT touch):
- `backend/app/services/deal_service.py` — the `if payload.status:` guard is correct once the schema stops defaulting
- `DealUpdate` (line 38) — already correct
- Frontend files — no caller uses the default
- Do not "improve" lost_reason handling

## Git workflow

No git repo. If git exists by execution time: branch `advisor/002-deal-stage-status`, one commit: `fix: deal stage transition no longer resets WON/LOST status to OPEN`.

## Steps

### Step 1: Change the schema default

In `backend/app/schemas/deal.py`, change `DealStageTransition.status` from:

```python
status: Optional[DealStatus] = DealStatus.OPEN
```

to:

```python
status: Optional[DealStatus] = None
```

**Verify**: `python -c "from app.schemas.deal import DealStageTransition; s = DealStageTransition(stage_id='00000000-0000-0000-0000-000000000000'); print(s.status)"` run from `backend/` → prints `None`.

### Step 2: Add a regression test

Create `backend/tests/test_deal_stage_transition.py`:

```python
"""Regression: stage transition must not reset WON/LOST status (audit CORRECTNESS-01)."""
from uuid import uuid4

from app.schemas.deal import DealStageTransition


def test_transition_payload_defaults_to_none_status():
    payload = DealStageTransition(stage_id=uuid4())
    assert payload.status is None


def test_transition_payload_accepts_explicit_status():
    from app.models.deal import DealStatus
    payload = DealStageTransition(stage_id=uuid4(), status=DealStatus.WON)
    assert payload.status == DealStatus.WON
```

Model the file's style after existing schema-level tests in `backend/tests/` (plain pytest functions, no async needed here).

**Verify**: `python -m pytest tests/test_deal_stage_transition.py -q` → `2 passed`.

### Step 3: Run the full suite

**Verify**: `python -m pytest -q` from `backend/` → all pass, including the 2 new tests (51 total expected).

## Test plan

- `test_transition_payload_defaults_to_none_status` — pins the bug fix (was: `DealStatus.OPEN`).
- `test_transition_payload_accepts_explicit_status` — the transition endpoint can still force a status explicitly (used by the lost/won dialogs).
- DB-level end-to-end (transition a WON deal, assert status stays `won`) is deferred to plan 010's DB fixtures — the schema default was the only defect; the service guard is verified by inspection here.

## Done criteria

- [ ] `DealStageTransition.status` default is `None`
- [ ] `python -m pytest -q` from `backend/` exits 0 with ≥51 tests passing
- [ ] `grep -n "DealStatus.OPEN" backend/app/schemas/deal.py` shows no default assignment on line ~52
- [ ] No files outside the in-scope list modified
- [ ] `plans/README.md` status row for 002 updated

## STOP conditions

- `deal_service.py` transition code no longer reads `if payload.status:` (someone restructured the guard) — report; the fix may need to move there instead.
- Any existing test asserts the OPEN default (none did at audit time).

## Maintenance notes

- Reviewers should confirm no frontend dialog relied on the implicit OPEN (none found: pipeline drag sends `{stage_id}` only; the win/loss dialog sends explicit status).
- The "convert lead → deal" path calls `get_or_create_default_pipeline` then creates deals with explicit status — unaffected.
