# Plan 003: Make automation rules built from the UI actually execute

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below and confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

The automation builder (the only UI for the automation module) creates rules with trigger names like `lead.created`, but the engine only ever fires `on_lead_created` / `on_deal_created` / `on_deal_stage_changed`. Result: every rule a manager defines silently never runs, while `execution_count` increments on the four engine-internal events. Additionally the UI offers `create_task` and `notify_manager` actions that the engine does not implement, yet reports them as "executed". This is the flagship automation feature being dead on arrival from its own UI.

## Current state

Events the engine fires (exact strings, `execute_event` matches rules by equality on `event_trigger`):
- `backend/app/services/lead_service.py:188` — `execute_event("on_lead_created", ...)`
- `backend/app/services/deal_service.py:222,268,310` — `execute_event("on_deal_created", ...)` and `execute_event("on_deal_stage_changed", ...)` ×2

What the UI creates:
- `frontend/src/app/(dashboard)/automations/page.tsx:260-262` — `<option value="lead.created">`, `<option value="deal.stage_changed">`, `<option value="customer.created">`
- `automations/page.tsx:298-299` — actions `<option value="create_task">`, `<option value="notify_manager">`

What the engine implements:
- `backend/app/services/automation_service.py:75-89` — `_run_actions` handles only `send_sms` and `send_email`; any other `action_type` falls through both branches, no `else`, and `executed.append(action_type)` still runs → reported as executed.

Schema validation:
- `backend/app/schemas/automation.py:9` — `event_trigger: str = Field(...)` — free string, no enum validation.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Frontend typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend lint | `cd frontend && npm run lint` | exit 0 |

## Scope

**In scope**:
- `backend/app/services/automation_service.py` — add an event-trigger constant list + `else` branch for unimplemented actions
- `backend/app/schemas/automation.py` — validate `event_trigger` against the known set
- `frontend/src/app/(dashboard)/automations/page.tsx` — fix option values; remove unimplemented action options
- `backend/tests/test_automation_trigger_names.py` (create)

**Out of scope** (do NOT touch):
- Do NOT implement `create_task`/`notify_manager` actions (direction work, tracked separately in plans/020) — just stop advertising them
- Do NOT add new events (customer events are plans/020's job) — align the UI to what exists
- `lead_service.py` / `deal_service.py` fire sites — the `on_*` names are correct and already used

## Git workflow

No git repo. If git exists: branch `advisor/003-automation-trigger-alignment`, one commit: `fix: automation UI trigger names match engine events; hide unimplemented actions`.

## Steps

### Step 1: Define the canonical event set in the backend

At the top of `backend/app/services/automation_service.py`, add:

```python
# Exact strings fired by services (lead_service.py:188, deal_service.py:222/268/310).
# Frontend automation builder must use these values; schema validates against them.
AUTOMATION_EVENTS = [
    "on_lead_created",
    "on_deal_created",
    "on_deal_stage_changed",
]
```

**Verify**: `python -c "from app.services.automation_service import AUTOMATION_EVENTS; print(AUTOMATION_EVENTS)"` from `backend/` → prints the 3 names.

### Step 2: Validate the trigger at the schema boundary

In `backend/app/schemas/automation.py`, change `event_trigger: str = Field(...)` to validate membership. Simplest robust form (avoids import cycles — schemas must not import services):

```python
ALLOWED_AUTOMATION_EVENTS = [
    "on_lead_created", "on_deal_created", "on_deal_stage_changed",
]

event_trigger: str = Field(..., description="رویداد ماشه‌سازی (on_lead_created | on_deal_created | on_deal_stage_changed)")
```

and add a model validator on both create and update schemas:

```python
@field_validator("event_trigger")
@classmethod
def trigger_must_be_known(cls, v: str | None) -> str | None:
    if v is not None and v not in ALLOWED_AUTOMATION_EVENTS:
        raise ValueError(f"رویداد ناشناخته است؛ مقادیر مجاز: {', '.join(ALLOWED_AUTOMATION_EVENTS)}")
    return v
```

(Use `pydantic.field_validator`; update schema has `Optional[str] = None` so the `None` pass-through matters. Persian error text matches repo convention — see `backend/app/api/customers.py` for exemplar style.)

**Verify**: `python -c "from app.schemas.automation import AutomationRuleCreate; AutomationRuleCreate(name='x', event_trigger='lead.created', actions=[])"` → raises ValidationError; same call with `event_trigger='on_lead_created'` succeeds.

### Step 3: Fix the frontend option values

In `frontend/src/app/(dashboard)/automations/page.tsx`:
1. Change `<option value="lead.created">` → `<option value="on_lead_created">`
2. Change `<option value="deal.stage_changed">` → `<option value="on_deal_stage_changed">`
3. Remove the `<option value="customer.created">` line entirely (no such event exists yet — plans/020 adds it)
4. Remove `<option value="create_task">` and `<option value="notify_manager">` (unimplemented)
5. Update the corresponding label-map object keys at `automations/page.tsx:93-97` (`"lead.created": ...` → `"on_lead_created": ...`, etc.) and remove entries for removed options. Also fix `useState("lead.created")` at line 39 → `useState("on_lead_created")`.
6. Keep the existing action options `send_sms` / `send_email` (whatever they are labeled at lines ~101-102 / 295-296 — check the actual values in the file; if the actions list has no send_sms/send_email options visible, report as a STOP).

**Verify**: `cd frontend && npm run typecheck` → exit 0; `npm run lint` → exit 0.

### Step 4: Guard the engine against silently "executing" unknown actions

In `automation_service.py` `_run_actions`, add an `else` branch so unknown actions are not appended to `executed`:

```python
                else:
                    # Action types not implemented yet must not be reported as executed
                    print(f"[Automation] Unsupported action type skipped: {action_type}")
                await arq_redis.aclose()
                if action_type in ("send_sms", "send_email"):
                    executed.append(action_type)
```

(Adjust placement so `aclose()` still always runs inside the `try`. Keep the existing except boundary untouched.)

**Verify**: `python -m pytest tests/test_automations_triggers.py -q` → passes (existing tests unaffected).

### Step 5: Regression tests

Create `backend/tests/test_automation_trigger_names.py`:

```python
"""Automation triggers created by the UI must match engine-fired events (audit CORRECTNESS-07/TECH-02)."""
import pytest
from pydantic import ValidationError

from app.schemas.automation import AutomationRuleCreate, ALLOWED_AUTOMATION_EVENTS


def test_ui_style_trigger_rejected():
    with pytest.raises(ValidationError):
        AutomationRuleCreate(name="r", event_trigger="lead.created", actions=[])


def test_engine_style_trigger_accepted():
    rule = AutomationRuleCreate(name="r", event_trigger="on_lead_created", actions=[])
    assert rule.event_trigger == "on_lead_created"


def test_all_allowed_events_have_fire_sites():
    # Each allowed event must actually be fired somewhere in services
    import subprocess  # noqa: S603 - read-only grep of own source
    src = ""
    for p in ["app/services/lead_service.py", "app/services/deal_service.py"]:
        with open(p, encoding="utf-8") as f:
            src += f.read()
    for ev in ALLOWED_AUTOMATION_EVENTS:
        assert f'"{ev}"' in src, f"event {ev} allowed by schema but never fired"
```

**Verify**: `python -m pytest tests/test_automation_trigger_names.py -q` → 3 passed. Full suite: `python -m pytest -q` → all pass.

## Test plan

- Schema rejection of unknown triggers (the exact UI bug).
- Acceptance of canonical triggers.
- Cross-check that every schema-allowed event has a real fire site (prevents future schema/event drift).
- Existing `test_automations_triggers.py` must remain green.

## Done criteria

- [ ] `AUTOMATION_EVENTS`/`ALLOWED_AUTOMATION_EVENTS` contains exactly the 3 fired events
- [ ] `AutomationRuleCreate(name='x', event_trigger='lead.created')` raises ValidationError
- [ ] Frontend options use `on_*` values; `customer.created`/`create_task`/`notify_manager` options removed
- [ ] `_run_actions` no longer appends unsupported action types to `executed`
- [ ] `python -m pytest -q` all pass; `npm run typecheck` + `lint` exit 0
- [ ] `plans/README.md` status row for 003 updated

## STOP conditions

- The actual frontend action option values differ from what's described (e.g. actions already use different strings than `create_task`) — report what you found instead of guessing.
- `automation_service.py` structure differs materially from the excerpt (e.g. no try/except boundary).
- Pydantic version rejects `field_validator` usage pattern (repo uses Pydantic v2 — `pydantic>=2.7` — so it should work).

## Maintenance notes

- When plans/020 adds `on_customer_created` etc., update BOTH the constants and the frontend options in the same change — this plan's test enforces the pairing.
- The `execution_count` increments only when actions actually dispatch; a rule with zero actions still counts as executed (existing behavior, unchanged).
- Reviewers: check that removing UI options doesn't orphan saved rules in the DB with old `lead.created` values — existing rules with unknown triggers will now fail validation on update; note in PR if data cleanup is needed.
