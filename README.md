# Peyvand CRM — پیوند CRM

## پروژه (Project)

Peyvand CRM — Persian sales CRM. Frontend: Next.js 16 (App Router), Backend: FastAPI, PostgreSQL, Redis + ARQ worker. Spec-driven repo: features live in `specs/<NNN-feature>/`.

## ساختار (Layout)

- `backend/` — FastAPI app in `app/`, tests in `tests/`, Alembic migrations in `alembic/`
- `frontend/` — Next.js App Router
- `specs/` — feature specs (speckit workflow)
- `docs/` — analysis and implementation logs
- `plans/` — improvement plans (`plans/README.md` = execution order & status)

## راه‌اندازی (Setup)

- **Python**: conda env `ai_bootcamp` (Python 3.12) — runtime deps in `backend/requirements.txt`, test deps in `backend/requirements-dev.txt`. Root `npm run test:backend` automatically discovers virtualenvs and Conda environments via `scripts/test-backend.cjs`.
- **Frontend**: `cd frontend && npm ci` (lockfile `frontend/package-lock.json` exists)
- **Infra**: `docker compose up -d postgres redis` (compose file at root; postgres :5432, redis :6379)
- **DB init**: `cd backend && alembic upgrade head` then `node scripts/test-backend.cjs -m app.initial_data` (seed users; dev OTP bypass exists for seeded phones)

## گیتهای تأیید (Verification gates)

| Gate | Command | Expected |
|---|---|---|
| Backend tests | `npm run test:backend` (or `node scripts/test-backend.cjs`) | 277 passed |
| Frontend tests | `cd frontend && npm run test` | 101 passed |
| Frontend typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend lint | `cd frontend && npm run lint` | exit 0 |
| One command (root) | `npm run verify` | all gates green (backend + vitest + typecheck + lint) |

## کانتینرها و مایگریشن (Containers & Migrations)

`docker compose up -d` handles database migrations automatically via `backend/entrypoint.sh` before starting the service. The `worker` service waits for `backend` to become healthy before launching the background ARQ worker queue.
