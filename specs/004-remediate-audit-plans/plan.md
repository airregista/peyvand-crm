# Implementation Plan: Audit Plans Remediation — Executing the 22 Improvement Plans

**Branch**: `004-remediate-audit-plans` | **Date**: 2026-11-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-remediate-audit-plans/spec.md`

## Summary

Execute the 22 audited improvement plans under `plans/` in dependency-ordered waves until every plan reaches an explicit terminal disposition (SC-001). This plan is a **thin orchestrator**: the 22 plan documents are the execution truth (current-state evidence, steps, verify gates, STOP conditions, done criteria); `plans/README.md` is the tracker. This plan adds no new design — it fixes the strategy, gates, and risks around executing them.

## Technical Context

**Language/Version**: Python 3.11 (conda env `ai_bootcamp`) + TypeScript (frontend)

**Primary Dependencies**: FastAPI, SQLAlchemy 2.0 Async, Alembic, ARQ, Next.js 14 (→15.5 in Plan 013), TanStack Query, shadcn/ui

**Storage**: PostgreSQL (`crm_user@localhost:5432/crm_db`, container `peyvand_postgres`), Redis (`peyvand_redis`)

**Testing**: pytest (baseline 49/49), `npm run lint`, `npx tsc --noEmit`; DB-backed fixtures arrive with Plan 010; vitest arrives with Plan 017

**Target Platform**: Dockerized web app (backend + frontend + compose services), Windows dev host

**Project Type**: Web application (CRM)

**Performance Goals**: import benchmark < 1s/1000 rows (baseline 372ms); board interactions sub-second (SC-008)

**Constraints**: OTP/daily surfaces must not regress; sandbox modes must work without provider keys; behavior contracts from feature 003 remain binding

**Scale/Scope**: 22 plans, 4 waves, ~265 tracked files; one executor session per plan. *(Note 2026-11-20: convergence added wave 5 — plans 023–025, known-gap closure; tracker remains canonical. Next.js is at 15.5.29 pending plan 023's 15→16 bump.)*

**Environment notes**: conda python at `C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe` with `$env:PYTHONIOENCODING="utf-8"`; repo is now git-initialized (local identity `air.regista`) — commit-per-plan replaces rollback-by-hand; drift checks in plans remain the pre-flight guard.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Spec-Driven & Docs-First | ✅ | This feature IS the spec-driven wrapper; plans carry the detailed design |
| II. Frontend Purity (shadcn, tokens, Vazirmatn, RTL, parity) | ✅ gated | Binding on executors of 006/013/017/019 — enforced per-plan, not by this plan |
| III. Backend Architecture & 3-Tier RBAC | ✅ gated | Plans 004/008/011 tighten RBAC; all changes stay in router→service→repo layers |
| IV. Mandatory Async Queueing | ✅ gated | Plan 012 gateway must dispatch through ARQ, never inline sends |
| V. LangGraph AI + Generative UI | ✅ | Plan 020 swaps the fake engine for a real model behind the same widget contract |
| VI. Ponytail (minimal diff) | ✅ | Each plan is already a minimal scoped diff; executors must not gold-plate |

No violations → no entries in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/004-remediate-audit-plans/
├── plan.md              # This file (orchestration strategy)
├── research.md          # Phase 0: decisions & verified evidence
├── data-model.md        # Phase 1: tracker/plan/delivery-record process entities
├── quickstart.md        # Phase 1: how to validate execution end-to-end
├── contracts/
│   └── verification.md  # Phase 1: the standard verification routine contract
└── tasks.md             # Phase 2 (/speckit.tasks) — NOT this command
```

### Source Code (repository root)

```text
backend/
├── src/          # FastAPI app: routers, services, repositories, models
├── tests/        # pytest suite (mirror-suite → real tests in Plan 010)
└── alembic/      # migrations (015 adds 0003, 018 chains 0004 — order matters)

frontend/
├── src/          # Next.js app: components, pages/hooks, lib
└── tests/        # vitest (added by Plan 017)

plans/            # 001–022 execution truth + README.md tracker
specs/            # feature specs (001–004)
docs/             # project docs (00-STATE, 02-didar-analysis, 04-implementation-log)
docker-compose.yml, Dockerfile(s), .specify/
```

**Structure Decision**: existing web-app layout (`backend/` + `frontend/`) — unchanged; this feature adds no source structure, only executes plans against it.

## Execution Strategy

1. **Waves** exactly as `plans/README.md` §"Suggested execution waves": W1 `001 → 002/003/004/008`; W2 `005/006/007 → 010`; W3 `011/012/013/014/015/016/018/021`; W4 `017/019/020/022`.
2. **Per-plan protocol**: executor reads the plan fully → drift check against "Current state" excerpts → gates green before → execute steps with their verifies → gates green after → commit (identity `air.regista`) → update tracker row.
3. **STOP discipline**: a deeper bug or drift halts the plan; record BLOCKED with one-line evidence. No mid-plan improvisation.
4. **Terminal dispositions** (SC-001): DONE, or BLOCKED/REJECTED with documented reason in the tracker.

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Live code drifted from a plan's excerpts | Plan drift check halts before any change; git now gives diff/rollback |
| `npm audit` advisories changed since audit | Re-run audit immediately before executing Plan 013 |
| Migration chain collision (015's 0003 vs 018's 0004) | Both plans re-check the chain; execute 015 before 018 |
| DB containers down mid-wave | DB-backed tests skip with reason (Plan 010 contract); no plan blocks on it |
| Secret/OTP leakage into logs or Evidence | Plans 004/012 rules: secrets never literal in scenarios or files |

## Complexity Tracking

> None — no constitution violations to justify.
