# Plan 009: Global exception logging, structured logger, and observability minimum

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (behavior-preserving; only diagnostics change. One care point: never log OTP codes or full phone numbers — privacy rule in AGENTS.md §۵)
- **Depends on**: none (do before or after plans/004 — if 004 landed, its print lines are already safe)
- **Category**: bug / dx
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Every unhandled server error returns a generic Persian 500 while logging **nothing** — the global handler's comment says "Log uncaught exception safely" but its body never logs, so production 500s are undebuggable. Around it: ~20 `print()` sites across services/workers with no levels, and automation failures wrapped in bare `except Exception: pass` (three sites) with zero trace. This plan makes the app diagnosable: real logging module usage, exception tracebacks on 500s, and error logs instead of silent swallows.

## Current state

- `backend/app/main.py:105-111` — the broken handler:
  ```python
  @app.exception_handler(Exception)
  async def global_exception_handler(request: Request, exc: Exception):
      # Log uncaught exception safely
      return JSONResponse(
          status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
          content={"detail": "خطای غیرمنتظره‌ای رخ داد. لطفاً با پشتیبانی تماس بگیرید."}
      )
  ```
- Silent swallows — `backend/app/services/lead_service.py:189-190` and `backend/app/services/deal_service.py:223-224,269-270,311-312`:
  ```python
  except Exception:
      pass
  ```
  around `AutomationEngine.execute_event(...)` calls. (deal_service.py has the same block copy-pasted 3× — dedup into a helper here while touching it.)
- Print sites (audit inventory): `main.py:25,28` (lifespan), `workers/worker.py:11,15`, `workers/tasks.py:8,15,21,38` (campaign dispatch), `services/automation_service.py:20,92`, `services/otp_service.py:46`, `initial_data.py` (~8 sites). Only `api/campaigns.py:1,17` uses real `logging` (module-level `logger = logging.getLogger(__name__)` + `logger.warning(...)`) — that is the in-repo exemplar.
- No request-ID middleware; no uvicorn log config (`backend/Dockerfile:12` default flags).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Boot check | `python -c "from app.main import app; print('boot ok')"` from `backend/` | boot ok |

## Scope

**In scope**:
- `backend/app/main.py` — logging setup + exception handler + request-ID middleware
- `backend/app/services/lead_service.py`, `deal_service.py` — automation error boundaries log instead of pass; dedupe the 3 deal blocks into one helper
- `backend/app/workers/tasks.py`, `workers/worker.py`, `services/automation_service.py`, `services/otp_service.py`, `initial_data.py` — print → logger (mechanical)
- `backend/tests/test_exception_logging.py` (create)

**Out of scope** (do NOT touch):
- Log-aggregation infrastructure, uvicorn access-log formats, Docker log drivers — ops-level, later
- User-facing error messages (the Persian 500 text stays exactly as-is)
- `api/campaigns.py` (already correct — use as pattern only)
- OTP code values or full phone numbers must NOT enter any log line (AGENTS.md §۵) — keep plan 004's masking if it landed; if not, apply masking here for the otp_service line

## Git workflow

No git repo. If git exists: branch `advisor/009-exception-logging`, one commit: `feat: structured logging, exception tracebacks on 500s, request IDs`.

## Steps

### Step 1: Configure logging in main.py

At the top of `backend/app/main.py` (after imports):

```python
import logging
import uuid as uuid_mod

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s [%(request_id)s] %(message)s",
)
logger = logging.getLogger("peyvand")
```

Note: `%(request_id)s` requires a log record attribute; simplest robust approach without a filter class is to SKIP the custom format field and use `format="%(asctime)s %(levelname)s %(name)s %(message)s"` — the request ID goes into the message text via the middleware (Step 3). Keep it simple:

```python
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
```

**Verify**: `python -c "from app.main import app; print('boot ok')"` → ok.

### Step 2: Fix the global exception handler

Replace the body of `global_exception_handler`:

```python
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Log uncaught exception safely — traceback must reach the logs (audit CORRECTNESS-08)
    logger.exception(
        "Unhandled exception on %s %s: %s",
        request.method, request.url.path, exc,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "خطای غیرمنتظره‌ای رخ داد. لطفاً با پشتیبانی تماس بگیرید."},
    )
```

**Verify**: `python -m pytest tests/ -q` → all pass. (`test_health.py` uses ASGITransport without lifespan — unaffected.)

### Step 3: Request-ID middleware

In `main.py`, after the CORS middleware registration, add:

```python
@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = uuid_mod.uuid4().hex[:12]
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    return response
```

(Logging the rid per request would need contextvars — out of scope; the header alone gives support a correlation handle. One line of comment explaining that.)

**Verify**: boot ok; pytest green.

### Step 4: Log instead of swallow in automation boundaries

1. In `backend/app/services/deal_service.py`, the `try/except Exception: pass` around AutomationEngine appears 3× (deal create ~:211-224, stage transition ~:257-270, second transition path ~:299-312). Extract a helper on the service (or module function):

```python
    async def _fire_deal_event(self, event_trigger: str, deal_data: dict) -> None:
        # One failed automation dispatch never breaks the triggering request (FR boundary)
        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(self.db).execute_event(event_trigger, deal_data)
        except Exception:
            import logging
            logging.getLogger(__name__).exception(
                "automation event %s failed for deal payload keys=%s", event_trigger, list(deal_data.keys()),
            )
```

and replace the three inline blocks with `await self._fire_deal_event("on_deal_created", deal_data)` etc. (Preserve each call site's payload construction exactly.)

2. Same shape in `backend/app/services/lead_service.py:177-190` — add the `logging` import + `.exception(...)` instead of `pass`.

3. In `backend/app/services/automation_service.py:90-92` — the existing `except Exception as exc:` already prints; convert to `logger.exception(...)` with a module logger.

**Verify**: `grep -n "except Exception" backend/app/services/deal_service.py` → matches all end in `.exception(` or have no bare `pass`. `grep -rn "pass$" backend/app/services/*.py` → no bare-swallow remains on the automation paths.

### Step 5: Convert remaining prints to logger

Mechanical pass — for each file, add `import logging` + `logger = logging.getLogger(__name__)` at module top (if not present), then:

| File | Sites | Level |
|---|---|---|
| `main.py` | `:25,28` lifespan | info |
| `workers/worker.py` | `:11,15` | info |
| `workers/tasks.py` | `:8,15,21,38` | info; failure prints → error |
| `services/automation_service.py` | `:20` recursion safeguard | warning |
| `services/otp_service.py` | `:46` dispatch line | info — **keep plan 004's masked-phone format; never include the code** |
| `initial_data.py` | ~8 sites | info |

Do NOT change message content beyond log-syntax (keep Persian text where present; it is fine in logs).

**Verify**: `grep -rn "print(" backend/app --include="*.py"` → only acceptable leftovers (none expected; if `pip`/tools print elsewhere, ignore — app code only).

### Step 6: Test

Create `backend/tests/test_exception_logging.py`:

```python
"""Global 500 handler must log the traceback (audit CORRECTNESS-08)."""
import logging

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_unhandled_exception_returns_persian_500(caplog):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # /health exists; force an error path via a route that raises is not available,
        # so instead call the handler directly:
        pass


def test_global_handler_logs_and_returns_500(caplog):
    from app.main import global_exception_handler
    from unittest.mock import MagicMock

    req = MagicMock()
    req.method = "GET"
    req.url.path = "/api/v1/x"

    with caplog.at_level(logging.ERROR):
        import asyncio
        resp = asyncio.new_event_loop().run_until_complete(
            global_exception_handler(req, RuntimeError("boom"))
        )
    assert resp.status_code == 500
    assert any("boom" in rec.message or "Unhandled exception" in rec.message for rec in caplog.records)
```

(The first test is intentionally a placeholder-free version: keep only the direct-handler test. Do not ship dead code — remove the first function if you keep the second.)

**Verify**: `python -m pytest tests/test_exception_logging.py -q` → passes. Full suite green.

## Test plan

- Direct-handler test asserts 500 + log record containing the exception.
- Existing suite green (print→logging is behavior-neutral).
- Manual: start backend, hit a deliberately broken route (or temporarily raise in a test route — revert before commit), observe traceback in console with timestamp/level.

## Done criteria

- [ ] Global handler logs `logger.exception(...)`; 500 response text unchanged
- [ ] `X-Request-ID` header present on responses
- [ ] No bare `except Exception: pass` on automation paths; deal_service deduped to one helper
- [ ] `grep -rn "print(" backend/app --include="*.py"` → 0 app-code matches
- [ ] pytest green; `plans/README.md` row updated

## STOP conditions

- `logging.basicConfig` conflicts with an existing logging config (none known).
- The deal_service automation blocks differ from the described pattern (payload shapes changed).
- Converting otp_service's print to logging without plan 004's masking would leak codes — if 004 hasn't run, mask here; if 004 has run, preserve its format.

## Maintenance notes

- Future: structured JSON logs + contextvars-based request-ID-in-every-line when ops needs it; keep simple format for now (Docker logs are the consumer).
- Reviewers: check no log line contains OTP codes, full phone numbers, or SMS message bodies (privacy rule AGENTS.md §۵).
- plans/012 (gateway) should log provider message IDs at info and failures at error — this plan establishes the logger conventions it will follow.
