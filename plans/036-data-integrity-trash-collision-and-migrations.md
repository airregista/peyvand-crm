# Plan 036: Data Integrity, Trash Restore Collisions, and Alembic Downgrade Fix

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- backend/app/api/trash.py backend/alembic/versions/0001_initial_schema.py backend/app/api/activities.py backend/app/services/customer_service.py`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug / migrations
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. When restoring a customer or lead from the trash (`backend/app/api/trash.py:158-160`), if another active customer or lead with the same phone was created in the meantime, PostgreSQL raises an `IntegrityError` due to the partial unique index `uq_customer_phone_active`. The endpoint currently leaves this unhandled, causing an HTTP 500 server crash instead of an informative 409 Conflict.
2. In `backend/alembic/versions/0001_initial_schema.py:284-309`, the `downgrade()` function lists every `op.drop_table` twice in a row (e.g. `op.drop_table('activities')` twice). Running `alembic downgrade base` or stepping back crashes immediately on the second drop table call.
3. In `backend/app/api/activities.py:199` and `backend/app/services/customer_service.py:252`, soft deletion sets `deleted_at = func.now()`. This assigns a raw SQLAlchemy clause element rather than a Python `datetime.now(timezone.utc)`, violating the repository's UTC datetime contract (`ensure_utc`).
4. `companies.deleted_at` lacks an index, causing trash pagination queries filtering `Company.deleted_at.is_not(None)` to perform sequential table scans.

## Current state

- `backend/app/api/trash.py:158-160`:
  ```python
  record.deleted_at = None
  await db.commit()
  return {"status": "success", "message": "رکورد با موفقیت بازیابی شد."}
  ```
- `backend/alembic/versions/0001_initial_schema.py:284-295`:
  ```python
  def downgrade() -> None:
      op.drop_table('activities')
      op.drop_table('activities')
      op.drop_table('leads')
      op.drop_table('leads')
      op.drop_table('deals')
      op.drop_table('deals')
  ```
- `backend/app/api/activities.py:199`:
  ```python
  activity.deleted_at = func.now()
  await db.commit()
  ```
- `backend/app/services/customer_service.py:252`:
  ```python
  customer.deleted_at = func.now()
  await self.db.commit()
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run tests | `cd backend && python -m pytest tests/test_trash.py tests/test_customers.py -v` | all pass |
| Full backend | `cd backend && python -m pytest -q` | all pass |
| Check migration | `cd backend && alembic heads` | head is 0007 |

## Scope

**In scope**:
- `backend/app/api/trash.py`
- `backend/alembic/versions/0001_initial_schema.py`
- `backend/app/api/activities.py`
- `backend/app/services/customer_service.py`
- `backend/alembic/versions/0007_company_deleted_at_index.py` (new)
- `backend/tests/test_trash.py`

**Out of scope**:
- Modifying customer schema or table structure.
- Altering other Alembic migration versions.

## Git workflow

- Branch: `advisor/036-trash-collision-and-migrations`
- Commit message: `fix(data): handle trash restore collision 409, fix alembic downgrade, and use utc now`

## Steps

### Step 1: Catch IntegrityError in trash restore and return 409
In `backend/app/api/trash.py:158-160`:
Wrap the restore commit in a try-except block:
```python
    record.deleted_at = None
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="امکان بازیابی وجود ندارد؛ شماره تلفن یا مشخصات این رکورد با یک رکورد فعال دیگر تداخل دارد.",
        )
    return {"status": "success", "message": "رکورد با موفقیت بازیابی شد."}
```

**Verify**: Write a unit test in `backend/tests/test_trash.py` testing restore collision; verify 409 is returned with the Persian message.

### Step 2: Deduplicate `drop_table` calls in `0001_initial_schema.py`
In `backend/alembic/versions/0001_initial_schema.py:284-309`:
Remove the duplicate drop calls so each table is dropped exactly once in reverse foreign-key order:
```python
def downgrade() -> None:
    op.drop_table('activities')
    op.drop_table('customer_timelines')
    op.drop_table('campaign_logs')
    op.drop_table('deals')
    op.drop_table('leads')
    op.drop_table('customers')
    op.drop_table('pipeline_stages')
    op.drop_table('companies')
    op.drop_table('campaigns')
    op.drop_table('automation_rules')
    op.drop_table('attachments')
    op.drop_table('pipelines')
    op.drop_table('users')
```

**Verify**: Inspect `0001_initial_schema.py` downgrade; confirm 0 duplicate `drop_table` calls.

### Step 3: Replace `func.now()` with `datetime.now(timezone.utc)`
In `backend/app/api/activities.py:199`:
```python
from datetime import datetime, timezone
activity.deleted_at = datetime.now(timezone.utc)
```
In `backend/app/services/customer_service.py:252`:
```python
from datetime import datetime, timezone
customer.deleted_at = datetime.now(timezone.utc)
```

**Verify**: Run `cd backend && python -m pytest tests/test_activities.py tests/test_customers.py -v` → all pass.

### Step 4: Add Alembic migration `0007_company_deleted_at_index.py`
Create `backend/alembic/versions/0007_company_deleted_at_index.py` with `down_revision = "0006"`:
```python
"""add company deleted_at index

Revision ID: 0007
Revises: 0006
Create Date: 2026-11-24
"""
from alembic import op
import sqlalchemy as sa

revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_index(
        'ix_companies_deleted_at',
        'companies',
        ['deleted_at'],
        unique=False,
    )

def downgrade() -> None:
    op.drop_index('ix_companies_deleted_at', table_name='companies')
```
Apply migration with `cd backend && alembic upgrade head`.

**Verify**: `cd backend && alembic current` displays `0007 (head)`.

## Done criteria

- [ ] Trash restore returns 409 Conflict when phone number collides with an active record.
- [ ] `0001_initial_schema.py` downgrade contains no duplicate `drop_table` statements.
- [ ] Soft deletion timestamps use `datetime.now(timezone.utc)`.
- [ ] Migration 0007 applies and downgrades cleanly.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If `0006` is not the current head revision, check `alembic heads` and adjust `down_revision`.
