# Plan 018: Backend performance — slim board payload, shared ARQ pool, Redis KPI cache, list indexes

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED (board slimming changes a response shape consumed by frontend — the frontend reads only `customer.name`, verified; indexes are additive)
- **Depends on**: none (plan 010's query tests help; not required)
- **Category**: perf
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Four measured-or-verified costs on hot paths: (1) `/deals/board` serializes up to 500 deals × each customer's ENTIRE interaction timeline (free-text details included) while the UI reads only `deal.customer?.name` — and the dashboard fetches the same endpoint under a second query key; (2) every lead create / deal transition / campaign launch builds and closes a fresh Redis/ARQ TCP+AUTH connection; (3) manager KPIs run 6-9 full aggregate scans per request with Redis sitting idle in the stack; (4) every list endpoint sorts `created_at DESC` filtered `deleted_at IS NULL` with no matching index (verified against 0001's index list).

## Current state

1. Board over-serialization — `backend/app/services/deal_service.py:125-131`:
   ```python
   # eager-load customer + its nested company/interactions - DealResponse
   # serializes the full CustomerResponse graph (selectinload avoids N+1)
   .options(
       selectinload(Deal.customer).selectinload(Customer.company),
       selectinload(Deal.customer).selectinload(Customer.interactions),
       selectinload(Deal.owner),
   )
   ```
   `backend/app/schemas/deal.py:72` — `DealResponse.customer: Optional[CustomerResponse]`; `schemas/customer.py:116` — `CustomerResponse.interactions: List[CustomerTimelineResponse]` embeds full `detail` text. Frontend consumers: `frontend/src/app/(dashboard)/pipeline/page.tsx:276` and `components/deals/deal-sheet.tsx:94` read ONLY `deal.customer?.name`. Board capped at 500 (`deal_service.py:132`).
2. Duplicate dashboard fetch — `frontend/src/app/(dashboard)/dashboard/page.tsx:31-34` key `["pipeline-board-quick"]` vs `pipeline/page.tsx:52-55` key `["pipeline-board"]` (plan 006 Step 3 already unifies this — verify; if done, skip that part).
3. Per-action ARQ pool — `backend/app/services/automation_service.py:67-88` (`create_pool(...)` + `aclose()` per action) and `backend/app/api/campaigns.py:89-97` (per launch). Contrast `backend/app/core/redis.py` which holds a shared pool for the main Redis.
4. Uncached KPIs — `backend/app/services/reporting_service.py:17-74` (`get_manager_kpis`: 6 sequential aggregates), `:76-148` (leaderboard: 3 more); `backend/app/api/reporting.py:17-30` no cache; duplicate uncached aggregates in `backend/app/ai/tools.py:50-69`.
5. Missing indexes — `backend/alembic/versions/0001_initial_schema.py`: customers indexes (:171-175: company_id, email, name, owner_id, phone — no created_at), deals (:218-223: no updated_at/last_activity_at), leads (:247-253: no created_at), activities (:276-282). Hot patterns: `customer_service.py:69` / `lead_service.py:102` / `deals.py:44` order_by created_at desc + deleted_at filter; board's `updated_at >= now-30d` (`deal_service.py:122`); rotten poll `last_activity_at.asc()` (`notifications.py:66`).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Migrations | `cd backend && alembic upgrade head` | exit 0 |
| Frontend gates | `cd frontend && npm run typecheck && npm run lint` | exit 0 |
| Perf spot (optional) | re-run `python tests/test_import_benchmark.py` | SC-002 ≤1000ms unchanged |

## Scope

**In scope**:
- `backend/app/services/deal_service.py` — board slimming
- `backend/app/schemas/deal.py`, `backend/app/schemas/customer.py` — `CustomerBriefResponse` / board response
- `backend/app/core/arq_pool.py` (create) — shared pool getter
- `backend/app/services/automation_service.py`, `backend/app/api/campaigns.py` — use shared pool; skip empty-event commit
- `backend/app/services/reporting_service.py` + `backend/app/api/reporting.py` — Redis read-through cache (60s)
- `backend/alembic/versions/0004_hot_path_indexes.py` (create)
- `frontend/src/app/(dashboard)/dashboard/page.tsx` — query-key unify (only if plan 006 didn't already)

**Out of scope** (do NOT touch):
- Search debounce/pg_trgm (plans/017 hook covers debounce; trgm is follow-up)
- Notification poll backend cache (separate, smaller)
- Automations/campaigns list pagination (PERF-09 — follow-up; add only if trivial: a `.limit(200)` with a comment)
- CSV export streaming (plans/019)
- Campaign worker batching (plans/012)

## Git workflow

No git repo. If git exists: branch `advisor/018-backend-perf`, commits per logical unit.

## Steps

### Step 1: Slim the board payload

1. In `backend/app/schemas/customer.py` add:

```python
class CustomerBriefResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    company_name: str | None = None   # check what the board UI might show; name is the only verified consumer
```

2. In `backend/app/schemas/deal.py` add a board-specific response (or add `customer_brief` alongside — choose explicit new schema):

```python
class BoardDealResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    title: str
    value: float
    currency: CurrencyCode
    status: DealStatus
    stage_id: uuid.UUID | None
    customer_id: uuid.UUID
    customer: CustomerBriefResponse | None = None
    owner_id: uuid.UUID
    last_activity_at: datetime
```

3. In `deal_service.py` board query: remove the `selectinload(Customer.interactions)` leg (keep customer + company loads for the brief), build `BoardDealResponse` in the response assembly. Find where the board endpoint currently validates `DealResponse` (follow the endpoint in `backend/app/api/deals.py` board route / service return) and switch the response model. Frontend verified to use only `deal.customer?.name` — the brief provides it.

**Verify**: `npm run typecheck` + `lint` (frontend untouched — backend-only change means these are sanity); pytest green; manual: open /pipeline — board renders with customer names; payload size visibly smaller (devtools network tab: record before/after KB).

### Step 2: Shared ARQ pool

Create `backend/app/core/arq_pool.py`:

```python
"""Shared ARQ Redis pool — one connection pool per process, created lazily.
core/redis.py pattern applied to the ARQ connection (audit PERF-03/TECH-11)."""
from arq import create_pool
from arq.connections import ArqRedis, RedisSettings

from app.core.config import settings

_pool: ArqRedis | None = None


async def get_arq_pool() -> ArqRedis:
    global _pool
    if _pool is None:
        _pool = await create_pool(RedisSettings.from_dsn(settings.REDIS_URL))
    return _pool


async def close_arq_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.aclose()
        _pool = None
```

- In `automation_service.py:_run_actions` (~:67-88): replace create/aclose with `arq_redis = await get_arq_pool()` (delete the `aclose()` in the flow; keep the try/except boundary — a dispatch failure still logs and continues).
- In `campaigns.py` launch (~:89-97): same replacement (the except path keeps its revert logic — no aclose needed).
- In `main.py` lifespan shutdown: call `await close_arq_pool()` alongside existing shutdown cleanup (if a shutdown section exists; if not, add one — check the lifespan body).
- Also in `automation_service.execute_event` (~:41): skip the trailing `await self.db.commit()` when `results` is empty (no rule matched = no writes = no commit round-trip). Verify the method's write path: `execution_count` increments only per matched rule, so empty results means nothing dirty.

**Verify**: pytest green; boot + campaign launch works (manual smoke: launch a test campaign with docker up).

### Step 3: Redis KPI cache (60s read-through)

In `reporting_service.py`, wrap the two public aggregates:

```python
import json
from app.core.redis import get_redis  # check the actual accessor in core/redis.py and reuse it


CACHE_TTL = 60


async def _cached_json(key: str) -> dict | None:
    redis = await get_redis()
    raw = await redis.get(key)
    return json.loads(raw) if raw else None


async def _store_json(key: str, payload: dict) -> None:
    redis = await get_redis()
    await redis.set(key, json.dumps(payload, default=str), ex=CACHE_TTL)
```

- `get_manager_kpis`: check `reporting:kpi` → hit: return; miss: compute → store → return.
- Leaderboard: same with `reporting:leaderboard`.
- Add cache-invalidation hooks: in `deal_service.transition_deal_stage` and `lead_service.convert_lead_to_customer`, after commit: `await redis.delete("reporting:kpi", "reporting:leaderboard")` (guard in try/except — cache failure must never break the mutation; log per plan 009 conventions). Find `get_redis`'s real name/signature in `backend/app/core/redis.py` and use it consistently.

**Verify**: pytest green; manual: two consecutive KPI requests — second is faster (or add a temporary log line "kpi cache hit" and observe; remove before done).

### Step 4: Hot-path indexes (migration 0004)

Create `backend/alembic/versions/0004_hot_path_indexes.py` (read 0002's header for the revision-id convention; `down_revision` = 0002's actual id or 0003's if plans/015 landed first — CHECK the versions dir for the highest revision):

```python
revision = "0004_hot_path_indexes"
down_revision = "<highest existing>"


def upgrade() -> None:
    # List hot pattern: WHERE deleted_at IS NULL ORDER BY created_at DESC
    op.create_index("ix_customers_created_active", "customers", ["created_at"], postgresql_where=text("deleted_at IS NULL"))
    op.create_index("ix_leads_created_active", "leads", ["created_at"], postgresql_where=text("deleted_at IS NULL"))
    # Board 30-day arm + rotten poll
    op.create_index("ix_deals_updated_active", "deals", ["updated_at"], postgresql_where=text("deleted_at IS NULL"))
    op.create_index("ix_deals_last_activity_active", "deals", ["last_activity_at"], postgresql_where=text("deleted_at IS NULL"))
    # Trash counts (3x per page render)
    op.create_index("ix_customers_deleted", "customers", ["deleted_at"])
    op.create_index("ix_leads_deleted", "leads", ["deleted_at"])
    op.create_index("ix_deals_deleted", "deals", ["deleted_at"])


def downgrade() -> None:
    for name, table in [...same pairs...]:
        op.drop_index(name, table_name=table)
```

**Verify**: `alembic upgrade head` → exit 0; quick read-only EXPLAIN sanity on one query is nice-to-have (skip if awkward); pytest green.

### Step 5: Dashboard query-key unify (if not already done)

Check `dashboard/page.tsx:31-34`: if the key is still `["pipeline-board-quick"]`, change to `["pipeline-board"]`. (plan 006 may have done this.)

**Verify**: typecheck + lint.

## Test plan

- Existing suite green (response-shape change is covered if plan 010's board/deal tests exist; otherwise the manual pipeline smoke is the guard).
- Migration up/down verified on dev DB.
- Perf spot: import benchmark unchanged (this plan must not affect it).
- Record board payload before/after size in PR notes (before ≈ N KB at current dev data).

## Done criteria

- [ ] `/deals/board` no longer includes customer interaction timelines (grep `Customer.interactions` in deal_service board query → gone)
- [ ] Shared ARQ pool module used by automation + campaigns; no per-action create/aclose (grep `create_pool` in those files → only in core/arq_pool.py)
- [ ] KPI endpoints read-through cached with 60s TTL + invalidation on transitions
- [ ] 0004 migration applied; indexes exist
- [ ] pytest green; frontend gates green; `plans/README.md` row updated

## STOP conditions

- The frontend board UI reads more than `customer.name` (re-grep the consumers; if it reads timeline data, the slim breaks it — report).
- `core/redis.py` has no accessor compatible with async get/set (read it; adapt — if the module only exposes a sync client, report).
- Migration chain conflicts (another revision appeared) — rebase the `down_revision` and report the chain.

## Maintenance notes

- If board UI later needs timeline snippets, add a bounded `recent_interactions` field (LIMIT 3) — do NOT restore the full graph.
- The KPI cache invalidation hooks list will grow as more mutations affect KPIs (deal create, customer delete) — grep for new writers when touching reporting.
- pg_trgm search indexes remain a follow-up (PERF-05's backend half).
