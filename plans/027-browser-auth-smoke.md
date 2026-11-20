# Plan 027: Browser-level auth smoke (real OTP login through the real UI)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.

## Status

- **Priority**: P3 (closes the second open note from plan 024's session log: cookie auth was verified at HTTP level + 12 backend tests, but never by a real browser doing a real OTP login)
- **Effort**: S
- **Risk**: LOW (pure verification — no production code changes; the only writes are this tracker row and the session-log entry)
- **Depends on**: plan 024 (landed — cookie auth live), plan 021 (compose one-command bring-up)
- **Category**: verification
- **Planned at**: git working tree, 2026-11-20

## Why this matters

Every auth change so far was proven by backend tests + HTTP-level smoke. What neither covers: the browser itself storing/sending the HttpOnly cookies, the login UI consuming the new token-free response, `auth-context.tsx` bootstrapping via `/auth/me`, and the dashboard actually rendering a real session. This plan walks one real OTP login through the real UI in a real browser and records the evidence.

## Current state

- Compose stack (5 services) is up and healthy; frontend :3000, backend :8000.
- Login page: `frontend/src/app/(auth)/login/page.tsx` — phone entry → `POST /otp/request` → code entry → `POST /otp/verify` → cookies set by backend, body carries user payload only.
- OTP codes are stored in Redis (`otp_service`, key prefix visible in `backend/app/services/otp_service.py`) with TTL 120s; sandbox mode does NOT log codes (plan 004), and this dev compose has no `DEV_OTP_BYPASS` — the executor reads the code from Redis via `docker exec peyvand_redis redis-cli ...` (plan 024's smoke precedent). Code never goes into any committed file.
- Browser tooling available to the executor agent: in-session browser tools (tabs, snapshot, click, type). Fallback if unusable: report BLOCKED with the exact tool failure.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Bring up stack | `docker compose up -d --build` (only if not already healthy) | 5 services healthy |
| Read OTP from Redis | `docker exec peyvand_redis redis-cli KEYS "otp*"` then `GET <key>` | code JSON visible |
| Frontend | browser: `http://localhost:3000/login` | login form renders |

## Scope

**In scope**:
- Browser session evidence: screenshots + accessibility snapshots at each stage (login form, phone submit, code submit, dashboard, logout)
- `docs/04-implementation-log/` session-log entry (evidence-only; NO phone number, NO OTP code value in any committed file)
- `plans/README.md` row 027

**Out of scope** (do NOT touch):
- Any production code — this plan has zero code diffs. If it needs one, that's a STOP condition (report the bug instead).
- `docker-compose.yml`, backend/frontend config

## Git workflow

Git exists. One commit at the end: `docs: browser-level auth smoke evidence for cookie login`.

## Steps

### Step 1: Stack health

`docker compose ps` — all 5 services healthy (backend "healthy", frontend serving :3000 → 200). Bring up if needed.

### Step 2: Real login through the UI

1. Open a browser tab to `http://localhost:3000/login`. Snapshot: form renders (phone field + submit).
2. Type a dev phone number the OTP flow will accept (the OTP service accepts any well-formed Iranian mobile in dev/sandbox; use an obviously synthetic number like `09120000001`).
3. Click submit → expect the code-entry step. Screenshot.
4. Read the code from Redis: `docker exec peyvand_redis redis-cli KEYS "otp*"` → `GET` the matching key (JSON with the hashed/stored code — if the stored value is a hash rather than the raw code, that is plan 004's security design working; in that case use the dev-OTP-bypass if configured, else STOP and report — do NOT try to reverse the hash).
5. Type the code, submit. Expect redirect to the dashboard. Screenshot.

### Step 3: Session assertions in the browser

1. Dashboard renders real data (no white-screen).
2. Navigate 2 more pages (e.g. customers, pipeline) — both render.
3. Browser devtools/network: confirm request to `/auth/me` carried **no Authorization header** and succeeded 200 (cookie did the work) — via the browser tool's network capture if available, else via backend access log (`docker compose logs backend --tail 50`).
4. Click logout (or `POST /auth/logout` from the page's own button) → back at login; dashboard revisit → redirected to login (session really ended).

### Step 4: Evidence + tracker + commit

1. Session-log entry in `docs/04-implementation-log/2026-11-20-plan027-browser-smoke.md`: what was clicked, what rendered, cookie behavior observed, screenshots' paths (if saved), the one limitation (Redis code readability) — **no phone, no code value, no token strings**.
2. `plans/README.md` row 027 → DONE (wave 6).
3. Commit: only the log file + tracker row.

## Test plan

This plan IS a test. Its pass criteria are the Step 2/3 assertions.

## Done criteria

- [ ] Real OTP login through the real UI completes to a rendered dashboard
- [ ] `/auth/me` works with cookie only (no Authorization header) in the real browser
- [ ] Logout ends the session for real (dashboard revisit → login)
- [ ] Evidence recorded in session log (no secrets); tracker row 027 DONE; one commit

## STOP conditions

- The OTP stored in Redis is hashed and no dev bypass exists → the code cannot be recovered without weakening plan 004's design — report BLOCKED with the exact Redis key/value shape (values redacted).
- Any UI element of the login flow is broken by plan 024's frontend swap → report the exact breakage + screenshot; that's a production bug, not a smoke failure (a bug fix becomes a NEW plan, not this one).
- Browser tools unavailable/failing → report; do not hand-simulate.

## Maintenance notes

- After this plan, BOTH plan-024 session-log notes are closed (revocation via plan 026, real-browser proof via this plan).
- The Redis OTP-read trick is smoke-only; never write it into test fixtures (tests must never depend on raw codes — plan 004's rule).
