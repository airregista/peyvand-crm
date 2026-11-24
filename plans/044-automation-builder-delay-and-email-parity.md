# Plan 044: Automation Builder Email Dispatch and Execution Delay Parity (DIR-03)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- frontend/src/components/automations/automation-form-dialog.tsx backend/app/services/automation_service.py backend/app/schemas/automation.py`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

The backend infrastructure already includes an ARQ worker with Redis queuing (`backend/app/workers/tasks.py`) and SMTP email dispatch (`backend/app/services/providers.py`), but the frontend automation builder (`frontend/src/components/automations/automation-form-dialog.tsx`) only exposes immediate task creation and stage change actions.
Sales administrators cannot set up delayed follow-up sequences (e.g. "If deal remains in New stage for 3 days, send follow-up email and create task"). Exposing email dispatch and execution delay controls in the UI dialogue achieves full feature parity with Didar and enterprise CRM workflow builders.

## Current state

- `backend/app/schemas/automation.py`:
  Action schemas currently lack explicit delay and email parameter validation.
- `backend/app/services/automation_service.py`:
  Executes actions immediately when an event occurs without deferring to the ARQ job queue when a delay is specified.
- `frontend/src/components/automations/automation-form-dialog.tsx`:
  Action type dropdown only lists `CREATE_TASK` and `CHANGE_STAGE`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Automation tests | `cd backend && python -m pytest tests/test_automations.py -v` | all pass |
| Frontend Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend Lint | `cd frontend && npm run lint` | exit 0 |

## Scope

**In scope**:
- `backend/app/schemas/automation.py`
- `backend/app/services/automation_service.py`
- `backend/app/workers/tasks.py`
- `frontend/src/components/automations/automation-form-dialog.tsx`
- `backend/tests/test_automations.py`

**Out of scope**:
- Complex visual drag-and-drop flowchart builders.

## Git workflow

- Branch: `advisor/044-automation-delay-email`
- Commit message: `feat(automations): expose delayed execution and email actions in automation builder`

## Steps

### Step 1: Update Automation action schema
In `backend/app/schemas/automation.py`:
Support `delay_minutes: Optional[int] = 0` and action type `SEND_EMAIL` with payload `{"to_email": str, "subject": str, "body": str}`.

**Verify**: Run pydantic schema validation tests.

### Step 2: Implement deferred ARQ execution in `automation_service.py`
In `backend/app/services/automation_service.py`:
When an automation rule matches and `action.delay_minutes > 0`:
Enqueue an ARQ background job with `_defer_by=timedelta(minutes=action.delay_minutes)`:
```python
if delay_minutes and delay_minutes > 0:
    arq_redis = await get_arq_redis_pool()
    await arq_redis.enqueue_job(
        "execute_automation_action",
        rule_id=str(rule.id),
        action_dict=action.model_dump(),
        entity_id=str(entity.id),
        _defer_by=timedelta(minutes=delay_minutes),
    )
```
If `delay_minutes == 0` or ARQ is not connected, execute immediately.

**Verify**: `cd backend && python -m pytest tests/test_automations.py -v` → all pass.

### Step 3: Add delay and email action controls in `automation-form-dialog.tsx`
In `frontend/src/components/automations/automation-form-dialog.tsx`:
1. Add `SEND_EMAIL` to action type options:
   `{ value: "SEND_EMAIL", label: "ارسال ایمیل خودکار" }`
2. Add input for `تاخیر در اجرا (به دقیقه)` (default 0).
3. If `SEND_EMAIL` is selected, display subject and body textarea fields.

**Verify**: `cd frontend && npm run typecheck && npm run lint` → 0 errors.

## Done criteria

- [ ] Automation action schema accepts `delay_minutes` and `SEND_EMAIL`.
- [ ] Non-zero delay schedules an ARQ job with `_defer_by`.
- [ ] Frontend form dialog allows configuring delay and email actions.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If Redis connection is absent during tests, ensure tests mock `enqueue_job`.
