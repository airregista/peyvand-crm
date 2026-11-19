# Plan 007: Campaign state machine — idempotent dispatch, launch guard, honest recipient counts

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the three files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED (touches the money-adjacent send path; no real gateway yet so blast radius is bounded — sandbox is print+sleep)
- **Depends on**: none (plan 010's DB tests will deepen coverage later; characterization tests here are unit-level)
- **Category**: bug
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

The campaign feature has a broken state machine: (1) the launch endpoint enqueues the ARQ job *before* committing `status=SENDING`, so the worker can mark the campaign COMPLETED and the API's later commit flips it back to SENDING — stuck forever; (2) launching a completed campaign re-dispatches it (duplicate sends once a real gateway exists); (3) the worker fakes success (`sent_count = total_recipients` after one sleep) with no FAILED transition and no per-recipient logs; (4) `target_filter` is stored but never read, so a campaign targeted at "leads" counts all customers. Plans/012 wires the real gateway on top; this plan makes the machinery correct first.

## Current state

- `backend/app/api/campaigns.py`:
  - `:55-67` `preview_audience_count` — branches on `target_type` query param (customers vs leads) and counts non-deleted rows. This IS the filter logic to reuse.
  - `:69-91` `create_campaign` — always counts ALL customers, ignoring `payload.target_filter` (stored JSONB):
    ```python
    cust_cnt = (
        await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))
    ).scalar() or 0
    ```
  - `:93-112` `launch_campaign` — order of operations bug:
    ```python
    await arq_redis.enqueue_job("dispatch_campaign_batch", str(campaign.id))
    await arq_redis.aclose()
    ...
    campaign.status = CampaignStatus.SENDING
    await db.commit()          # ← worker may have already finished and committed COMPLETED before this
    ```
    No check that `campaign.status == DRAFT` before launching.
- `backend/app/workers/tasks.py:20-39` `dispatch_campaign_batch` — sets SENDING → sleeps → `sent_count = total_recipients` → COMPLETED. No status guard, no try/except, no FAILED.
- `backend/app/models/campaign.py` — `CampaignStatus` enum has `DRAFT, QUEUED, SENDING, COMPLETED, FAILED` (QUEUED and FAILED defined but never used); `CampaignLog` model exists with `provider_message_id`/`error_message` columns (plans/012 fills them).
- Frontend badge bug: `frontend/src/app/(dashboard)/campaigns/page.tsx:187-192` shows "ارسال موفق (n)" for every non-draft status including `failed`/`sending`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_campaign_state_machine.py -q` | all pass |

## Scope

**In scope**:
- `backend/app/api/campaigns.py` — launch guard, enqueue order, target_filter-aware count
- `backend/app/workers/tasks.py` — idempotent dispatch with FAILED transition
- `frontend/src/app/(dashboard)/campaigns/page.tsx` — status badge map only
- `backend/tests/test_campaign_state_machine.py` (create)

**Out of scope** (do NOT touch):
- Real SMS/email delivery — plans/012
- Per-recipient CampaignLog writes — plans/012 (here the count semantics change, but no log rows yet)
- `scheduled_at`/ARQ deferred jobs — direction work, not here
- `preview-count` endpoint behavior (already correct)

## Git workflow

No git repo. If git exists: branch `advisor/007-campaign-state-machine`, one commit: `fix: campaign dispatch idempotency, launch guard, honest recipient counts`.

## Steps

### Step 1: Fix the launch sequence (guard + enqueue after commit)

In `launch_campaign` (campaigns.py:93-112):

1. After fetching the campaign, add the guard:

```python
    if campaign.status != CampaignStatus.DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="فقط کمپین‌های پیش‌نویس قابل ارسال هستند.",
        )
```

2. Commit the SENDING status BEFORE enqueueing (the worker's own guard in Step 2 tolerates both orders, but this ordering removes the race window):

```python
    campaign.status = CampaignStatus.SENDING
    await db.commit()

    try:
        arq_redis = await create_pool(RedisSettings.from_dsn(settings.REDIS_URL))
        await arq_redis.enqueue_job("dispatch_campaign_batch", str(campaign.id))
        await arq_redis.aclose()
    except Exception as exc:
        logger.warning("Campaign %s launch failed (queue unreachable): %s", campaign_id, exc)
        campaign.status = CampaignStatus.DRAFT
        await db.commit()
        await db.refresh(campaign)
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="...")  # keep existing Persian message
```

(Keep the existing Persian 503 detail string exactly — it is a documented contract, Contracts §6.1.)

**Verify**: `python -m pytest tests/ -q` → all pass (existing suite has no campaign launch tests; compile-level check via import).

### Step 2: Idempotent worker with FAILED transition

Rewrite `dispatch_campaign_batch` in `backend/app/workers/tasks.py`:

```python
async def dispatch_campaign_batch(ctx: Dict[str, Any], campaign_id_str: str) -> Dict[str, Any]:
    print(f"[ARQ Worker] Processing Campaign dispatch batch for ID: {campaign_id_str}")
    import uuid as uuid_mod
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.campaign import Campaign, CampaignStatus

    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(Campaign).where(Campaign.id == uuid_mod.UUID(campaign_id_str))
        )
        campaign = res.scalar_one_or_none()
        if not campaign:
            return {"status": "skipped", "reason": "campaign not found"}
        # Idempotency guard: retries of a finished dispatch must not re-run (audit CORRECTNESS-03)
        if campaign.status in (CampaignStatus.COMPLETED, CampaignStatus.FAILED):
            return {"status": "skipped", "reason": f"already {campaign.status.value}"}

        campaign.status = CampaignStatus.SENDING
        await db.commit()

        try:
            # Sandbox delivery simulation (real gateway lands in plans/012)
            await asyncio.sleep(0.5)
            campaign.sent_count = campaign.total_recipients
            campaign.status = CampaignStatus.COMPLETED
            await db.commit()
        except Exception as exc:
            await db.rollback()
            # Re-read inside a fresh transaction; set FAILED so ops can see it
            res2 = await db.execute(
                select(Campaign).where(Campaign.id == uuid_mod.UUID(campaign_id_str))
            )
            c2 = res2.scalar_one_or_none()
            if c2:
                c2.status = CampaignStatus.FAILED
                await db.commit()
            print(f"[ARQ Worker] Campaign {campaign_id_str} dispatch FAILED: {exc}")
            return {"status": "failed", "campaign_id": campaign_id_str}

    print(f"[ARQ Worker] Campaign {campaign_id_str} dispatch completed successfully.")
    return {"status": "completed", "campaign_id": campaign_id_str}
```

**Verify**: `python -c "from app.workers.tasks import dispatch_campaign_batch; print('ok')"` from `backend/` → ok.

### Step 3: Honest recipient counts honoring target_filter

In `create_campaign` (campaigns.py:69-91), replace the unconditional customers count with filter-aware counting, mirroring `preview_audience_count`:

```python
    # Honor target_filter.target_type like preview-count does (audit CORRECTNESS-04)
    target_type = "customers"
    if isinstance(payload.target_filter, dict):
        target_type = payload.target_filter.get("target_type", "customers")

    if target_type == "leads":
        cust_cnt = (
            await db.execute(select(func.count(Lead.id)).where(Lead.deleted_at.is_(None)))
        ).scalar() or 0
    else:
        cust_cnt = (
            await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))
        ).scalar() or 0
```

(Add the `Lead` import if missing — check the file's imports.) The worker's `sent_count = total_recipients` then stays honest for the sandbox. When plans/012 adds real dispatch, it must apply the same filter to build the recipient list — noted in Maintenance.

**Verify**: `python -m pytest tests/ -q` → all pass.

### Step 4: Fix the frontend status badge

In `frontend/src/app/(dashboard)/campaigns/page.tsx` (~:187-192) the badge logic renders "ارسال موفق (n)" for all non-draft statuses. Replace with a status map:

```tsx
const statusBadge: Record<string, { label: string; className: string }> = {
  draft: { label: "پیش‌نویس", className: "bg-muted text-muted-foreground" },
  queued: { label: "در صف ارسال", className: "bg-secondary text-secondary-foreground" },
  sending: { label: "در حال ارسال...", className: "bg-primary/10 text-primary" },
  completed: { label: `ارسال موفق (${campaign.sent_count})`, className: "bg-emerald-500/10 text-emerald-600" },
  failed: { label: "ارسال ناموفق", className: "bg-destructive/10 text-destructive" },
};
```

(Adapt to the file's actual Badge/className conventions — inspect surrounding badges; use existing tailwind tokens like `bg-emerald-500/10` if already present in the file, else use `bg-green-500/10 text-green-600`. Match whatever pattern the file already uses for colored badges.)

**Verify**: `cd frontend && npm run typecheck` → exit 0; `npm run lint` → exit 0.

### Step 5: Characterization tests

Create `backend/tests/test_campaign_state_machine.py` — unit tests over the worker function using monkeypatched DB state, plus schema-level assertions:

```python
"""Campaign dispatch idempotency + launch guard (audit CORRECTNESS-03/04)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models.campaign import Campaign, CampaignStatus


def _mk_campaign(status: CampaignStatus, total: int = 10) -> Campaign:
    c = Campaign(
        title="t", channel="sms", template_content="x",
        status=status, total_recipients=total, sent_count=0,
        author_id=uuid_mod.uuid4(),
    )
    c.id = uuid_mod.uuid4()
    return c


@pytest.mark.asyncio
async def test_worker_skips_completed_campaign():
    """Re-dispatch of a COMPLETED campaign must be a no-op (no re-send)."""
    from app.workers import tasks

    campaign = _mk_campaign(CampaignStatus.COMPLETED)

    class FakeResult:
        def scalar_one_or_none(self):
            return campaign

    class FakeDB:
        async def execute(self, q):
            return FakeResult()
        async def commit(self): ...
        async def rollback(self): ...

    # Patch AsyncSessionLocal used inside tasks module
    with patch("app.core.database.AsyncSessionLocal", return_value=FakeDB()):
        result = await tasks.dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "skipped"
    assert campaign.sent_count == 0  # never re-counted


@pytest.mark.asyncio
async def test_worker_marks_failed_on_error():
    from app.workers import tasks

    campaign = _mk_campaign(CampaignStatus.SENDING)

    class FakeResult:
        def scalar_one_or_none(self):
            return campaign

    class FlakyDB:
        calls = 0
        async def execute(self, q):
            self.calls += 1
            return FakeResult()
        async def commit(self):
            if self.calls == 2:  # second commit (COMPLETED) blows up
                raise RuntimeError("db gone")
        async def rollback(self): ...

    db = FlakyDB()
    with patch("app.core.database.AsyncSessionLocal", return_value=db):
        result = await tasks.dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "failed"
    assert campaign.status == CampaignStatus.FAILED


def test_campaign_status_enum_has_failed_and_queued():
    assert CampaignStatus.FAILED is not None
    assert CampaignStatus.QUEUED is not None
```

Note: the exact patch target (`app.core.database.AsyncSessionLocal` vs a symbol imported inside the function) depends on how Step 2 imports — the rewrite imports inside the function from `app.core.database`, so patching `app.core.database.AsyncSessionLocal` is correct. If patching fails because the import inside the function binds differently, refactor Step 2 to a module-level import and patch `app.workers.tasks.AsyncSessionLocal` instead — choose ONE and keep test+code consistent.

**Verify**: `python -m pytest tests/test_campaign_state_machine.py -q` → 3 passed. Full: `python -m pytest -q` → all pass.

## Test plan

- `test_worker_skips_completed_campaign` — pins the re-send bug.
- `test_worker_marks_failed_on_error` — pins the FAILED transition.
- Enum sanity test — FAILED/QUEUED exist.
- Launch-guard (409) and target_filter counting are endpoint logic; full httpx coverage lands with plan 010's DB fixtures — the logic is small and mirrored from the already-correct preview-count.

## Done criteria

- [ ] `launch_campaign` returns 409 for non-DRAFT campaigns; commits SENDING before enqueue
- [ ] Worker skips COMPLETED/FAILED campaigns (idempotent) and sets FAILED on error
- [ ] `create_campaign` counts leads when `target_filter.target_type == "leads"`
- [ ] Frontend badge map distinguishes draft/queued/sending/completed/failed
- [ ] `python -m pytest -q` all pass; typecheck+lint exit 0
- [ ] `plans/README.md` row updated

## STOP conditions

- `campaigns.py` structure differs (e.g. launch already guarded).
- The mock-based worker tests fail due to patch-target mismatch after two reasonable attempts — report rather than restructure production code beyond the plan.
- Frontend file's badge markup is entirely different from described (report the actual shape).

## Maintenance notes

- plans/012 (real gateway) builds directly on this: its per-recipient loop replaces the sleep, applies `target_filter` to build the recipient list, and writes `CampaignLog` rows. Keep the FAILED/skip semantics stable.
- The 503-revert Persian message is a documented contract (spec Contracts §6.1) — do not change its wording.
- Reviewers: check the two unsynchronized writes (API SENDING commit vs worker transitions) cannot interleave badly now that SENDING commits before enqueue and the worker skips terminal states.
