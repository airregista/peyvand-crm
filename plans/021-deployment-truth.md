# Plan 021: Deployment truth — one-command compose, migration runner, truthful docs, dependency hygiene

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open `docker-compose.yml`, both Dockerfiles, `backend/requirements.txt`; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (entrypoint + docs + manifest hygiene; compose changes verified by `docker compose up`)
- **Depends on**: none (complements plans/005, 012; do after plan 013 so the rebuilt frontend image has the patched Next)
- **Category**: dx / migration / docs
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

A fresh `docker compose up -d` boots a backend whose database has NO TABLES: no migration runner exists anywhere in the deployment path (bare `uvicorn` CMD, no alembic step, no `create_all`), the only "setup" doc is a 3-line placeholder promising Phase C content that never landed, `.env.example` advertises six keys no code reads (while `CORS_ORIGINS`, which IS read, is documented nowhere), and `NEXT_PUBLIC_API_URL` is set at runtime in compose though Next inlines it at build time (works today only because the fallback matches). The evaluator following the compose path gets a 200-OK `/health` and a broken login. Dependency hygiene rides along: all-`>=` Python pins with no lock, unused deps (bcrypt, 3 Radix packages), test deps inside the runtime image.

## Current state

- `backend/Dockerfile:11-12` — `CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]`; `:6` `pip install --no-cache-dir -r requirements.txt`.
- `docker-compose.yml:35-56` — backend service: build, env (DATABASE_URL/REDIS_URL/SECRET_KEY), healthcheck on `/health`, volume `uploads_data:/app/uploads`; worker `:57-70` runs arq; frontend `:71-79` sets `NEXT_PUBLIC_API_URL: http://localhost:8000/api/v1` at RUNTIME.
- `backend/requirements.txt` — 16 deps, all `>=` floors; `bcrypt>=4.1.0` at `:11` (zero `import bcrypt` in backend/** — grep-verified); pytest/pytest-asyncio/httpx at `:14-16` are test-only but ship in the runtime image.
- `frontend/package.json:13,14,17` — `@radix-ui/react-dropdown-menu`, `@radix-ui/react-select`, `@radix-ui/react-toast` — zero imports in frontend/src (grep-verified; dialog/slot/tabs ARE used).
- `.env.example` dead keys: `API_V1_STR`, `MAX_UPLOAD_SIZE_BYTES`, `SMTP_HOST/PORT/USER/PASS` (SMTP used by plan 012 — keep those but annotate), `LLM_PROVIDER` (plan 020 makes it real — keep, annotate), `PROJECT_NAME`, `GEMINI/OPENAI_API_KEY` (plan 020). MISSING: `CORS_ORIGINS` (read at `config.py:29`).
- `docs/05-deployment/README.md:1-3` — 3-line stub promising `env-setup.md`.
- Python version: Dockerfile `python:3.12-slim`; specs disagree 3.11+ vs 3.12+; no `requires-python` anywhere.
- `frontend/src/lib/api.ts:4` — `NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"` (consumer of the build-time inlined var).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Compose config check | `docker compose config` | exit 0 |
| Full stack | `docker compose up -d --build` | all 5 services healthy |
| Migration proof | `docker compose exec backend alembic current` | shows 0002/0003/0004 head |
| Login smoke | OTP request against `localhost:8000` | 200, seeded user works |
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Frontend build | `cd frontend && npm run build` | exit 0 |

## Scope

**In scope**:
- `backend/Dockerfile` — entrypoint with migration step; dev-requirements split
- `backend/requirements.txt` + `backend/requirements-dev.txt` (create) + `backend/constraints.txt` (create)
- `docker-compose.yml` — ENVIRONMENT explicit, frontend build args, port binding hardening (loopback)
- `.env.example` — reconcile with `config.py`
- `docs/05-deployment/README.md` + `env-setup.md` (create)
- `frontend/package.json` — remove 3 unused Radix packages + lockfile regen
- `backend/app/core/config.py` — wire `MAX_UPLOAD_SIZE_BYTES` + `CORS_ORIGINS` docs alignment (config field exists; only example file + a comment)

**Out of scope** (do NOT touch):
- `backend/.env` (real secrets — never)
- SECRET_KEY boot-guard logic (plan 005 owns it)
- CI workflows (needs git)
- The API contract / any endpoint behavior (MAX_UPLOAD_SIZE wiring is the ONE config read — see Step 4; keep behavior identical at the default value)

## Git workflow

No git repo. If git exists: branch `advisor/021-deployment-truth`, commits per unit.

## Steps

### Step 1: Entrypoint with migration runner

Create `backend/entrypoint.sh`:

```sh
#!/bin/sh
set -e
echo "[entrypoint] applying migrations..."
alembic upgrade head
if [ "$SEED_ON_START" = "true" ]; then
  echo "[entrypoint] seeding initial data..."
  python -m app.initial_data
fi
exec "$@"
```

In `backend/Dockerfile`:
- Copy it and set entrypoint: `RUN chmod +x entrypoint.sh` + `ENTRYPOINT ["./entrypoint.sh"]` before the CMD (CMD stays `uvicorn ...` — entrypoint execs it).
- Change `:6` install to use the constraints file (Step 3): `pip install --no-cache-dir -r requirements.txt -c constraints.txt`.

In `docker-compose.yml` worker service: `command: ["python", "-m", "arq", "app.workers.worker.WorkerSettings"]` already overrides CMD — the ENTRYPOINT still wraps it (exec "$@" runs the command) → worker also migrates before starting. Add `SEED_ON_START: "true"` env ONLY to backend (worker must not seed; guard: only backend gets the flag). Note: seed is idempotent-ish (`initial_data.py` checks existence — verify by reading its guard; if it blindly inserts, keep `SEED_ON_START` unset and document manual seeding — read `initial_data.py` first and decide).

**Verify**: `docker compose config` → exit 0. Then full: `docker compose up -d --build` (with Docker running) → all healthy; `docker compose exec backend alembic current` → head revision printed; login smoke passes.

### Step 2: Frontend build args

In `frontend/Dockerfile` (read it; ~10 lines): before `RUN npm run build` add:

```dockerfile
ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
```

In `docker-compose.yml` frontend service:

```yaml
    build:
      context: ./frontend
      args:
        NEXT_PUBLIC_API_URL: http://localhost:8000/api/v1
```

(Keep the runtime `environment:` entry too — harmless once build args are authoritative — or remove it to avoid the illusion; prefer REMOVE and a comment pointing at the build arg.)

**Verify**: `docker compose build frontend` → exit 0; running frontend calls the right API (login smoke from the compose frontend at :3000).

### Step 3: Python constraint lock + dev split

1. On this machine (conda `ai_bootcamp` env, known-good): `pip freeze > backend/constraints.txt` (or `pip list --format=freeze`). This captures the CURRENTLY WORKING transitive tree — the point is reproducibility.
2. Split: create `backend/requirements-dev.txt`:
   ```
   -r requirements.txt
   pytest>=8.2.0
   pytest-asyncio>=0.23.0
   httpx>=0.27.0
   ```
   Remove pytest/pytest-asyncio/httpx from `requirements.txt` (runtime image no longer installs them). CAUTION: httpx is imported by `app/ai/provider.py` (plan 020) and possibly tests only — GREP first: if `httpx` is imported anywhere in `backend/app/**`, KEEP it in requirements.txt and only move pytest/pytest-asyncio. bcrypt: grep `import bcrypt` → zero → remove the line (plan 012/020 don't use it; password hashing is not implemented).
3. Dockerfile keeps `pip install -r requirements.txt -c constraints.txt` (test deps absent — smaller, safer image).

**Verify**: `python -c "import bcrypt"` may still succeed in the conda env (installed) — the CHECK is the file: `grep -n "bcrypt" backend/requirements.txt` → 0. Full suite still passes (pytest installed in dev env regardless). Rebuild backend image → backend boots + health OK.

### Step 4: Reconcile `.env.example` with config.py

Read `backend/app/core/config.py` fields (ENVIRONMENT, SECRET_KEY, ALGORITHM, ACCESS/REFRESH TTLs, OTP_TTL_SECONDS, DATABASE_URL, REDIS_URL, CORS_ORIGINS, KAVENEGAR/SMS_IR/LINE/PAKAT keys, GEMINI/OPENAI keys). Edit ROOT `.env.example`:
- KEEP + annotate: DATABASE_URL, REDIS_URL, SECRET_KEY, ALGORITHM, TTLs, OTP_TTL_SECONDS, provider keys (with "sandbox until wired" notes per plan 012/020 status), `LLM_PROVIDER` (plan 020), `DEV_OTP_BYPASS` (plan 005), SMTP_* (plan 012 email), ENVIRONMENT.
- ADD: `CORS_ORIGINS=["http://localhost:3000"]` (real setting at config.py:29, JSON-list format per pydantic-settings — check the exact expected format in config.py's field annotation).
- REMOVE (dead — zero code reads them): `PROJECT_NAME`, `API_V1_STR`, `MAX_UPLOAD_SIZE_BYTES` — UNLESS you wire it: wiring MAX_UPLOAD_SIZE into config and replacing `attachments.py:23`'s constant is a 3-line change and makes the example truthful; DO that wiring (in-scope per config.py) and keep the key.
- Align NEXT_PUBLIC_API_URL comment (build-time inline — reference the compose build arg).

**Verify**: every key in `.env.example` either appears in `config.py` or has an explicit "reserved for plan NNN" comment; `python -c "from app.core.config import settings; print(settings.CORS_ORIGINS)"` → parses.

### Step 5: Compose hardening (loopback bindings)

In `docker-compose.yml`:
- postgres: `"5432"` → `"127.0.0.1:5432:5432"`; redis: `"6379"` → `"127.0.0.1:6379:6379"` (dev convenience preserved; not routable off-host — audit SEC-13).
- backend/worker: add `ENVIRONMENT: ${ENVIRONMENT:-development}` (plan 005 does this — verify it landed; if yes, skip).

**Verify**: `docker compose up -d` → host access to 5432/6379 still works from localhost (tests/psql), and `netstat` shows 127.0.0.1 binding (optional check).

### Step 6: Write the deployment docs

1. `docs/05-deployment/README.md` — replace the stub with:
   - Two supported paths: (A) full compose (`docker compose up -d --build` — migrations+seed automatic via entrypoint; frontend at :3000, API at :8000); (B) dev mode (compose infra only + conda uvicorn + npm run dev — the documented dev workflow with gates).
   - Migration/seed explanation (entrypoint; `SEED_ON_START`).
   - Pointer to `env-setup.md`.
2. `docs/05-deployment/env-setup.md` — table of every `.env.example` key: name, purpose, default, when required (with sandbox notes from Step 4). NO real values.
3. Reconcile Python version: add one line "Python 3.12 (Dockerfile python:3.12-slim; conda env ai_bootcamp)" in README; leave spec docs alone (their 3.11+ vs 3.12+ drift is plans/022's docs pass — do not edit specs here).

**Verify**: docs render sensibly; the two paths' commands match reality (run path A's commands — they're the verification above).

### Step 7: Frontend dependency hygiene

In `frontend/package.json` remove the 3 unused Radix deps → `npm install` (lockfile regen) → `npm run build` → exit 0 (grep-verified zero imports; build is the proof nothing referenced them transitively in app code).

**Verify**: `grep -c "radix" frontend/package.json` → only dialog/slot/tabs remain (3).

## Test plan

- The full-stack smoke IS the test: compose up → healthy → alembic current → seeded login → frontend page loads calling the right API.
- pytest green after the requirements split (dev env unaffected).
- Frontend build green after dep removal.

## Done criteria

- [ ] Fresh `docker compose up -d --build` yields a WORKING system (login works without any manual alembic step)
- [ ] `alembic current` shows head inside the container
- [ ] constraints.txt exists and Dockerfile uses it; runtime image has no pytest
- [ ] `.env.example` keys all real or explicitly annotated; CORS_ORIGINS documented
- [ ] Data-service ports bound to loopback
- [ ] Deployment docs complete (two paths + env table); no "پر می‌شود در فاز C" stub remains
- [ ] Unused Radix deps removed; frontend build green; `plans/README.md` row updated

## STOP conditions

- `initial_data.py` has no existence guard (blind-insert seed) — keep `SEED_ON_START` unset, document manual seeding, report.
- The conda env's frozen constraints are huge/conflicting (pip freeze noise from the tooling packages in root node_modules is possible — freeze only the backend env, verify `pip freeze` ran in the ai_bootcamp env).
- Compose rebuild fails on the entrypoint (permissions/line endings — Windows CRLF in the .sh file breaks `/bin/sh`! If so, convert entrypoint.sh to LF: `Set-Content -NoNewline` with LF or use git's autocrlf awareness — report if unresolvable).

## Maintenance notes

- constraints.txt regenerates ONLY on deliberate dependency bumps (note this in the file header comment).
- When git+CI arrive, the compose smoke becomes the CI integration job.
- Reviewers: the seeding policy (auto vs manual) is a product decision — confirm the chosen flag default matches what the evaluator expects.
