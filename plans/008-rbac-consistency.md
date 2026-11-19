# Plan 008: RBAC consistency — AI KPIs, owner transfer, activity links, account enumeration

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1 (security)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Four small authorization gaps found together: (1) a sales agent gets company-wide financial KPIs via `/ai/chat` while `/reporting/kpi` is manager-only — a side-channel around RBAC; (2) an agent who owns a customer/lead can transfer ownership via update payloads (breaking the round-robin model and every ownership-based access check); (3) `ActivityCreate` accepts arbitrary `customer_id`/`deal_id`/`lead_id` with no existence or visibility validation, letting agents attach activities to records they can't see; (4) the manager-only `/campaigns/preview-count` is actually open to any authenticated user, disclosing audience sizes.

## Current state

- `backend/app/ai/tools.py:50-69` — `get_kpi_tool(db)` aggregates company-wide won revenue + pipeline value; **no user parameter, no role check**. Called from `backend/app/ai/agent.py:27-33` for any authenticated caller whose message matches the stats intent. Contrast `backend/app/api/reporting.py:19` where KPI endpoints use `require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])`.
- `backend/app/ai/tools.py:24-31` — `search_leads_tool` already does role-scoping correctly (`if user_role_str == "sales_agent": query = query.where(Lead.assigned_to_id == current_user.id)`) — this is the in-file exemplar.
- Ownership-transfer gap — `backend/app/services/customer_service.py:189-207`:
  ```python
  update_data = payload.model_dump(exclude_unset=True)
  ...
  for field, value in update_data.items():
      setattr(customer, field, value)
  ```
  `CustomerUpdate` includes `owner_id` (`backend/app/schemas/customer.py:78`). The CREATE path gates it (`customer_service.py:104-113`: `owner_id = payload.owner_id if (payload.owner_id and current_user.role in [ADMIN, SALES_MANAGER])`), the UPDATE path does not. Same pattern: `LeadUpdate.assigned_to_id` (`schemas/lead.py:52`) applied unconditionally in `lead_service.py:216-218`.
- Activity link validation — `backend/app/api/activities.py:87-89` — `customer_id`/`deal_id`/`lead_id` from `ActivityCreate` persisted with no existence/ownership checks.
- Preview-count RBAC — `backend/app/api/campaigns.py:34-39` — `current_user: User = Depends(get_current_user)` (any authenticated user), while campaign create/launch use `require_role([ADMIN, SALES_MANAGER])`.
- RBAC helper — `backend/app/api/deps.py` has `require_role([...])` dependency factory; check_record_access exists for customer/deal/lead.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_rbac_consistency.py -q` | all pass |

## Scope

**In scope**:
- `backend/app/ai/tools.py` — role-scope `get_kpi_tool`
- `backend/app/ai/agent.py` — pass `user` to the KPI tool (adjust call site)
- `backend/app/services/customer_service.py` — gate `owner_id` in update
- `backend/app/services/lead_service.py` — gate `assigned_to_id` in update
- `backend/app/api/activities.py` — validate referenced IDs exist and are visible
- `backend/app/api/campaigns.py` — `require_role` on preview-count
- `backend/tests/test_rbac_consistency.py` (create)

**Out of scope** (do NOT touch):
- AI provider/LLM work (plans/020)
- `deps.py`'s `check_record_access` (correct as-is)
- Reporting endpoints (already gated)
- Frontend files (no UI change needed — dialogs already hide the fields from agents; verify only)

## Git workflow

No git repo. If git exists: branch `advisor/008-rbac-consistency`, one commit: `security: role-scope AI KPIs, gate ownership transfer, validate activity links, restrict preview-count`.

## Steps

### Step 1: Role-scope the AI KPI tool

In `backend/app/ai/tools.py`, change `get_kpi_tool` to accept the user and scope like `search_leads_tool` does:

```python
async def get_kpi_tool(db: AsyncSession, current_user: User) -> Dict[str, Any]:
    user_role_str = (
        current_user.role.value if isinstance(current_user.role, UserRole) else str(current_user.role)
    )
    if user_role_str == "sales_agent":
        return {
            "won_revenue": None,
            "pipeline_value": None,
            "currency": "تومان",
            "note": "گزارش مالی فقط برای مدیران قابل نمایش است.",
        }
    ...  # existing aggregate queries unchanged
```

(In `backend/app/ai/agent.py` intent-2 block (~:27-33), update the call to `get_kpi_tool(self.db, self.user)`.)

**Verify**: `python -c "from app.ai.tools import get_kpi_tool; print('ok')"` → ok; `grep -n "get_kpi_tool(self.db)" backend/app/ai/agent.py` → no matches.

### Step 2: Gate ownership fields in update paths

In `backend/app/services/customer_service.py` update method (~:189), after `update_data = payload.model_dump(exclude_unset=True)` add:

```python
    # Managers/admins may reassign ownership; agents may not transfer their own records (audit SEC-10)
    if "owner_id" in update_data and current_user.role not in (UserRole.ADMIN, UserRole.SALES_MANAGER):
        update_data.pop("owner_id")
        if update_data.get("owner_id") is None and "owner_id" in update_data:
            update_data.pop("owner_id")
```

Simplify: just

```python
    if "owner_id" in update_data and current_user.role not in (UserRole.ADMIN, UserRole.SALES_MANAGER):
        update_data.pop("owner_id")
```

(Verify `UserRole` is imported in the file — it is, per `customer_service.py:160` usage.)

Mirror in `backend/app/services/lead_service.py` update (~:216): pop `assigned_to_id` for non-managers. Check the file's own import of UserRole.

**Verify**: `grep -n "update_data.pop" backend/app/services/*.py` → 2 matches.

### Step 3: Validate activity links

In `backend/app/api/activities.py` create handler (~:87), before constructing the Activity, validate each provided ID: fetch the record, 404 if missing, and for agents require ownership (same convention as list endpoints: `owner_id == current_user.id` for customers / `assigned_to_id` for leads / `owner_id` for deals):

```python
    async def _validate_link(model, id_val, owner_attr: str):
        if id_val is None:
            return None
        res = await db.execute(select(model).where(model.id == id_val, model.deleted_at.is_(None)))
        rec = res.scalar_one_or_none()
        if not rec:
            raise HTTPException(status_code=404, detail="مورد پیوند شده یافت نشد.")
        if current_user.role == UserRole.SALES_AGENT:
            owner = getattr(rec, owner_attr)
            if owner != current_user.id:
                raise HTTPException(status_code=403, detail="دسترسی به این رکورد مجاز نیست.")
        return id_val

    customer_id = await _validate_link(Customer, payload.customer_id, "owner_id")
    deal_id = await _validate_link(Deal, payload.deal_id, "owner_id")
    lead_id = await _validate_link(Lead, payload.lead_id, "assigned_to_id")
```

(Adjust to the handler's actual construction; ensure `Customer`, `Deal`, `Lead`, `UserRole`, `select`, `HTTPException` are imported.)

**Verify**: `python -m pytest tests/ -q` → all pass (existing activity tests, if any, don't hit the new denials — none existed at audit time).

### Step 4: Restrict preview-count

In `backend/app/api/campaigns.py` `preview_audience_count` (~:34-39), change:

```python
    current_user: User = Depends(get_current_user),
```

to:

```python
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
```

**Verify**: `grep -n "preview" backend/app/api/campaigns.py | head -3` and confirm require_role on that route.

### Step 5: Tests

Create `backend/tests/test_rbac_consistency.py`:

```python
"""RBAC consistency regression tests (audit SEC-05/10)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock

import pytest

from app.ai.tools import get_kpi_tool
from app.models.user import User, UserRole


def _user(role: UserRole) -> User:
    u = User(full_name="t", phone="09360000000", role=role, is_active=True)
    u.id = uuid_mod.uuid4()
    return u


@pytest.mark.asyncio
async def test_kpi_tool_denies_agent():
    svc_db = AsyncMock()
    agent = _user(UserRole.SALES_AGENT)
    out = await get_kpi_tool(svc_db, agent)
    assert out["won_revenue"] is None          # no numbers for agents
    svc_db.execute.assert_not_called()          # no aggregate query ran


@pytest.mark.asyncio
async def test_kpi_tool_allows_manager():
    svc_db = AsyncMock()
    res = AsyncMock()
    res.scalar.return_value = 1000
    svc_db.execute.return_value = res
    mgr = _user(UserRole.SALES_MANAGER)
    out = await get_kpi_tool(svc_db, mgr)
    assert out["won_revenue"] == 1000.0
```

(If the manager query shape needs two execute calls, use `svc_db.execute = AsyncMock(side_effect=[res, res])` — adapt to the two aggregates in `get_kpi_tool`.)

**Verify**: `python -m pytest tests/test_rbac_consistency.py -q` → 2 passed; full suite green.

## Test plan

- Agent-KPI denial (no query runs, no numbers).
- Manager-KPI unchanged behavior.
- Ownership-gate and activity-link validation are thin, verified by inspection + the existing suite; httpx-level coverage lands with plan 010 fixtures.

## Done criteria

- [ ] `get_kpi_tool(db, user)` requires user; agents get a no-data response and zero queries run
- [ ] `owner_id` / `assigned_to_id` popped from update payloads for agents
- [ ] Activity create validates linked IDs (404/403 on foreign/invisible records)
- [ ] `/campaigns/preview-count` requires manager/admin
- [ ] `python -m pytest -q` all pass; `plans/README.md` row updated

## STOP conditions

- `get_kpi_tool` already takes a user (agent.py changed since audit).
- The update path uses a different mechanism than `model_dump` + setattr loop.
- Activity creation lives in a service (not the API handler) — apply the validation there instead and note it.

## Maintenance notes

- The KPI denial copy ("گزارش مالی فقط برای مدیران...") is shown in the AI drawer — acceptable UX for v1; plans/020 may scope personal KPIs to the agent instead (decide there).
- Activity validation adds 1-2 queries per activity create — acceptable at current traffic; batch-create would need rework.
- Reviewers: confirm the frontend never renders owner fields as editable for agents (it doesn't at audit time; the backend gate is defense-in-depth).
