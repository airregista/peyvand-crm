# Plan 010: Real test infrastructure — DB-backed fixtures, convert both mirror suites into endpoint tests

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open `backend/tests/conftest.py` and the three mirror test files; confirm structure matches. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: L
- **Risk**: MED (introduces a DB dependency into the suite; must degrade gracefully when Postgres is down — skip, not fail)
- **Depends on**: plan 001 (verify baseline) recommended; plan 013/014 refactors want these tests FIRST where noted
- **Category**: tests
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

~14 of the 49 passing tests are "mirror tests": they re-implement production logic inside the test body and assert on the copy — so a regression in the real endpoint passes CI. The suites claiming to protect exports, attachments, auth-refresh, and automations never execute production code. Meanwhile the highest-value mutation in the product (lead→deal conversion), the campaign worker, all CSV-import error branches, and trash windowing have zero coverage. This plan adds DB-backed fixtures (Postgres on localhost:5432 from the docker stack) and converts the worst mirrors into tests of real behavior. Later refactors (plans 011/014/015) explicitly require this safety net first.

## Current state

- `backend/tests/conftest.py` (100 lines, fully read): provides `MockRedis` (in-memory, `ttl()` hardcoded 120) + in-memory `User` objects + token factory. NO DB fixtures, no docker detection. Tests avoid the DB entirely (`test_health.py:8` uses `ASGITransport` without lifespan).
- Mirror tests to convert:
  - `backend/tests/test_query_optimizations.py:11-108` — leaderboard mapping + round-robin pick + rotten-cap logic re-implemented inline (real targets: `ReportingService.get_agent_leaderboard`, `LeadService.get_next_round_robin_agent` in `backend/app/services/reporting_service.py` / `lead_service.py:25-50`).
  - `backend/tests/test_exports_crash_fix.py:27-116` — CSV rows written by the test itself; tests stdlib `encode("utf-8-sig")` (real targets: export endpoints in `backend/app/api/customers.py:35-71`, `leads.py:33-85`, `deals.py:30-89`).
  - `backend/tests/test_attachments_security.py:12-25,46-50,53-63,93-103` — tests `Path.name`, a tautology (`MAX_FILE_SIZE + 1 > MAX_FILE_SIZE`), self-constructed paths, and a locally re-declared `should_filter_agent_leads` (real target: `backend/app/api/attachments.py` upload/download/delete).
- `test_auth_refresh.py:80-89` mirrors the refresh guard; `test_automations_triggers.py:7-13` asserts a method name. Keep those (low value but harmless) except where noted.
- Real services available: docker `peyvand_postgres` :5432 (`crm_user/crm_pass@localhost:5432/crm_db`), `peyvand_redis` :6379. `DATABASE_URL` is in `backend/.env` (never quote values).
- `normalize_phone` self-checks live under `if __name__ == "__main__"` in `backend/app/utils/normalize.py:32-42` — pytest never runs them.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests (no DB needed) | `cd backend && python -m pytest -q` | all pass |
| Docker check | `docker ps --format "{{.Names}} {{.Status}}"` | peyvand_postgres/redis Up (paths: `C:\Users\user\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe` if not on PATH) |
| DB-backed tests | `python -m pytest -m db -q` | pass when Postgres up; skipped otherwise |

## Scope

**In scope**:
- `backend/tests/conftest.py` — DB fixtures + docker detection + `db` marker
- `backend/tests/test_db_smoke.py` (create) — proves fixtures work
- `backend/tests/test_convert_lead.py` (create) — the core CRM mutation
- `backend/tests/test_import_errors.py` (create) — CSV error branches
- `backend/tests/test_trash_windowing.py` (create) — pure-logic windowing + purge/restore behavior
- `backend/tests/test_exports_endpoints.py` (create) — real export endpoints
- `backend/tests/test_attachments_endpoints.py` (create) — real upload/download guards
- `backend/tests/test_normalize.py` (create) — promote the self-checks
- `backend/tests/test_query_optimizations.py`, `test_exports_crash_fix.py`, `test_attachments_security.py` — delete converted mirrors (keep any test that genuinely pins an invariant, e.g. keep the round-robin *tie-break* case as a DB test if valuable)
- `backend/pytest.ini` — register the `db` marker

**Out of scope** (do NOT touch):
- Frontend tests (plans/017)
- `test_import_benchmark.py` — stays manual (it benchmarks; keep out of default suite)
- Any production code — if a test reveals a real bug, STOP and report it as a finding (do not fix production code in the test plan)
- auth/OTP endpoint tests (plan 004 covers their regression; the auth endpoints keep their unit tests)

## Git workflow

No git repo. If git exists: branch `advisor/010-real-test-infra`, commit per logical unit (fixtures → each conversion).

## Steps

### Step 1: Register the `db` marker + docker detection

In `backend/pytest.ini` (currently ~4 lines, `asyncio_mode` etc. — read it first), add:

```ini
markers =
    db: tests that require a live PostgreSQL (skipped when unavailable)
```

In `conftest.py`, add near the top (after sys.path setup):

```python
import shutil

def _postgres_available() -> bool:
    """Detect the dev docker Postgres; DB tests skip cleanly without it."""
    try:
        import asyncio
        from sqlalchemy.ext.asyncio import create_async_engine
        from sqlalchemy import text

        async def _probe():
            eng = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
            try:
                await eng.execute(text("SELECT 1"))
            finally:
                await eng.dispose()

        asyncio.new_event_loop().run_until_complete(_probe())
        return True
    except Exception:
        return False

DB_AVAILABLE = _postgres_available()

def pytest_collection_modifyitems(config, items):
    if DB_AVAILABLE:
        return
    skip = pytest.mark.skip(reason="Postgres not available (docker stack down)")
    for item in items:
        if "db" in item.keywords:
            item.add_marker(skip)
```

(Probe cost: one connection per run — acceptable. If a loop-policy conflict arises with pytest-asyncio on Windows, wrap the probe with `asyncio.run` in a thread or use `psycopg`-free sync probe via `asyncpg.connect` — keep it simple, try `asyncio.run` first.)

**Verify**: `python -m pytest -q -m db` → all skipped (0 db tests exist yet) with clean output; full suite still green.

### Step 2: DB fixtures

Append to `conftest.py`:

```python
import pytest_asyncio
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from httpx import AsyncClient, ASGITransport

@pytest_asyncio.fixture(scope="session")
async def db_engine():
    if not DB_AVAILABLE:
        pytest.skip("Postgres not available")
    engine = create_async_engine(settings.DATABASE_URL)
    yield engine
    await engine.dispose()

@pytest_asyncio.fixture
async def db_session(db_engine):
    """Per-test transaction rolled back after the test — no data leaks."""
    maker = async_sessionmaker(db_engine, expire_on_commit=False)
    async with maker() as session:
        trans = await session.begin()
        try:
            yield session
        finally:
            await trans.rollback()

@pytest_asyncio.fixture
async def client(db_session):
    """ASGI client against the real app. NOTE: app's get_db uses its own
    session factory, NOT db_session — endpoint tests run real commits."""
    async with AsyncClient(transport=ASGITransport(app=_get_app()), base_url="http://test") as c:
        yield c

def _get_app():
    from app.main import app
    return app
```

IMPORTANT architectural note: the nested-transaction rollback trick requires dependency-overriding `get_db` to yield `db_session` with SAVEPOINT handling; the repo's `get_db` (`backend/app/core/database.py`) commits. For ENDPOINT tests that mutate data, use a dedicated TEST DATABASE instead — simplest robust approach:

```python
TEST_DB_URL = settings.DATABASE_URL  # same DB, but tests create uniquely-named rows and clean up
```

Per-test unique data (uuid suffixes on phone/name) avoids collisions with existing dev data, and a `cleanup` fixture deletes created rows by id. This is pragmatic for a dev DB; a `crm_test` schema swap is a possible follow-up. Choose the unique-data + cleanup approach — document it in conftest comments.

**Verify**: `python -m pytest tests/test_db_smoke.py -q` after Step 3.

### Step 3: DB smoke test

Create `backend/tests/test_db_smoke.py`:

```python
"""Fixture proof: real DB reachable, user insert/rollback works."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_can_insert_and_rollback_user(db_session):
    from sqlalchemy import select
    from app.models.user import User, UserRole

    u = User(
        full_name="db_smoke_" + uuid_mod.uuid4().hex[:6],
        phone="0936" + uuid_mod.uuid4().hex[:8],
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    db_session.add(u)
    await db_session.flush()
    assert u.id is not None
```

(User model fields: check `backend/app/models/user.py` for required fields — `hashed_password` may be required nullable; adjust constructor to the model's actual nullabilities.)

**Verify**: with docker up → `python -m pytest tests/test_db_smoke.py -q` → 1 passed. With docker stopped → skipped cleanly.

### Step 4: Convert lead→deal conversion (TEST-04)

Create `backend/tests/test_convert_lead.py`:

```python
"""Lead→deal conversion — the core CRM mutation (audit TEST-04)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db
```

Test cases (write against `LeadService.convert_lead_to_customer` in `backend/app/services/lead_service.py:228-307`):
1. **Happy path**: seed a `Lead` (status NEW, unique phone) → convert with `LeadConvertRequest(create_deal=True)` → assert Customer row exists with same phone, lead.status == CONVERTED, lead.converted_customer_id set, a Deal exists on the default pipeline's first stage.
2. **Idempotency**: second convert call on the same lead raises HTTPException 400 with the Persian "قبلاً تبدیل" detail.
3. **Round-robin assignment**: `get_next_round_robin_agent` with 2 active agents returns the one with fewer active leads (seed two agents + leads; real code path, replacing the mirror test).

Use the unique-phone convention (`0936<uuid8>`) and cleanup fixture deleting created rows (customer, lead, deal, pipeline if created). Model after existing async test style in `backend/tests/test_auth_refresh.py`.

**Verify**: `python -m pytest tests/test_convert_lead.py -q` → all pass (requires docker up).

### Step 5: Convert export mirrors (TEST-02 part 1)

Create `backend/tests/test_exports_endpoints.py`:

```python
"""Real CSV export endpoints (replaces mirror suite test_exports_crash_fix.py)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db
```

Cases:
1. Seed one customer (unique phone) with a name starting with `=` (formula metachar) → GET `/api/v1/customers/export` as a manager-authenticated client → 200, `utf-8-sig` BOM present in body bytes, seeded name appears in the CSV. (Auth: build token via conftest's existing token factory for a seeded manager user; follow the token fixture pattern in conftest.py:60-100.)
2. Deals export: seed a minimal deal → GET `/api/v1/deals/export` → 200, status label mapping row present.
3. **Note**: the `=`-name case currently produces a raw formula cell — this pins CURRENT behavior and hands plan 011 (CSV injection) a failing-then-fixed target. If the team wants, mark that assertion xfail with a comment referencing plans/011.

Then DELETE `backend/tests/test_exports_crash_fix.py` (its real invariant — BOM encoding — is now covered by the live endpoint test).

**Verify**: `python -m pytest tests/test_exports_endpoints.py -q` → pass; full suite count drops by the removed mirrors' count but all green.

### Step 6: Convert attachment mirrors (TEST-02 part 2)

Create `backend/tests/test_attachments_endpoints.py`:

```python
"""Real attachment endpoints: upload size/type guards, download, delete (replaces mirrors)."""
import io

import pytest

pytestmark = pytest.mark.db
```

Cases (against `backend/app/api/attachments.py`):
1. Upload a small PNG (`files={"file": ("t.png", io.BytesIO(b"\x89PNG\r\n\x1a\n" + b"0"*100), "image/png")}` linked to a seeded customer) → 201/200; row exists.
2. Upload with `content_type=None` → asserts CURRENT behavior (accepted or 4xx — pin whatever it is, comment noting audit SEC-08 flags it).
3. Oversize: craft file > 10MB via `io.BytesIO(b"0" * (10*1024*1024 + 1))` with content-length header → expect 413 (or the current documented behavior; if the pre-read buffering makes this slow/memory-heavy, mark it `db`+slow and keep small-boundary tests only — note in plan).
4. Download by owner → 200 with same bytes; download by another agent → 403.

Then DELETE `backend/tests/test_attachments_security.py` after keeping any real invariant (the allowlist re-declaration test goes; if `should_filter_agent_leads` exists in production — check `attachments.py` — keep a real test of it; audit says it's a local re-declaration, so the production function doesn't exist and the mirror is pure fiction: delete).

**Verify**: pass; suite green.

### Step 7: Trash windowing + purge (TEST-08)

Create `backend/tests/test_trash_windowing.py` — two layers:
1. **Pure logic** (no DB): the windowed-slice math in `backend/app/api/trash.py:59-76` is inline in the endpoint. Extract-or-test: if extraction feels invasive, test through the DB layer instead (option b). Preferred: refactor the offset math into a small pure function `_slice_windows(total_customers, total_leads, total_deals, page, page_size) -> list[tuple[int,int]]` in `trash.py` (production change — allowed here because it's a pure refactor of tested-zero logic, ~15 lines) and unit-test it with synthetic counts (7/3/0 × page sizes 5,10; boundary: page beyond total).
2. **DB behavior**: seed customer with a deal → purge customer via endpoint → currently raises IntegrityError→500 (audit CORRECTNESS-06); pin the CURRENT behavior with `pytest.raises` at the endpoint level and a comment referencing plans/016 (which fixes it). Restore-path test: soft-delete a customer → POST restore → live again.

**Verify**: pass; suite green.

### Step 8: Import error branches (TEST-06)

Create `backend/tests/test_import_errors.py`:

```python
"""CSV import Skip & Report error branches (audit TEST-06)."""
import io

import pytest

pytestmark = pytest.mark.db
```

Cases against `POST /api/v1/customers/import` (manager auth, from conftest token):
1. Bad encoding: upload bytes `b"\xff\xfe\x00garbage"` → 400 Persian encoding error.
2. Missing headers: CSV with only `name` header → 400.
3. Row errors: CSV with one valid row + one empty name + one invalid phone (`12345`) + one in-batch duplicate phone → response `errors[]` has exactly 3 entries with correct row numbers; `imported_count == 1`; `imported + skipped == total`.
4. Pre-existing phone: seed customer with phone X, import a row with phone X → skipped with the "already exists" reason.
5. Promote normalize self-checks: create `backend/tests/test_normalize.py` with the asserts from `backend/app/utils/normalize.py:32-42` as pytest cases (Persian digits, +98/0098, separators, landline reject, garbage reject).

**Verify**: `python -m pytest tests/test_import_errors.py tests/test_normalize.py -q` → pass.

### Step 9: Delete remaining mirrors + full suite

1. Delete `backend/tests/test_query_optimizations.py` ONLY after its three real behaviors are covered: leaderboard (add a DB test in Step 4 file or a new `test_reporting_db.py`: seed deals with values, call `ReportingService.get_agent_leaderboard`, assert ordering/fields), round-robin (covered Step 4.3), rotten-cap (the 20-limit lives in `notifications.py:66` — test via the notifications endpoint or drop the mirror with a note). If any of the three cannot be covered economically, KEEP that one mirror with a `# TODO(plans/010): replace with DB test` comment and say so in the PR notes.
2. Fix TEST-10 hazards while in the area: in `test_import_benchmark.py:20`, move the `ENVIRONMENT` mutation inside `main()`; in `test_auth_refresh.py:75`, keep the manual loop (harmless) — minimal touch.
3. Dedupe MockRedis: delete the copy in `test_auth_rbac.py:11-34`, import from conftest (one-line import change).

**Verify**: `python -m pytest -q` → all pass. Record the new total count.

### Step 10: Gates + index update

Run the full battery: pytest, and confirm suite runs without docker in skip mode (`stop` the postgres container temporarily if you can do so safely — otherwise simulate by setting `DATABASE_URL` to a bogus value in the probe only… do NOT edit `.env`; instead note the skip-path was verified by probe logic inspection). Update `plans/README.md`.

## Test plan

This plan IS the test plan. New coverage: conversion (3 cases), exports (2-3), attachments (3-4), import errors (4+), trash (3+), normalize (7+), db smoke (1), reporting (1). Expected suite growth: from 49 to ~60-65 tests, of which ~20 are DB-backed.

## Done criteria

- [ ] `pytest -m db` runs when Postgres is up; skips cleanly when down
- [ ] `test_exports_crash_fix.py` and `test_attachments_security.py` deleted; their real invariants covered by endpoint tests
- [ ] `test_query_optimizations.py` deleted or explicitly TODO'd with justification
- [ ] Lead conversion, import error branches, trash windowing, attachment guards all have real coverage
- [ ] `normalize_phone` pytest-covered
- [ ] `python -m pytest -q` all pass; count recorded in PR notes
- [ ] `plans/README.md` row updated

## STOP conditions

- User model requires fields not anticipated (constructor failures) — read `models/user.py` and adapt, but if `hashed_password` logic is nontrivial, report.
- Endpoint tests fail because the app can't start without Redis even under ASGITransport (lifespan connects Redis) — run without lifespan (conftest already does) and report if that's impossible for the import/attachment flows.
- A test reveals a REAL production bug (e.g. conversion corrupts data) — STOP, record the bug as a finding with evidence, do not fix production code inside this plan.

## Maintenance notes

- This suite is the safety net for plans 011, 013, 014, 015, 016, 021 — keep it green.
- DB tests assume the dev docker Postgres; when CI lands (needs git), provision service containers and drop the skip guard there.
- The unique-data cleanup pattern is pragmatic debt: a dedicated `crm_test` database is the clean version; note it as follow-up.
