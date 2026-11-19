# Research: Audit Plans Remediation (Feature 004)

**Date**: 2026-11-19 | All NEEDS CLARIFICATION items were resolved during the spec/plan review of the 22 documents; this file records the decisions with evidence.

## R-1: Thin orchestrator vs. re-designed plan

- **Decision**: `plan.md` stays a thin orchestrator; the 22 documents in `plans/` remain the execution truth.
- **Rationale**: Each plan already carries current-state excerpts, drift checks, scoped steps, per-step verifies, STOP conditions, and done criteria — re-designing them here would duplicate ~22 documents and create a second source of truth to keep in sync.
- **Alternatives considered**: Folding all 22 plans' steps into one giant tasks.md (rejected: destroys per-plan STOP/drift discipline, unreviewable).

## R-2: Git state changed since plans were written (plans assume no-git)

- **Decision**: Proceed with git as rollback safety net; keep each plan's drift checks as the pre-flight guard. Plans 001's "Git workflow" section explicitly covers this case (`advisor/NNN-*` branch + one commit per plan); other plans say "if git exists by execution time, commit per convention".
- **Rationale**: Plans anticipated both states; no plan text needs editing. The `plans/README.md` header note about "NOT a git repository" is historical — Plan 022 (documentation truth pass) will refresh stale header notes as part of its scope.
- **Alternatives considered**: Re-writing all 22 headers now (rejected: churn with no behavioral gain; executors get instructions from this research note).

## R-3: Verification contract (feeds FR-001/FR-002, Plan 001)

- **Decision**: Canonical gates = pytest (conda env `ai_bootcamp`, `PYTHONIOENCODING=utf-8`), `npm run typecheck`, `npm run lint`, orchestrated from root via `npm run verify` once Plan 001 lands. Baseline verified at audit time: **pytest 49/49, lint exit 0, tsc exit 0**.
- **Rationale**: Plan 001 steps produce exactly this; every later plan's done criteria references it.
- **Alternatives considered**: Introducing a new test runner or CI now (rejected: no remote; CI explicitly deferred by Plan 001's maintenance notes).

## R-4: Execution ordering & known hazards

- **Decision**: Waves exactly per `plans/README.md`; within-wave order follows the dependency table (001 → everything; 007 → 012; 003 → 020; 006 → 017; 010 → 014/015/016; 013 → 021; 014 → 019; **015 before 018** for migration-chain 0003/0004).
- **Rationale**: Dependencies were verified loop-free during plan review; the 015↔018 migration chain collision is the only ordering trap not implied by "depends on" alone.
- **Alternatives considered**: Priority-only ordering (rejected: breaks 010-safety-net for refactors and the migration chain).

## R-5: Plan 013 freshness (FR-013)

- **Decision**: Re-run `npm audit --prefix frontend` immediately before executing Plan 013; if advisories changed, the plan's target version decision is re-evaluated as part of its drift check rather than blindly executed.
- **Rationale**: Audit data is time-sensitive (checked 2026-11-19); the plan's upgrade target was chosen against then-current advisories.
- **Alternatives considered**: Pinning the decision now (rejected: stale advisory data).

## R-6: Plan 017 corrected premise (downloadBlob)

- **Decision**: Plan 017's original "divergent copy of downloadBlob" claim was corrected in 3 places during review — live code (`frontend/src/lib/api.ts:154-172`) already shares `refreshPromise`/`doRefreshToken`; only the refresh-failure fallback (clearTokens + redirect) is missing.
- **Rationale**: Drift checks compare against "Current state" excerpts; the excerpts must match reality or execution halts pointlessly.
- **Alternatives considered**: Leaving the plan as-written (rejected: guaranteed false STOP).

## R-7: Infra & secrets during execution

- **Decision**: DB/Redis via Docker Desktop (`peyvand_postgres`/`peyvand_redis`); DB-backed tests skip cleanly when down (Plan 010 contract). OTP/phone values are typed only transiently during login scenarios, never persisted to files/logs (Plans 004/012 rules). Commits use local identity `air.regista <air.regista@gmail.com>`.
- **Rationale**: Matches the constitution (Principle IV queueing, security non-negotiables) and the user's git identity requirement.
- **Alternatives considered**: None needed — these are constraints, not choices.
