# Plan 026: Token revocation on logout (server-side blocklist)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.

## Status

- **Priority**: P2 (closes the last open note from plan 024's session log: logout clears the browser session but a stolen token stays valid until natural expiry)
- **Effort**: S
- **Risk**: LOW (additive: one Redis denylist + jti claims; no existing contract is weakened — the type guards, cookie flags, CSRF middleware all stay)
- **Depends on**: plan 024 (landed — cookie auth, `get_auth_token`, logout endpoint exist)
- **Category**: security
- **Planned at**: git working tree, 2026-11-20

## Why this matters

Plan 024's logout (`backend/app/api/auth.py:192-204`) only expires the browser cookies. The JWTs themselves are stateless: a token stolen *before* logout remains mathematically valid until natural expiry (access: 60min, refresh: 7 days). The fix that matches this codebase's grain: **Redis denylist keyed by `jti`** — Redis is already the OTP/rate-limit store and the ARQ queue backend, `get_redis()` exists, and the denylist entries self-expire at the token's own expiry, so no cleanup job is ever needed.

## Current state

- `backend/app/core/security.py:9-28` — `create_access_token` / `create_refresh_token` build JWTs with `exp` + `type` claims; **no `jti`** claim yet.
- `backend/app/api/deps.py:18-34` — `get_auth_token` (Bearer → cookie fallback), `get_current_user` decodes and type-guards; **no denylist check**.
- `backend/app/api/auth.py:192-204` — `POST /logout` clears cookies only; docstring even documents the limitation.
- `backend/app/core/redis.py` — `get_redis()` shared Redis connection (same instance serves OTP service + ARQ pool).
- Tests: `backend/tests/test_cookie_auth.py` (12 cases) pins the cookie contract; baseline suite **141 passed**.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend; $env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` | 141 + new, 0 failed |
| Frontend untouched-confirm | `cd frontend; npm run typecheck` | exit 0 (confirm-only — zero frontend changes expected) |

*(Note: use the actual conda python path `C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe` — same command as every other plan.)*

## Scope

**In scope**:
- `backend/app/core/security.py` — add `jti` (uuid4) to both token types + expose token expiry from payload
- `backend/app/api/auth.py` — logout revokes both tokens' `jti` into the Redis denylist with per-token TTLs
- `backend/app/api/deps.py` — `get_current_user` checks the denylist (deny → 401)
- `backend/app/api/refresh` path — refresh also checks the denylist (revoked refresh → 401) and **rotates jti**
- `backend/tests/` — new denylist cases (extend `test_cookie_auth.py`)
- `plans/README.md` row 026

**Out of scope** (do NOT touch):
- Frontend (zero changes — the cookie contract is unchanged client-side)
- OTP service, ARQ worker, campaign dispatch
- Token TTLs / cookie names / CSRF middleware

## Git workflow

Git exists. One commit at the end: `security: revoke tokens server-side on logout via Redis jti denylist`.

## Steps

### Step 1: jti claims

`create_access_token` / `create_refresh_token`: add `to_encode.update({"jti": uuid4().hex})` (import `uuid4`). No other claim changes.

**Verify**: quick `python -c` snippet decodes a fresh token and sees `jti`.

### Step 2: denylist helpers + logout revocation

In `auth.py` (or a tiny `app/core/token_denylist.py` if the router is getting crowded — executor's choice, ≤ 40 lines either way):

1. `async def revoke_token(redis, payload)` — key `auth:denied:<jti>` with `ex = seconds-until-payload["exp"]` (TTL = remaining life; entry dies exactly when the token would have anyway).
2. `async def is_revoked(redis, payload)` — `EXISTS` check.
3. `POST /logout`: accept `request: Request` + `redis = Depends(get_redis)`; decode both cookies (`peyvand_access`, `peyvand_refresh` — names from `auth.py` constants) if present, revoke each with its own remaining TTL; malformed/expired tokens are silently ignored (logout must never fail because of a bad cookie); then clear cookies as today. Update the docstring.
4. `POST /refresh`: after decode + type guard, `is_revoked` → 401; on success **rotate**: revoke the old refresh jti, issue new tokens (new jti each), set cookies as today.

**Verify**: import check; new tests pass (Step 4).

### Step 3: denylist check in get_current_user

`deps.py get_current_user`: after the type guard, `is_revoked(redis, payload)` → 401 (same shape as the existing 401, `headers={"WWW-Authenticate": "Bearer"}`). Needs `redis: Redis = Depends(get_redis)`.

**Verify**: import check; suite green (Step 4).

### Step 4: tests (extend test_cookie_auth.py)

1. `test_logout_revokes_access_token` — login (verify) → use access token/cookie on `/auth/me` → 200; logout → same `/auth/me` with the same cookie → 401.
2. `test_logout_revokes_refresh_token` — logout → `/auth/refresh` with the same refresh cookie → 401.
3. `test_refresh_rotates_jti` — `/auth/refresh` → 200 → old refresh cookie again → 401 (old jti revoked), new cookie → 200.
4. `test_revocation_survives_no_redis_is_not_a_case` — skip this; instead: `test_bearer_client_unaffected_when_not_logged_out` — Bearer auth still works for a token never revoked (guards against over-blocking).
5. `test_logout_without_cookies_succeeds` — logout with no cookies → 200 `{"ok": true}` (idempotent logout).

**Verify**: targeted file green; full suite 141+5=**146 passed**, 0 failed.

### Step 5: gates + tracker + commit

1. Full backend suite → 146 passed. `cd frontend; npm run typecheck` → exit 0 (confirm-only).
2. `plans/README.md` row 026 → DONE (add row if missing + wave 6 line).
3. Commit staging only explicit paths.

## Test plan

The 5 new cases + the 12 existing cookie cases + full 146-test suite. No frontend gates needed beyond typecheck-confirm (client contract unchanged).

## Done criteria

- [ ] Both token types carry `jti`; logout revokes both into Redis with per-token TTLs
- [ ] `/auth/refresh` checks the denylist and rotates jti (old refresh → 401 after rotation)
- [ ] `get_current_user` denies revoked jti → 401; never-revoked Bearer clients unaffected
- [ ] 5 new tests pass; full suite 146 passed
- [ ] Tracker row 026 DONE; one commit

## STOP conditions

- `get_redis()` is not usable in request context (dependency wiring differs from otp_service's usage) — report; do not restructure Redis access for this.
- Any existing test asserts an exact JWT claim set (would break on `jti` addition) — report the conflict.
- Redis denylist check adds measurable latency concerns — out of scope; note it in the report, do not cache-profile.

## Maintenance notes

- Denylist keys die by TTL = token remaining life — zero cleanup jobs, zero table migrations.
- A DB-persistent blocklist is NOT needed for this scale; Redis restart clears the denylist (acceptable: tokens are short-lived; note in report).
- After this plan, plan 024's session-log note "logout = cookie expiry only" is closed.
