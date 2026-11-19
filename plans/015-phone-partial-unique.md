# Plan 015: Phone uniqueness aligned with soft-delete (partial unique index, model metadata fixed, 500 → 409)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the model files and both migrations; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: MED (drops a unique constraint on core tables; requires dedup safety and migration-order care)
- **Depends on**: plan 010 recommended (regression tests); no hard dependency
- **Category**: bug / migration
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

`Customer.phone` and `Lead.phone` are `unique=True` GLOBALLY (including soft-deleted rows) on both the models and the 0001 migration. Migration 0002 then adds partial unique indexes `WHERE deleted_at IS NULL` implementing the real spec (FR-007a: unique *active* phone) — but the global constraint still defeats it: re-registering a customer whose phone is in the trash is impossible, and `create_customer` has no `IntegrityError` handling → raw 500. Worse, the partial indexes exist only in migration-land, not model metadata, so the next `alembic revision --autogenerate` will propose DROPPING them — silently undoing FR-007a. This plan makes metadata, migrations, and behavior agree.

## Current state

- `backend/app/models/customer.py:69-74`:
  ```python
  phone: Mapped[str] = mapped_column(
      String(20),
      unique=True,      # ← global unique defeats partial index intent
      nullable=False,
      index=True,
  )
  ```
- `backend/app/models/lead.py:39-44` — same shape.
- `backend/alembic/versions/0001_initial_schema.py:175,251` — `ix_customers_phone` / `ix_leads_phone` created `unique=True`.
- `backend/alembic/versions/0002_unique_active_phone.py:39-45` — adds `ix_{table}_phone_active` unique partial `postgresql_where=text('deleted_at IS NULL')`. (Audit DEP-04 verified the chain: `0002.down_revision = '0001_initial_schema'`.)
- Create path — `backend/app/services/customer_service.py:93-102` — dup check filters `deleted_at.is_(None)` then inserts; NO IntegrityError handling → 500 on trash-collision. `lead_service.py:141-152` same.
- Bulk import 409 handler exists (`customers.py:239-247`) but reports trash-collisions as "concurrent modification" — misleading message.
- Dedup guarantee: 0002's migration already ran a cleanup (lowest-id wins) — the DB has no duplicate ACTIVE phones today. Soft-deleted duplicates may exist.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Migrations | `cd backend && alembic upgrade head` | exit 0, 0003 applied |
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Index inspection | `psql`-equivalent via python (read-only) | partial indexes exist, global uniques gone |

## Scope

**In scope**:
- `backend/app/models/customer.py`, `backend/app/models/lead.py` — phone column + explicit partial-index metadata
- `backend/alembic/versions/0003_phone_unique_partial_only.py` (create) — drop global uniques
- `backend/app/services/customer_service.py`, `lead_service.py` — IntegrityError → 409 with trash-hint message
- `backend/app/api/customers.py`, `leads.py` — import 409 message distinguished for trash-collision (optional; see Step 4)
- `backend/tests/test_phone_reactivation.py` (create)

**Out of scope** (do NOT touch):
- 0001/0002 migration files (history is immutable — new migration only)
- Trash restore logic (restoring a trashed record whose phone was re-registered is a separate policy question — flagged in Maintenance, NOT implemented here)
- `normalize_phone` consolidation (plans/019)

## Git workflow

No git repo. If git exists: branch `advisor/015-phone-partial-unique`, one commit: `fix: phone uniqueness scoped to active rows; trash-collision returns actionable 409`.

## Steps

### Step 1: Align model metadata

In `backend/app/models/customer.py` change the phone column:

```python
    phone: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        index=True,
    )
```

and add to `__table_args__` (create it if absent; check the model for existing `__table_args__` first):

```python
    __table_args__ = (
        Index(
            "ix_customers_phone_active",
            "phone",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )
```

(Imports: `from sqlalchemy import Index, text`.) The index NAME must match 0002's exactly (`ix_customers_phone_active`) so autogenerate sees metadata and DB in agreement. Mirror exactly for `Lead` (`ix_leads_phone_active`).

**Verify**: `python -c "from app.models.customer import Customer; print(Customer.__table__.indexes)"` → shows the partial index.

### Step 2: Migration 0003

Create `backend/alembic/versions/0003_phone_unique_partial_only.py`:

```python
"""Drop global phone uniques; partial (active-only) unique indexes from 0002 remain.

Order matters: partial indexes already exist (0002), so dropping the global
constraint cannot create duplicate ACTIVE phones. Soft-deleted rows may share
phones freely (FR-007a semantics).
"""
revision = "0003_phone_unique_partial_only"
down_revision = "0002_unique_active_phone"   # ← VERIFY against 0002's actual revision id in its file header
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("ix_customers_phone", "customers", type_="unique")
    op.drop_constraint("ix_leads_phone", "leads", type_="unique")


def downgrade() -> None:
    # Recreating the global unique can FAIL if soft-deleted duplicates exist;
    # keep downgrade honest by de-duplicating first is out of scope — document.
    op.create_unique_constraint("ix_customers_phone", "customers", ["phone"])
    op.create_unique_constraint("ix_leads_phone", "leads", ["phone"])
```

IMPORTANT pre-checks:
1. Read 0002's actual `revision` string and use it as `down_revision` verbatim.
2. Verify the constraint objects exist with those names before dropping: `op.drop_constraint` fails if 0001 created them as plain indexes (`op.create_index(..., unique=True)` creates a UNIQUE INDEX, not a constraint). If 0001 used `op.create_index(name, table, [col], unique=True)`, then the correct drop is `op.drop_index("ix_customers_phone", table_name="customers")`. Read 0001:175/251 and match the mechanism.
3. Sanity dedup check in upgrade (defensive; 0002 cleaned actives already): none needed — partial index guards actives.

**Verify**: `alembic upgrade head` → applies; then verify via python:
```python
# read-only: list customers indexes
import asyncio
from sqlalchemy import text
from app.core.database import AsyncSessionLocal  # or create engine directly
```
Confirm `ix_customers_phone` gone, `ix_customers_phone_active` present. Then `alembic downgrade -1` on a THROWAWAY check? NO — downgrading the dev DB is disruptive; verify downgrade by inspection only (note it).

### Step 3: IntegrityError → actionable 409 in create paths

In `backend/app/services/customer_service.py` create (~:93-113), wrap the commit:

```python
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره موبایل در سبد بازیافت موجود است؛ رکورد قبلی را بازیابی کنید یا شماره دیگری وارد کنید.",
            ) from exc
```

(Import `from sqlalchemy.exc import IntegrityError`; `HTTPException`/`status` already imported.) Mirror in `lead_service.py` create (~:141-152).

**Verify**: `python -m pytest tests/ -q` → green.

### Step 4: Test

Create `backend/tests/test_phone_reactivation.py` (mark `db` per plan 010's marker; if 010 hasn't run, use a plain integration test guarded on docker availability — or unit-level pin of the exception mapping):

```python
"""Phone uniqueness scoped to active rows (FR-007a completion; audit CORRECTNESS-05/DEP-04)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_trashed_phone_can_be_re-registered(db_session):
    """Soft-delete a customer, then create a new one with the same phone → succeeds."""
    from app.models.customer import Customer, UserRole  # UserRole not on customer; adjust imports
    ...
```

Concrete cases:
1. **Re-register after trash**: insert customer A (unique phone) → set `A.deleted_at = func.now()` → insert customer B with the same phone → SUCCEEDS (pre-fix this raised IntegrityError).
2. **Duplicate actives still rejected**: two live customers with same phone → IntegrityError (or the service's 409 via the dup-check).
3. **Metadata agreement**: `Customer.__table__.indexes` contains `ix_customers_phone_active` and the column's `unique` attribute is False.

**Verify**: `python -m pytest tests/test_phone_reactivation.py -q` → pass (requires docker Postgres).

## Test plan

- Re-registration-after-trash (the fixed behavior).
- Active-duplicate rejection (unchanged invariant).
- Metadata check (autogenerate-drift guard).
- Manual: `alembic revision --autogenerate -m "drift check"` on a scratch DB → generated file should be EMPTY (no proposed ops). Run this on a disposable DB if possible; if the only DB is the dev one, generate then IMMEDIATELY delete the file — never apply it. Record the result.

## Done criteria

- [ ] Models: phone no longer `unique=True`; partial indexes declared in metadata with 0002's exact names
- [ ] 0003 migration drops the global uniques; upgrade applies cleanly on dev DB
- [ ] Trash-collision create returns 409 with restore-hint message (not 500)
- [ ] Autogenerate drift check produces an empty migration
- [ ] pytest green; `plans/README.md` row updated

## STOP conditions

- 0001 created the uniques as CONSTRAINTS not indexes (drop mechanism differs — Step 2 covers both; if neither matches, report).
- Dev DB has duplicate ACTIVE phones (0002's cleanup didn't run / was bypassed) — STOP: dropping the global unique would allow active duplicates; run the 0002-style dedup first and report.
- `alembic upgrade head` fails mid-way — restore state (`alembic downgrade -1` won't help if partial apply; report exactly what happened).

## Maintenance notes

- Open policy question (deferred): what happens when you RESTORE a trashed customer whose phone got re-registered? Today restore will hit the partial unique → 500. Consider a restore-time check with a clear Persian message — candidate follow-up task.
- plans/019 (normalize consolidation) interacts: once all entry paths normalize identically, the dup-check queries and the index agree perfectly.
- Reviewers: verify import 409 message doesn't become wrong for the trash case (misleading "concurrent modification" text — improving it is optional Step 4b; if skipped, note it).
