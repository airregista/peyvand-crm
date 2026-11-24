# Plan 041: Service Layer Decomposition, Reporting Modularity, and Codebase Cleanup

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- backend/app/ai/tools.py backend/app/services/reporting_service.py backend/app/api/activities.py backend/app/api/trash.py frontend/src/lib/validations.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/036-data-integrity-trash-collision-and-migrations.md
- **Category**: tech-debt
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. `backend/app/ai/tools.py` is a 104-line legacy flat file created prior to Spec 018. It is completely shadowed by the `backend/app/ai/tools/` package directory and contains duplicate, out-of-date tool signatures.
2. `backend/app/services/reporting_service.py` has grown into a 1,063-line God object handling dashboard KPIs, deals input, sales overall, rotten cases, target tracking, and SSE event streaming in one monolithic file.
3. In `reporting_service.py:107-135`, `_generate_recent_months` iterates over Gregorian calendar months (`now.month = 1..12`) but assigns hardcoded Jalali names from `MONTH_LABELS = {1: "دی", 2: "بهمن", ...}`. This produces mismatched and unscientific calendar buckets.
4. Business logic in `backend/app/api/activities.py` (195 lines) and `backend/app/api/trash.py` (220 lines) lives directly in route handlers instead of encapsulated service classes.
5. In `frontend/src/lib/validations.ts:46-55`, landline phone formats (`021...`) are allowed by client validation, whereas backend schema strictly enforces mobile numbers (`09...`), leading to unexpected 422 errors on submit.

## Current state

- `backend/app/ai/tools.py`:
  Dead file shadowed by `backend/app/ai/tools/__init__.py`.
- `backend/app/services/reporting_service.py:107-120`:
  ```python
  MONTH_LABELS = {
      1: "دی",
      2: "بهمن",
      3: "اسفند",
      4: "فروردین",
      ...
  }
  ```
- `backend/app/api/activities.py:39-195`:
  Route handlers execute complex database queries, pagination, and RBAC logic inline.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Reporting tests | `cd backend && python -m pytest tests/test_reporting.py -v` | all pass |
| Activity tests | `cd backend && python -m pytest tests/test_activities.py -v` | all pass |
| Trash tests | `cd backend && python -m pytest tests/test_trash.py -v` | all pass |
| Full backend | `cd backend && python -m pytest -q` | all pass |

## Scope

**In scope**:
- Delete `backend/app/ai/tools.py`
- `backend/app/services/reporting_service.py`
- `backend/app/services/activity_service.py` (new)
- `backend/app/services/trash_service.py` (new)
- `backend/app/api/activities.py`
- `backend/app/api/trash.py`
- `frontend/src/lib/validations.ts`

**Out of scope**:
- Modifying frontend reporting charts or SVG rendering.

## Git workflow

- Branch: `advisor/041-service-layer-cleanup`
- Commit message: `refactor: delete legacy tools.py, decompose reporting service, and extract activity/trash services`

## Steps

### Step 1: Delete legacy shadowed `app/ai/tools.py`
Delete `backend/app/ai/tools.py`. Confirm that all imports in `app/ai/agent.py`, `app/ai/graph.py`, and `app/ai/registry.py` import cleanly from `app.ai.tools` (the modular package).

**Verify**: `cd backend && python -m pytest tests/test_ai_agent.py -v` → all pass.

### Step 2: Use `jdatetime` for reporting month intervals
In `backend/app/services/reporting_service.py:123-138`:
Replace static mapping with proper `jdatetime` conversion:
```python
import jdatetime

def _generate_recent_months(num_months: int = 6) -> List[tuple[str, str]]:
    jnow = jdatetime.datetime.now()
    months = []
    jy = jnow.year
    jm = jnow.month
    for _ in range(num_months):
        period = f"{jy:04d}-{jm:02d}"
        label = jdatetime.date(jy, jm, 1).strftime("%B")
        months.append((period, label))
        jm -= 1
        if jm == 0:
            jm = 12
            jy -= 1
    return months
```

**Verify**: `cd backend && python -m pytest tests/test_reporting.py -v` → all pass.

### Step 3: Extract `ActivityService` and `TrashService`
1. Create `backend/app/services/activity_service.py` encapsulating `list_activities`, `create_activity`, `update_activity`, and `soft_delete_activity` with RBAC checks. Refactor `backend/app/api/activities.py` to delegate to `ActivityService`.
2. Create `backend/app/services/trash_service.py` encapsulating `list_trash`, `restore_trash_item`, and `purge_trash_item`. Refactor `backend/app/api/trash.py` to delegate to `TrashService`.

**Verify**: `cd backend && python -m pytest tests/test_activities.py tests/test_trash.py -v` → all pass.

### Step 4: Align phone validation schema
In `frontend/src/lib/validations.ts:46-55`:
Ensure customer/lead phone validation accepts valid Iranian mobile numbers (`09...`) matching backend `app/schemas/common.py`.

**Verify**: `cd frontend && npm run test` → all pass.

## Done criteria

- [ ] `backend/app/ai/tools.py` is deleted.
- [ ] Reporting month labels derive from `jdatetime`.
- [ ] Activities and trash operations are encapsulated in service classes.
- [ ] All backend and frontend test suites pass.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If `jdatetime` is not in `requirements.txt`, verify it is present in constraints (it is already installed).
