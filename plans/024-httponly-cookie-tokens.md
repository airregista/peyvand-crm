# Plan 024: HttpOnly cookie tokens (closes SEC-12 localStorage exposure)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: Plans were written against the working tree of 2026-11-20. Re-open the files below and confirm excerpts still match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2 (closes known-gap #2 — SEC-12, deferred since the audit with "revisit after plans/017 and 012"; both landed)
- **Effort**: M (new backend cookie endpoints + full frontend token-plumbing swap)
- **Risk**: MED (auth is the hot path; but the safety net is real: vitest token-refresh suite + 120 backend tests + live smoke)
- **Depends on**: plans 017 (vitest refresh tests exist), 004 (OTP hardening landed), 010 (DB fixtures)
- **Category**: security
- **Planned at**: git working tree, 2026-11-20

## Why this matters

Tokens live in `localStorage` (`peyvand_access_token` / `peyvand_refresh_token`). Any future XSS sink = full account theft. The audit classified this MED near-term (no XSS sink exists today; React escaping intact) and deferred it pending an HttpOnly-cookie backend endpoint — the revisit condition (plans 017 and 012) is now satisfied. HttpOnly cookies are unreadable by JavaScript, making XSS token theft structurally impossible.

## Current state

- Backend — `backend/app/api/auth.py`: `POST /login` returns `{access_token, refresh_token, ...}` JSON (refresh created at :79); `POST /refresh` (`:96-103`) accepts `TokenRefreshResponse`-style body with `refresh_token` and returns new access; `get_current_user` deps read `Authorization: Bearer` header (`deps.py:35` guards token type).
- Frontend — `frontend/src/lib/api.ts`: `TOKEN_KEY`/`REFRESH_KEY` localStorage keys; `getAccessToken()` (:9), `setTokens()` (:19), `clearTokens()` (:34); `apiFetch` attaches `Authorization` header from `getAccessToken()`; on 401 → single-flight `refreshPromise` → `doRefreshToken` POSTs `/auth/refresh` with body `{refresh_token}` → `setTokens(data.access_token)`; failed refresh → `clearTokens()` + `/login` redirect. `downloadBlob` mirrors the same fallback (`:154-173`).
- Frontend — `auth-context.tsx` imports `setTokens/clearTokens/getAccessToken` from api.ts (only consumer besides api.ts internals).
- vitest — `frontend/src/lib/__tests__/api.test.ts` pins the refresh contract: single-flight concurrent-401s, retry-after-refresh, failed-refresh → `localStorage` cleared + `/login`, downloadBlob dead-refresh fallback. These tests are the contract this plan must MIGRATE, not weaken.
- CSRF posture: all endpoints are Bearer-header; no cookies exist today, so no CSRF surface yet — **this plan introduces cookies, so CSRF protection comes with them** (see Step 3).
- CORS — `settings.CORS_ORIGINS` landed in plan 021 (needs `allow_credentials=True` once cookies flow).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend; $env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` | all pass (120 + new) |
| Frontend gates | `cd frontend && npm run typecheck && npm run lint && npm run build && npm test` | all exit 0 |
| Live smoke | `docker compose up -d --build` → login via OTP bypass | cookies set; protected pages render; logout clears |

## Scope

**In scope**:
- `backend/app/api/auth.py` — cookie-setting login/refresh/logout endpoints (+ `response_model` adjustments)
- `backend/app/core/config.py` — cookie flags (secure/samesite) as settings
- `backend/app/api/deps.py` — `get_current_user` reads cookie as fallback after Bearer
- `backend/app/main.py` — CORS `allow_credentials=True`
- `backend/tests/` — new cookie-auth tests
- `frontend/src/lib/api.ts` — token storage layer swap (cookie-first, localStorage none)
- `frontend/src/lib/auth-context.tsx` — drop setTokens/clearTokens usage
- `frontend/src/lib/__tests__/api.test.ts` + setup — migrate refresh tests to cookie contract
- `plans/README.md` row 024

**Out of scope** (do NOT touch):
- OTP/login UX flow itself (plan 004 semantics stay)
- AI drawer, campaigns, calendar — zero UI changes; auth is plumbing
- Token TTLs / JWT claims structure (could ride along but keep the diff minimal)

## Git workflow

Git exists. One commit at the end: `security: move auth tokens to HttpOnly cookies (closes SEC-12)`.

## Steps

### Step 1: Backend — cookie endpoints

1. `config.py` add: `COOKIE_SECURE: bool = False` (True in prod — tie to ENVIRONMENT), `COOKIE_SAMESITE: str = "lax"`, `COOKIE_DOMAIN: str | None = None`.
2. `auth.py`:
   - `POST /login`: keep JSON body response for compatibility of non-cookie clients? NO — single source of truth: set cookies `peyvand_access` (HttpOnly, Secure per env, SameSite=lax, short max-age) and `peyvand_refresh` (HttpOnly, longer max-age, path=`/api/v1/auth` scope) via `response.set_cookie(...)`; body may still return a minimal user payload, but NOT the raw tokens.
   - `POST /refresh`: read refresh token from the cookie (`request.cookies.get("peyvand_refresh")`) — keep accepting body `refresh_token` as fallback for one release? NO — clean cut, cookie only; response sets NEW access cookie (and rotates refresh cookie), returns `{ok: true}`-style minimal body.
   - `POST /logout` (new if absent): clear both cookies server-side (`response.delete_cookie`); if a token blocklist exists use it, else cookie expiry is the mechanism — check what exists.
3. `deps.py` `get_current_user`: try `Authorization: Bearer` first (keeps API/script clients working), fallback to access cookie. Preserve the :35 token-type guard for both sources.

**Verify**: `python -c` import check; new pytest cases: login sets both cookies with HttpOnly flags; refresh works from cookie alone; logout clears; Bearer path still authenticates; wrong-type refresh cookie rejected (deps guard).

### Step 2: Backend — CSRF for cookie auth

Cookie auth without CSRF protection reintroduces a worse vulnerability than the one being fixed. Minimal correct defense for this API shape (JSON-only, SameSite=lax):
1. Require `Content-Type: application/json` on all cookie-authenticated mutating endpoints (SimpleRequestIsolation-style check) — a middleware in `main.py` that 403s mutating requests whose auth came from cookie and content-type isn't JSON (form posts from other origins can't set that header cross-origin without CORS preflight).
2. CORS: `allow_credentials=True` + explicit origins from `settings.CORS_ORIGINS` (never `*`).

**Verify**: pytest case: cookie-authed POST with `text/plain` body → 403; same request JSON → passes.

### Step 3: Frontend — storage swap

1. `api.ts`: delete `TOKEN_KEY`/`REFRESH_KEY`/`getAccessToken`/`setTokens`/`clearTokens` localStorage implementations. Replace with cookie-mode plumbing:
   - `apiFetch`: drop the `Authorization` header (cookie rides automatically with `credentials: "same-origin"` — default for same-origin fetch); on 401 → single-flight refresh → retry → on dead refresh redirect `/login` (this contract is already test-pinned — keep the shape).
   - `doRefreshToken`: POST `/auth/refresh` with NO body tokens (cookie-only) — `credentials` default suffices.
   - `login`/`logout` calls: no token storage afterwards; logout now also calls backend `POST /auth/logout`.
2. `auth-context.tsx`: remove `setTokens`/`clearTokens` imports/calls; session bootstrap becomes "call a cheap authed endpoint (e.g. `/auth/me` if exists, else a lightweight one) and see if 200".

**Verify**: `npm run typecheck` exit 0 — grep `localStorage` in `src/lib` → only test-setup bridge remains.

### Step 4: Migrate vitest contract

`api.test.ts`: replace localStorage-centric assertions with fetch/cookie-centric ones:
- mock fetch: 401 → refresh POST (assert NO body refresh_token, assert retry happens) → 200; concurrent 401s still single-flight (unchanged logic, new surface).
- failed refresh → redirect `/login` (no localStorage assertions — assert no retry loop + redirect).
- downloadBlob fallback: same swap.
- Setup: the Node-26 jsdom localStorage bridge (`__tests__/setup.ts`) may become dead — remove if nothing reads it.

**Verify**: `npm test` → all pass; count ≥ 5 (no coverage loss).

### Step 5: Live smoke + tracker + commit

1. `docker compose up -d --build` → login via OTP bypass → confirm `Set-Cookie` headers (HttpOnly visible in devtools/network), protected pages render, refresh actually re-issues (shorten access TTL in dev if needed to observe), logout clears cookies and redirects.
2. Full backend pytest + frontend battery green.
3. `plans/README.md` row 024 → DONE; append it to the wave list (wave 5).
4. Commit: `security: move auth tokens to HttpOnly cookies (closes SEC-12)`.

## Test plan

- Backend: cookie set/refresh/logout/Bearer-fallback/CSRF-403 cases (new test file `test_cookie_auth.py`).
- Frontend: migrated vitest contract (single-flight, retry, fallback) with zero localStorage.
- Live compose smoke: real cookies in real browser.

## Done criteria

- [ ] Backend login/refresh/logout set/clear HttpOnly cookies; no token in any JSON response body (grep `access_token` in auth.py response models → gone)
- [ ] `get_current_user` accepts Bearer OR cookie; deps type-guard applies to both
- [ ] CSRF content-type check lands with CORS credentials
- [ ] Frontend: zero token localStorage reads/writes; vitest contract migrated, all green
- [ ] Full battery green: pytest (120+new) / typecheck / lint / build / vitest
- [ ] Live smoke: login→refresh→logout round-trip in real browser
- [ ] `plans/README.md` row 024 DONE; one commit

## STOP conditions

- Any existing consumer of `apiFetch` depends on explicit Authorization headers for cross-origin use (report; cookie scope decision needed).
- The `deps.py` type-guard pattern can't cover the cookie path without weakening (e.g. refresh token accepted as access) — STOP; security boundary is non-negotiable.
- Vitest single-flight semantics break under cookie mode in a way that needs mocking redesign beyond migration — report the conflict.
- Backend `/auth/me` or session-bootstrap endpoint absent and a new one is needed → that's fine, but if it requires schema/permission decisions beyond auth plumbing, report first.

## Maintenance notes

- Script clients / future mobile app can still use Bearer (deps fallback) — document in `docs/05-deployment/env-setup.md` if you touch docs.
- Keep `COOKIE_SECURE=False` only for local dev; compose production env sets True (mirror plan 021's ENVIRONMENT wiring).
- After this plan, the known-gap list shrinks to: text/plain upload softening (plan 025).
