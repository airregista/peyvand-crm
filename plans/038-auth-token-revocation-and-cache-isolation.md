# Plan 038: Auth Token Revocation, Query Param Hardening, and Cache Isolation

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- frontend/src/lib/auth-context.tsx backend/app/api/auth.py backend/app/api/deps.py`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. In `frontend/src/lib/auth-context.tsx:68-72`, the `logout()` function deletes cookies and redirects to `/login` but never calls `queryClient.clear()`. Cached user profiles, private leads, and KPI data from the logged-out session remain in memory and can leak if another user signs in on the same browser tab without a full page reload.
2. In `backend/app/api/auth.py:221-232`, `POST /api/v1/auth/logout` only checks cookies (`request.cookies.get(name)`) for tokens to revoke in the Redis denylist. If an automated script or API client logs out using `Authorization: Bearer <token>`, the token is never revoked in Redis and remains valid until expiration.
3. In `backend/app/api/deps.py:30-32`, `get_auth_token` accepts `request.query_params.get("token")` globally across ALL REST endpoints. Query tokens get stored in reverse proxy access logs, server error logs, browser history, and HTTP `Referer` headers. Query tokens should be restricted strictly to SSE/streaming paths where custom headers cannot be set by browser `EventSource`.

## Current state

- `frontend/src/lib/auth-context.tsx:68-72`:
  ```tsx
  const logout = () => {
    apiLogout();
    setUser(null);
    router.push("/login");
  };
  ```
- `backend/app/api/auth.py:221-232`:
  ```python
  for name in (ACCESS_COOKIE, REFRESH_COOKIE):
      cookie = request.cookies.get(name)
      if not cookie:
          continue
      payload = decode_token(cookie)
      await revoke_token(redis, payload)
  ```
- `backend/app/api/deps.py:30-32`:
  ```python
  query_token = request.query_params.get("token")
  if query_token:
      return query_token
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Backend auth tests | `cd backend && python -m pytest tests/test_auth.py -v` | all pass |
| Full backend | `cd backend && python -m pytest -q` | all pass |
| Frontend tests | `cd frontend && npm run test` | all pass |

## Scope

**In scope**:
- `frontend/src/lib/auth-context.tsx`
- `backend/app/api/auth.py`
- `backend/app/api/deps.py`
- `backend/tests/test_auth.py`

**Out of scope**:
- Modifying JWT signing algorithms or token expiration lengths.
- Changing Redis connection configuration.

## Git workflow

- Branch: `advisor/038-auth-token-cache-isolation`
- Commit message: `fix(auth): clear query cache on logout, revoke bearer tokens, and restrict query param auth`

## Steps

### Step 1: Clear TanStack Query client cache on logout
In `frontend/src/lib/auth-context.tsx`:
1. Import `useQueryClient` from `@tanstack/react-query`:
   ```tsx
   import { useQueryClient } from "@tanstack/react-query";
   ```
2. In `AuthProvider`:
   ```tsx
   const queryClient = useQueryClient();
   const logout = () => {
     apiLogout();
     setUser(null);
     queryClient.clear();
     router.push("/login");
   };
   ```

**Verify**: `cd frontend && npm run test` → passes.

### Step 2: Revoke Bearer token on `/auth/logout`
In `backend/app/api/auth.py:221-232`:
Extract the Bearer token from the `Authorization` header if present, decode it, and revoke its `jti` in Redis alongside cookie tokens:
```python
    tokens_to_revoke = []
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        c = request.cookies.get(name)
        if c:
            tokens_to_revoke.append(c)

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        tokens_to_revoke.append(auth_header.split(" ", 1)[1].strip())

    for raw_tok in tokens_to_revoke:
        try:
            payload = decode_token(raw_tok)
            await revoke_token(redis, payload)
        except Exception:
            continue
```

**Verify**: Write a pytest in `backend/tests/test_auth.py` verifying that sending `Authorization: Bearer <token>` to `/auth/logout` adds its `jti` to Redis revocation denylist.

### Step 3: Restrict `?token=` query parameter to streaming endpoints
In `backend/app/api/deps.py:30-33`:
Allow query parameter token authentication ONLY for streaming endpoints:
```python
    query_token = request.query_params.get("token")
    if query_token:
        # Query tokens are strictly permitted for EventSource / SSE routes
        path = request.url.path
        if "/events" in path or "/stream" in path:
            return query_token
```

**Verify**: Test `GET /api/v1/customers?token=...` returns 401; test `GET /api/v1/reporting/events?token=...` authenticates successfully.

## Done criteria

- [ ] `queryClient.clear()` is called immediately on logout.
- [ ] `/auth/logout` revokes tokens provided in `Authorization: Bearer` header.
- [ ] Non-streaming routes reject query parameter `?token=`.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If automated E2E tests rely on `?token=` for standard REST routes, update tests to use Bearer headers before restricting.
