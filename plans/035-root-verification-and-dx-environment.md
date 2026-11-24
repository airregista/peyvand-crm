# Plan 035: Root Verification Script, Vitest Gate, and DX Environment Alignment

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- package.json README.md docker-compose.yml backend/entrypoint.sh backend/app/core/config.py .env.example`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx / tests
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. `package.json:9` defines `"test:frontend": "cd frontend && npm run typecheck && npm run lint"`. It completely omits the Vitest test suite (`npm run test`), meaning 88 critical unit/integration tests are never run during the root gate `npm run verify`.
2. `package.json:8` runs `python -m pytest -q` directly from PATH. On Windows/Conda systems where the active virtualenv is not in system PATH or python points to the WindowsApps shim, `npm run verify` crashes with an immediate OS error.
3. In `docker-compose.yml:61-75`, both `backend` and `worker` execute `entrypoint.sh` on startup. `entrypoint.sh` runs `alembic upgrade head` and `python -m app.initial_data`, creating a concurrent migration and data-seeding race condition that can fail with duplicate key or lock timeouts.
4. `backend/app/core/config.py:58` specifies `env_file=".env"`, causing config drift between commands run from root and commands run inside `backend/`.
5. `.env.example` in root and `backend/.env.example` are out of sync with recent additions (cookie domain, LLM settings, AI chat).

## Current state

- `package.json:8-10`:
  ```json
  "scripts": {
    "rea": "rea",
    "test:backend": "cd backend && python -m pytest -q",
    "test:frontend": "cd frontend && npm run typecheck && npm run lint",
    "verify": "npm run test:backend && npm run test:frontend"
  }
  ```
- `backend/entrypoint.sh:1-9`:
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
- `docker-compose.yml:61-65`:
  `worker` inherits `ENTRYPOINT ["./entrypoint.sh"]` from `backend/Dockerfile`, executing migrations and seed simultaneously with the backend service.
- `backend/app/core/config.py:58`:
  ```python
  model_config = SettingsConfigDict(
      env_file=".env",
      env_file_encoding="utf-8",
      extra="ignore"
  )
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Frontend Vitest | `cd frontend && npm run test` | 88 passed |
| Frontend Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend Lint | `cd frontend && npm run lint` | exit 0 |
| Root Verify | `npm run verify` | all green |

## Scope

**In scope**:
- `package.json`
- `README.md`
- `backend/entrypoint.sh`
- `docker-compose.yml`
- `backend/app/core/config.py`
- `.env.example`
- `backend/.env.example`

**Out of scope**:
- Modifying test implementations themselves.
- Changing production Dockerfile base image.

## Git workflow

- Branch: `advisor/035-root-verification-and-dx`
- Commit message: `fix(dx): include vitest in root verify, fix python runner, and prevent compose migration race`

## Steps

### Step 1: Include Vitest and cross-platform python runner in root `package.json`
1. Update `package.json:9` so `test:frontend` runs typecheck, lint, AND vitest:
   ```json
   "test:frontend": "cd frontend && npm run typecheck && npm run lint && npm run test",
   ```
2. Create or configure a cross-platform Python test runner script or update `test:backend` to use an environment-aware runner (or `node -e` check / python launcher) so developers on Windows with Conda/venv can run `npm run verify` cleanly:
   ```json
   "test:backend": "cd backend && (python -m pytest -q 2>nul || py -3.12 -m pytest -q)",
   ```
3. Update `README.md:23-30` verification table to reflect that `npm run test:frontend` includes 88 Vitest tests.

**Verify**: `npm run verify` executes all three checks and finishes with exit code 0.

### Step 2: Prevent concurrent migration & seeding race in Docker Compose
In `docker-compose.yml`:
For `worker` service (`lines 61-75`), override the entrypoint to skip migrations and seeding, executing ARQ worker directly:
```yaml
  worker:
    build: ./backend
    container_name: peyvand_worker
    restart: unless-stopped
    entrypoint: []
    command: ["python", "-m", "arq", "app.workers.worker.WorkerSettings"]
```
This guarantees that only the `backend` container runs `alembic upgrade head` and data seeding.

**Verify**: `docker compose config` produces valid compose syntax without schema errors.

### Step 3: Unify `.env` file discovery in Pydantic Settings
In `backend/app/core/config.py`:
Update `SettingsConfigDict` to look for both `.env` and `../.env` in order:
```python
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )
```
This ensures configuration loads consistently whether invoked from repository root or from `backend/`.

**Verify**: Run `python -c "from app.core.config import settings; print(settings.DATABASE_URL)"` from both repo root and `backend/`.

### Step 4: Synchronize `.env.example` templates
Sync root `.env.example` and `backend/.env.example` with all configuration keys defined in `backend/app/core/config.py`:
- `DATABASE_URL`
- `REDIS_URL`
- `SECRET_KEY`
- `ENVIRONMENT`
- `COOKIE_SECURE`, `COOKIE_SAMESITE`, `COOKIE_DOMAIN`
- `KAVENEGAR_API_KEY`, `SMS_IR_API_KEY`, `SMS_IR_LINE_NUMBER`
- `GEMINI_API_KEY`, `OPENAI_API_KEY`, `LLM_PROVIDER`

**Verify**: `git diff --stat .env.example backend/.env.example` shows consistent template keys.

## Done criteria

- [ ] `npm run verify` runs backend pytest, frontend typecheck, frontend lint, and frontend vitest.
- [ ] `docker compose config` validates entrypoint separation for worker.
- [ ] Backend settings load correctly regardless of current working directory.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If any Vitest test fails during `npm run test`, do NOT silence the test; investigate and report.
- If Docker Compose schema version conflicts with `entrypoint: []`, use `entrypoint: ["sh", "-c", "exec \"$@\"", "--"]`.
