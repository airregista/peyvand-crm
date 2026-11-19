# Peyvand CRM — پیوند CRM

## پروژه (Project)

Peyvand CRM — Persian sales CRM. Frontend: Next.js 14 (App Router), Backend: FastAPI, PostgreSQL, Redis + ARQ worker. Spec-driven repo: features live in `specs/<NNN-feature>/`.

## ساختار (Layout)

- `backend/` — FastAPI app in `app/`, tests in `tests/`, Alembic migrations in `alembic/`
- `frontend/` — Next.js App Router
- `specs/` — feature specs (speckit workflow)
- `docs/` — analysis and implementation logs
- `plans/` — improvement plans (`plans/README.md` = execution order & status)

## راه‌اندازی (Setup)

- **Python**: conda env `ai_bootcamp` (Python 3.12) — deps in `backend/requirements.txt`. On this machine: `C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe`. Note: `python` on PATH resolves to base conda (3.13, no pytest), so root `npm run test:backend` fails here — use the explicit interpreter path.
- **Frontend**: `cd frontend && npm ci` (lockfile `frontend/package-lock.json` exists)
- **Infra**: `docker compose up -d postgres redis` (compose file at root; postgres :5432, redis :6379)
- **DB init**: `cd backend && alembic upgrade head` then `& "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m app.initial_data` (seed users; dev OTP bypass exists for seeded phones)

## گیتهای تأیید (Verification gates)

| Gate | Command | Expected |
|---|---|---|
| Backend tests | `cd backend` then `$env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest -q` | 49+ passed |
| Frontend typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend lint | `cd frontend && npm run lint` | exit 0 |
| One command (root) | `npm run verify` | both sides green |

## نکتهی شناخته‌شده (Known caveat)

`docker compose up -d` alone starts a backend whose database has no tables unless `alembic upgrade head` has run first (fix tracked in `plans/021`).
