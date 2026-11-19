# Plan 005: Fail fast on default SECRET_KEY and break the dev-OTP-bypass chain

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files in "Current state"; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1 (security)
- **Effort**: M
- **Risk**: MED (could break dev logins and the seed flow if flags are missed — that is why verification below is explicit)
- **Depends on**: none
- **Category**: security
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

A deployment that forgets to set env vars gets: JWTs signed with a publicly-known hardcoded key (admin tokens mintable by anyone), `ENVIRONMENT=development` by default, and — chained with the seeded users — a deterministic OTP `12345` that logs into the admin account. Compose sets no `ENVIRONMENT` at all, so the containerized stack runs development-mode by default. The fix: production boot refuses insecure defaults, and the dev OTP bypass requires an explicit opt-in flag instead of piggy-backing on `ENVIRONMENT`.

## Current state

- `backend/app/core/config.py:7-8`:
  ```python
  ENVIRONMENT: str = "development"
  SECRET_KEY: str = "crm-super-secret-dev-key-change-in-production-min-32-chars"
  ```
  (`config.py:34` has `extra="ignore"` — unknown env vars are swallowed silently.)
- Dev OTP bypass — `backend/app/services/otp_service.py:31-35`:
  ```python
  if settings.ENVIRONMENT == "development" and phone in ["09121234567", "09129876543", "09121111111"]:
      code = "12345"
  ```
- Seeded users with exactly those phones, one admin — `backend/app/initial_data.py:16-38`.
- `docker-compose.yml` — both `backend` (env block ~:37-41) and `worker` (~:63-66) set `SECRET_KEY: ${SECRET_KEY:-crm-super-secret-dev-key-change-in-production-min-32-chars}` and **do not set `ENVIRONMENT`** → container default is `development`.
- JWT verification — `backend/app/core/security.py:16,27` uses `settings.SECRET_KEY` for HS256 sign/verify.
- `backend/tests/conftest.py` — tests construct tokens via `create_access_token` (which uses the default SECRET_KEY); tests run with `ENVIRONMENT` unset → defaults apply.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Boot check (dev) | `python -c "from app.main import app; print('boot ok')"` from `backend/` | prints `boot ok` |
| Boot check (prod simulation) | `ENVIRONMENT=production python -c "import os; os.environ['ENVIRONMENT']='production'; from app.main import app; print('boot ok')"` → should FAIL with the new guard | raises |

(PowerShell equivalents: `$env:ENVIRONMENT="production"; python -c "..."` — remember `Remove-Item Env:ENVIRONMENT` afterwards.)

## Scope

**In scope**:
- `backend/app/core/config.py` — add `DEV_OTP_BYPASS` flag + `ALLOW_DEFAULT_SECRET_KEY` escape hatch
- `backend/app/main.py` — boot-time guard in lifespan/startup
- `backend/app/services/otp_service.py` — bypass keyed off the new flag
- `backend/app/initial_data.py` — refuse to seed against production unless explicitly allowed
- `docker-compose.yml` — set `ENVIRONMENT: development` explicitly on backend/worker (making the implicit explicit)
- `backend/.env.example` (root) — document the new keys
- `backend/tests/test_boot_guards.py` (create)

**Out of scope** (do NOT touch):
- `backend/.env` (real secrets file — never edit or read values)
- Token creation/verification logic in `security.py`
- The compose fallback value for SECRET_KEY itself (plan 021/022 handles compose hardening; here we only add ENVIRONMENT so behavior is explicit)

## Git workflow

No git repo. If git exists: branch `advisor/005-boot-guards`, one commit: `security: refuse production boot on default SECRET_KEY; explicit dev OTP bypass flag`.

## Steps

### Step 1: Add settings flags

In `backend/app/core/config.py` add after `SECRET_KEY`:

```python
    # Explicit opt-in for the fixed dev OTP code (12345) on seeded phones.
    # Never enable in production; guarded at boot (main.py).
    DEV_OTP_BYPASS: bool = False
```

Known-default constant for comparison: the default string at `config.py:8` is the only value checked (it is public knowledge — it lives in the source). Do NOT put the value in a new place.

**Verify**: `python -c "from app.core.config import settings; print(settings.DEV_OTP_BYPASS)"` → `False`.

### Step 2: Switch the OTP bypass to the flag

In `otp_service.py:32`, change the condition from:

```python
if settings.ENVIRONMENT == "development" and phone in ["09121234567", "09129876543", "09121111111"]:
```

to:

```python
if settings.DEV_OTP_BYPASS and phone in ["09121234567", "09129876543", "09121111111"]:
```

(Keep the hardcoded phone list for now — plan 020/TECH-14 deduplicates it with `initial_data.py` into a shared constant; do not do that here.)

**Verify**: `python -m pytest tests/test_auth_rbac.py -q`. If OTP tests relied on the bypass via ENVIRONMENT, they must now set `settings.DEV_OTP_BYPASS = True` in their setup — adjust test setup, NOT production code, and keep the fixture change minimal (monkeypatch in the affected tests).

### Step 3: Boot-time guard in main.py

In `backend/app/main.py`, the lifespan (around `main.py:22-29`, where startup prints happen) — add before yielding:

```python
    # Fail fast on insecure production configuration (audit SEC-03/04)
    if settings.ENVIRONMENT == "production":
        if settings.SECRET_KEY == "crm-super-secret-dev-key-change-in-production-min-32-chars":
            raise RuntimeError("SECRET_KEY must be set to a real secret in production (default key refused at boot)")
        if len(settings.SECRET_KEY) < 32:
            raise RuntimeError("SECRET_KEY must be at least 32 characters in production")
        if settings.DEV_OTP_BYPASS:
            raise RuntimeError("DEV_OTP_BYPASS must never be enabled in production")
```

Match the existing lifespan structure (asynccontextmanager pattern already present).

**Verify (dev unaffected)**: `python -c "from app.main import app; print('boot ok')"` from `backend/` → `boot ok`.
**Verify (prod guard fires)**:
```
$env:ENVIRONMENT="production"; python -c "from app.main import app; print('should not get here')"; Remove-Item Env:ENVIRONMENT
```
→ raises RuntimeError mentioning SECRET_KEY. Then re-run the dev check to confirm clean state.

### Step 4: Seed guard

In `backend/app/initial_data.py` `main()` (file is 192-207 lines; the entry is `if __name__ == "__main__":` at the end), add at the top of the seeding function:

```python
    if settings.ENVIRONMENT == "production":
        raise SystemExit("Refusing to seed demo users into a production database")
```

(`settings` is already imported in that file — check its imports; add if missing.)

**Verify**: `grep -n "Refusing to seed" backend/app/initial_data.py` → 1 match.

### Step 5: Make compose explicit

In `docker-compose.yml`, add to BOTH the `backend` and `worker` services' `environment:` blocks:

```yaml
      ENVIRONMENT: ${ENVIRONMENT:-development}
```

This doesn't change local behavior; it makes the default visible and overridable per deployment.

**Verify**: `docker compose config` (if Docker is running; else skip — YAML edit is validated by visual inspection and `python -c "import yaml; yaml.safe_load(open('docker-compose.yml'))"` → exit 0, run from repo root with the ai_bootcamp python if PyYAML present; otherwise skip).

### Step 6: Document + tests

1. Append to `backend/.env.example` (root `.env.example`):

```
# Explicit dev-only OTP bypass: fixed code 12345 for the three seeded phones.
# Never enable in production (boot guard refuses).
DEV_OTP_BYPASS=false
```

2. Create `backend/tests/test_boot_guards.py`:

```python
"""Production boot guards (audit SEC-03/04)."""
import importlib

import pytest

from app.core.config import settings


def test_dev_boots_clean():
    # default (development) settings must not raise
    import app.main  # noqa: F401


def test_otp_bypass_disabled_by_default():
    assert settings.DEV_OTP_BYPASS is False


def test_otp_bypass_flag_gates_fixed_code(monkeypatch):
    from app.services.otp_service import OtpService
    from unittest.mock import AsyncMock

    r = AsyncMock()
    r.incr.return_value = 1
    svc = OtpService(r)

    monkeypatch.setattr(settings, "DEV_OTP_BYPASS", True)
    import asyncio
    code_on = asyncio.new_event_loop().run_until_complete(svc.request_otp("09121234567"))
    monkeypatch.setattr(settings, "DEV_OTP_BYPASS", False)
    code_off = asyncio.new_event_loop().run_until_complete(svc.request_otp("09121234567"))
    # With flag on → deterministic; with flag off → random 5-digit (astronomically unlikely equal)
    assert code_on == "12345"
    assert code_off != "12345"
```

Note: follow the async-test style already used in `backend/tests/test_auth_refresh.py` (that file uses a manual loop — acceptable here too; prefer `pytest.mark.asyncio` if the file's style allows two separate test functions instead of one).

**Verify**: `python -m pytest tests/test_boot_guards.py -q` → 3 passed. Full suite: `python -m pytest -q` → all pass.

### Step 7: Sanity-run the seed (dev only)

On this machine the dev DB already has seed data. Do NOT re-run `python -m app.initial_data` (it may duplicate users). Skip.

## Test plan

- `test_otp_bypass_disabled_by_default` — the flag defaults off.
- `test_otp_bypass_flag_gates_fixed_code` — bypass requires the explicit flag.
- `test_dev_boots_clean` — dev boot unaffected.
- Production-boot RuntimeError path is verified manually in Step 3 (hard to unit-test cleanly because settings are read at import time).
- Existing OTP/RBAC tests must remain green after the flag switch (adjust their fixtures only if they used ENVIRONMENT-dependent bypass — check `test_auth_rbac.py` for `settings.ENVIRONMENT` references first).

## Done criteria

- [ ] `settings.DEV_OTP_BYPASS` exists, defaults False, gates the fixed-code branch
- [ ] Production boot with default SECRET_KEY raises RuntimeError before serving
- [ ] Seed refuses under ENVIRONMENT=production
- [ ] Compose sets ENVIRONMENT explicitly on backend+worker
- [ ] `python -m pytest -q` all pass (≥56)
- [ ] `plans/README.md` row updated

## STOP conditions

- `main.py` has no lifespan context manager (guard placement unclear) — report.
- Many tests fail after the flag switch (≫ the ones touching OTP): the bypass was relied on more broadly than known — report instead of shotgun-patching fixtures.
- `initial_data.py` structure differs (no main function).

## Maintenance notes

- If a real production deployment ever happened with the default key, rotate that key (none known — compose defaults are dev-only).
- The bypass phone list should eventually live in one constant shared with `initial_data.py` (tracked in plans/020 TECH-14).
- Reviewers: confirm `ENVIRONMENT=production` in compose/env docs is prominently documented for the evaluator.
