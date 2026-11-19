# Quickstart: Validating Feature 004 Execution

How an evaluator verifies the remediation is actually landing — end to end, no session-specific knowledge.

## Prerequisites

- Docker Desktop running; `peyvand_postgres` + `peyvand_redis` up (`docker compose up -d postgres redis` from repo root)
- Python deps installed in conda env `ai_bootcamp`; `backend/.env` present
- Frontend deps installed (`cd frontend && npm ci`)
- Git identity local to this repo: `air.regista <air.regista@gmail.com>`

## Routine validation (any time — proves gates work)

1. Run the [verification routine](./contracts/verification.md) from repo root: `npm run verify` (manual variant: pytest from `backend/` + `npm run typecheck` + `npm run lint` from `frontend/`).
2. **Expected**: backend all-pass (baseline 49, growing), frontend exit 0 — one clear result, no scattered hand-run commands.

## Per-plan validation (as waves progress)

1. Open `plans/README.md` → execution table: statuses advance TODO → DONE (or BLOCKED/REJECTED with reason) in wave order — no plan silently unfinished (SC-001).
2. For any finished plan, `git log` shows one commit by `air.regista` with the plan's message convention; gates were green before and after (SC-003).
3. Spot-check the eight critical findings (SC-002) with their plans' own verify steps:
   - **002** — drag a won deal: status stays won
   - **004** — request OTP: logs show masked phone, no code value
   - **006** — open calendar/recycle-bin/dashboard-tasks/companies with data: render without crash
   - **007** — launch a finished campaign: rejected; failed dispatch → FAILED state
   - **008** — agent asks assistant for company KPIs: denied
   - **003** — builder offers only triggers the engine fires
   - **005** — boot with default SECRET_KEY in prod mode: refuses
   - **010** — mirror-suite areas now hit real endpoints (no test-local re-implementations)
4. Demo check (SC-004, after Plan 021): from a clean machine, follow README setup → logged-in system under 30 minutes, zero undocumented steps.

## Terminal validation (feature complete)

- `plans/README.md`: all 22 rows terminal (SC-001); verify SC-005..SC-010 via each plan's done criteria — e.g. export with formula-name opens inert (SC-005), campaign counts equal delivery records (SC-006), import benchmark still <1s/1000 (SC-009).
