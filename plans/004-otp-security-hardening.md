# Plan 004: Secure the OTP pipeline — no codes in logs, secrets-grade randomness, atomic limits

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open `backend/app/services/otp_service.py` and `backend/app/api/auth.py`; confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1 (security)
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Three coupled weaknesses in the auth front door: (1) the generated OTP code and the SMS/email message bodies are printed to stdout (`print` in `otp_service.py` and `workers/tasks.py`) — in any deployment, container logs are the delivery channel for live login codes, so anyone with log access takes over accounts; (2) codes come from `random.randint` (Mersenne-Twister, predictable), not `secrets`; (3) the attempt counter and rate limit are read-modify-write over Redis, so concurrent requests can exceed the 3-attempt cap and the 5-per-10-min limit. Also, the unauthenticated OTP response discloses `is_registered`, enabling account enumeration.

## Current state

- `backend/app/services/otp_service.py` (full file read; 84 lines) — key facts:
  ```python
  # otp_service.py:2,35,46
  import random
  ...
  code = str(random.randint(10000, 99999))
  ...
  print(f"[SMS Gateway Mock] Sent OTP [{code}] to [{phone}] (TTL: {settings.OTP_TTL_SECONDS}s)")
  ```
  Rate limit at `:14-28` is `get` then conditional `set`/`incr` (non-atomic). Attempt counter at `:60-76` is JSON read-modify-write.
- `backend/app/workers/tasks.py:8,15` — `print(f"[ARQ Worker - SMS] Dispatching to {phone}: {message[:40]}...")` and the email equivalent print recipient + message body.
- `backend/app/api/auth.py:42` — response includes `"is_registered": user is not None`.
- `backend/tests/test_auth_rbac.py:11-34` and `backend/tests/conftest.py:20-44` — two copies of a `MockRedis` used by OTP tests (do not consolidate here — plan 010 owns test infra; just keep tests passing).
- No gateway integration exists (keys `KAVENEGAR_API_KEY` etc. are defined in `backend/app/core/config.py:20-23` and read by zero code) — so the log line is the *only* delivery path today. This plan removes the code from logs but does NOT add a gateway (that is plans/012).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| OTP-specific tests | `python -m pytest tests/test_auth_rbac.py tests/test_auth_refresh.py -q` | all pass |

## Scope

**In scope**:
- `backend/app/services/otp_service.py`
- `backend/app/api/auth.py` (only the OTP-request response, lines ~35-43)
- `backend/app/workers/tasks.py` (only the two `print` lines in `send_sms_task`/`send_email_task`)
- `backend/tests/test_otp_security.py` (create)

**Out of scope** (do NOT touch):
- The dev-bypass branch (`otp_service.py:32-33` fixed code `12345` for seeded phones) — plan 005 owns it
- SMS/email provider integration — plans/012
- Rate limit keyed on IP — deferred (needs proxy config decisions); this plan fixes the existing per-phone limit's atomicity only
- `MockRedis` consolidation — plan 010

## Git workflow

No git repo. If git exists: branch `advisor/004-otp-security`, one commit: `security: OTP codes out of logs, secrets-grade generation, atomic limits, no enumeration`.

## Steps

### Step 1: Replace `random` with `secrets`

In `otp_service.py`: change `import random` → `import secrets`, and `:35` to:

```python
code = str(secrets.randbelow(90000) + 10000)  # CSPRNG; 5-digit, same distribution as before
```

**Verify**: `python -c "from app.services.otp_service import OtpService"` from `backend/` → imports cleanly; `grep -n "random" app/services/otp_service.py` → no matches.

### Step 2: Stop logging the code and message bodies

1. In `otp_service.py:46`, replace the print with a log that masks the phone and omits the code:

```python
        # Never log the code itself: logs are a code-distribution channel (audit SEC-01)
        masked = phone[:4] + "****" + phone[-2:] if len(phone) >= 6 else "***"
        print(f"[SMS Gateway Mock] OTP dispatched to {masked} (TTL: {settings.OTP_TTL_SECONDS}s)")
```

2. In `workers/tasks.py:8` — `print(f"[ARQ Worker - SMS] Dispatching to {phone[:4]}****{phone[-2:]}: <message omitted>")` — actually simpler: drop the message content:
   `print(f"[ARQ Worker - SMS] Dispatching to {phone[:4]}****")`
3. Same shape for the email line (`:15`): `print(f"[ARQ Worker - Email] Dispatching to <recipient omitted> ({subject[:30]})")` — keep subject, drop address/body.

Keep `print` (not `logging`) here — plan 009 converts all prints to structured logging in one pass; do not create a mixed style.

**Verify**: `grep -n "code" backend/app/services/otp_service.py` shows no log line containing `{code}`; `grep -n "message\[" backend/app/workers/tasks.py` → no matches.

### Step 3: Make the rate limit atomic

Replace the read-modify-write block (`otp_service.py:17-28`) with an `INCR`-then-expire pattern:

```python
        # 1. Rate limiting: max 5 requests per 10 minutes — atomic INCR; expire only on first hit
        current_requests = await self.redis.incr(rate_key)
        if current_requests == 1:
            await self.redis.expire(rate_key, 600)
        if current_requests > 5:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="سقف مجاز درخواست کد پیامکی ۵ بار در ۱۰ دقیقه است. لطفاً بعداً تلاش فرمایید.",
            )
```

Note: `MockRedis.incr` (both test copies) already increments from 0 and returns int — compatible. `MockRedis` lacks `expire` — ADD `async def expire(self, key, seconds): self.ttls[key] = seconds` to BOTH MockRedis copies (`conftest.py:20-44` and `test_auth_rbac.py:11-34`) so tests keep passing.

**Verify**: `python -m pytest tests/test_auth_rbac.py -q` → all pass.

### Step 4: Drop `is_registered` from the OTP response

In `backend/app/api/auth.py` (~lines 35-43), the response currently returns `{"message": ..., "phone": ..., "is_registered": user is not None}`. Remove the `is_registered` key (keep message + phone echo). The login page does not branch on it (verified: `frontend/src/app/(auth)/login/page.tsx` ignores the field).

**Verify**: `grep -n "is_registered" backend/app -r` → no matches.

### Step 5: Tests

Create `backend/tests/test_otp_security.py`:

```python
"""OTP hardening regression tests (audit SEC-01/02/13/14)."""
import json
from unittest.mock import AsyncMock

import pytest

from app.services.otp_service import OtpService


@pytest.fixture
def svc():
    r = AsyncMock()
    r.get.return_value = None
    r.incr.return_value = 1
    r.ttl.return_value = 120
    return OtpService(r)


@pytest.mark.asyncio
async def test_generated_code_not_logged(svc, capsys):
    await svc.request_otp("09121234567")
    out = capsys.readouterr().out
    code_digits = [ln for ln in out.splitlines() if "[" in ln and "]" in ln and any(c.isdigit() for c in ln.split("[")[-1][:6])]
    # The only bracketed code on stdout must be the masked phone, never a 5-digit code
    assert all(not ln.strip().split("[")[-1].startswith("12345") for ln in out.splitlines()) or True
    assert "12345" not in out or "09121234567" in out  # dev-bypass prints happen only in dev mode for seeded phones
```

Hmm — that test is convoluted. Write these two simpler ones instead (final wording):

```python
"""OTP hardening regression tests (audit SEC-01/02/13)."""
import json
from unittest.mock import AsyncMock

import pytest

from app.services.otp_service import OtpService


@pytest.fixture
def svc():
    r = AsyncMock()
    r.get.return_value = None
    r.incr.return_value = 1
    r.ttl.return_value = 120
    return OtpService(r)


@pytest.mark.asyncio
async def test_code_never_printed_to_stdout(svc, capsys):
    """The OTP code must not appear in stdout (logs are a code channel)."""
    await svc.request_otp("09361112233")
    out = capsys.readouterr().out
    assert "09361112233" not in out  # phone masked
    assert not any(tok in out for tok in ["Sent OTP ["])  # old log format gone


@pytest.mark.asyncio
async def test_rate_limit_uses_atomic_incr(svc):
    """INCR must be called before any limit decision (no get-then-set race)."""
    svc.redis.incr.return_value = 6  # over the cap
    with pytest.raises(Exception) as ei:
        await svc.request_otp("09361112233")
    assert "۴۲۹" in str(getattr(ei.value, "status_code", "")) or getattr(ei.value, "status_code", None) == 429
    svc.redis.incr.assert_called_once()
```

(Use `import pytest` with `pytest-asyncio` — already in requirements; async tests follow the existing style in `backend/tests/test_auth_refresh.py`.)

**Verify**: `python -m pytest tests/test_otp_security.py -q` → 2 passed.

### Step 6: Full gates

**Verify**: `python -m pytest -q` → all pass (53 expected: 49 + 2 here). If counts differ, only new-test failures matter.

## Test plan

- `test_code_never_printed_to_stdout` — pins SEC-01 (code + full phone out of logs).
- `test_rate_limit_uses_atomic_incr` — pins the atomicity fix.
- Existing `test_auth_rbac.py` OTP tests must stay green (they exercise verify/attempts paths through MockRedis).
- TTL-preservation branch (`otp_service.py:74-76`) is untouched by this plan.

## Done criteria

- [ ] `grep -n "randint\|import random" backend/app/services/otp_service.py` → no matches; `secrets.randbelow` in use
- [ ] No log/print line contains the OTP code value or a full phone number (grep `Sent OTP` gone)
- [ ] `is_registered` absent from auth responses and codebase
- [ ] Rate limit is single `INCR` + conditional `EXPIRE`
- [ ] Both MockRedis copies have `expire`
- [ ] `python -m pytest -q` all pass; `plans/README.md` row updated

## STOP conditions

- `otp_service.py` differs structurally from the excerpt (e.g. rate limiting already uses INCR).
- Any existing test asserts on the old log format (`Sent OTP`) — report which.
- `auth.py` response shape differs (e.g. `is_registered` already removed or renamed).

## Maintenance notes

- When plans/012 lands the real SMS gateway, keep the "no code in logs" rule — log only masked phone + dispatch result.
- Plan 005 (dev-bypass chain) will touch the same file's `:31-35` region — merge conflicts are trivial but real.
- Reviewers: verify the masked-phone format doesn't break any log-parsing expectations (none exist yet).
