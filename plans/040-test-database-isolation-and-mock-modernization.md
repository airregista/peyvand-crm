# Plan 040: Test Database Isolation, Strict CI Guards, and Latency Benchmark Realism

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- backend/tests/conftest.py backend/tests/test_cors_and_latency.py backend/tests/test_deals.py`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: plans/035-root-verification-and-dx-environment.md
- **Category**: tests
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. In `backend/tests/conftest.py:20-55`, if PostgreSQL is offline or unreachable, `_postgres_available()` catches all exceptions and silently marks all database tests as skipped. In automated CI pipelines, a broken database container causes the test suite to report green despite zero database assertions being executed.
2. `conftest.py:143-146` runs database tests against `settings.DATABASE_URL` (the default `crm_db` database). Test data creation and rollback or truncation risks polluting or wiping development and seed data.
3. In `backend/tests/test_cors_and_latency.py:126-144`, latency probes for `/api/v1/leads`, `/api/v1/customers`, and `/api/v1/deals/board` send unauthenticated requests and accept status code 401. This measures the 1ms execution of the FastAPI auth guard rather than actual database query performance.
4. Over 30 service test functions rely on hand-rolled mock DB classes with fragile attribute stubs (`class MockDB: execute = ...`) instead of utilizing standard test fixtures.

## Current state

- `backend/tests/conftest.py:48-54`:
  ```python
  def pytest_collection_modifyitems(config, items):
      if DB_AVAILABLE:
          return
      skip = pytest.mark.skip(reason="Postgres not available (docker stack down)")
      for item in items:
          if "db" in item.keywords:
              item.add_marker(skip)
  ```
- `backend/tests/test_cors_and_latency.py:140-142`:
  ```python
  res = await ac.request(method, path, headers={"Origin": ORIGIN})
  assert res.status_code in (200, 401, 403), res.text
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Latency test | `cd backend && python -m pytest tests/test_cors_and_latency.py -v` | all pass |
| Strict DB check | `cd backend && $env:CI="true"; python -m pytest tests/test_db_fixtures.py -v` | all pass |
| Full backend | `cd backend && python -m pytest -q` | all pass |

## Scope

**In scope**:
- `backend/tests/conftest.py`
- `backend/tests/test_cors_and_latency.py`
- `backend/tests/test_deals.py`
- `backend/tests/test_leads.py`
- `backend/tests/test_activities.py`

**Out of scope**:
- Production database connection logic in `backend/app/core/database.py`.

## Git workflow

- Branch: `advisor/040-test-db-isolation`
- Commit message: `test: isolate test database, add CI strict db failure, and test real latency paths`

## Steps

### Step 1: Add strict CI guard for database availability
In `backend/tests/conftest.py`:
When `CI=true` or `STRICT_TEST_DB=true` is set, raise an explicit `pytest.UsageError` or fail collection if `DB_AVAILABLE` is false:
```python
def pytest_collection_modifyitems(config, items):
    if DB_AVAILABLE:
        return
    if os.getenv("CI") == "true" or os.getenv("STRICT_TEST_DB") == "true":
        raise pytest.UsageError(
            "CRITICAL: Database is unreachable in CI environment. "
            "Ensure PostgreSQL container is running before executing tests."
        )
    skip = pytest.mark.skip(reason="Postgres not available (docker stack down)")
    for item in items:
        if "db" in item.keywords:
            item.add_marker(skip)
```

**Verify**: `cd backend && $env:STRICT_TEST_DB="true"; python -m pytest -k "test_health"` → passes with healthy DB.

### Step 2: Support isolated test database URL
In `backend/tests/conftest.py`:
Allow tests to target an isolated database URL specified via `TEST_DATABASE_URL` (defaulting to `${DATABASE_URL}_test` or falling back to `settings.DATABASE_URL` if not created):
```python
TEST_DB_URL = os.getenv("TEST_DATABASE_URL", settings.DATABASE_URL)
```
Ensure test sessions bind to this engine.

**Verify**: Run backend test suite; verify `conftest.py` respects `TEST_DATABASE_URL`.

### Step 3: Authenticate latency benchmark probes
In `backend/tests/test_cors_and_latency.py:136-144`:
1. Use an authenticated client fixture (`auth_client` or inject an admin/sales token):
   ```python
   admin_token = create_access_token({"sub": str(uuid.uuid4()), "role": "admin"})
   headers = {"Origin": ORIGIN, "Authorization": f"Bearer {admin_token}"}
   ```
2. Assert `res.status_code == 200` for all probes in `LATENCY_PROBES`.
3. Assert that true database queries complete within the `CORE_ENDPOINTS_MS_BUDGET` (500ms).

**Verify**: `cd backend && python -m pytest tests/test_cors_and_latency.py -v` → all probes return 200 and pass < 500ms.

### Step 4: Modernize MockDB stubs to async fixtures
In `backend/tests/test_deals.py`, `test_activities.py`, and `test_leads.py`:
Replace brittle monkeypatched mock classes with standard AsyncMock or `db_session` fixtures to ensure query assertions test real SQLAlchemy clauses.

**Verify**: `cd backend && python -m pytest tests/test_deals.py tests/test_leads.py tests/test_activities.py -v` → all pass.

## Done criteria

- [ ] In CI mode (`CI=true`), unreachable Postgres fails test collection instead of silently skipping.
- [ ] Latency probes execute authenticated and assert HTTP 200.
- [ ] Test database connection allows separation via `TEST_DATABASE_URL`.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If authenticated latency probe takes > 500ms on SQLite/dev containers, verify that database indexes are present.
