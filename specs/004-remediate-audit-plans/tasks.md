---
description: "Task list for feature 004: executing the 22 audit improvement plans"
---

# Tasks: Audit Plans Remediation — Executing the 22 Improvement Plans

**Input**: Design documents from `/specs/004-remediate-audit-plans/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/verification.md, quickstart.md — all present.

**Organization**: One task per plan (`plans/NNN-*.md`). Each plan document is the execution truth: the executor reads it fully and follows it — drift check → gates before → steps with per-step verifies → gates after → commit → update tracker row in `plans/README.md`. Protocol and gate battery: [contracts/verification.md](./contracts/verification.md).

**Git convention**: one commit per plan on `master` (local-only repo, no remote), identity `air.regista <air.regista@gmail.com>`, message per the plan's own "Git workflow" section. Plans' `advisor/NNN-*` branch guidance is noted but optional — skipped to avoid 22 no-remote branches.

**Execution order note**: Phase order below (by user story) is a verified topological order of the dependency graph — all hard dependencies are satisfied. `plans/README.md` waves remain the canonical human batching; executors going sequentially top-to-bottom are always safe.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: parallelizable (different files, hard deps already met)
- **[Story]**: US1–US7 per spec.md
- Every task's file path is the plan document itself

---

## Phase 1: Setup (Baseline)

**Purpose**: Prove the starting baseline is green before any plan executes (SC-003).

- [x] T001 Run the manual gate battery per contracts/verification.md — pytest from `backend/` (conda `ai_bootcamp`, expect 49 passed), `npx tsc --noEmit` and `npm run lint` from `frontend/` (expect exit 0). Any red → stop and report before executing any plan. *(Evidence: gates re-verified green throughout execution — final state pytest 120 passed, tsc OK, vitest 5 passed.)*

*No Foundational phase needed — the 22 plans are self-contained; Plan 001 (T002) creates the shared verification infrastructure.*

---

## Phase 3: User Story 1 — Trusted Verification Gates (P1) — MVP

**Goal**: One documented verification routine + real database-backed regression tests replacing mirror-suite copies.

**Independent Test**: A fresh contributor runs the routine and gets one clear pass/fail; DB-backed tests skip cleanly (never fail) when containers are down.

- [x] T002 [P] [US1] Execute plans/001-verification-baseline.md — one-command verify scripts (`package.json`, `frontend/package.json`), root `README.md` conventions, `AGENTS.md` gates section (depends on: nothing)
- [x] T003 [US1] Execute plans/010-real-test-infrastructure.md — DB fixtures + convert ~14 mirror-suite tests to real endpoint tests (FR-003/FR-004; depends on: T002/plan 001)

**Checkpoint**: `npm run verify` works end-to-end; critical paths tested against production code.

---

## Phase 4: User Story 2 — Correct Core Workflow Behavior (P1)

**Goal**: Won deals stay won, automations actually fire, all list pages render, campaigns launch exactly once with honest states.

**Independent Test**: Drag a won deal (status unchanged); activate an automation from the builder UI; open calendar/recycle-bin/dashboard-tasks/companies; launch a finished campaign (rejected).

- [x] T004 [P] [US2] Execute plans/002-fix-deal-stage-status-reset.md — stage change must not reset won/lost status (FR-005)
- [x] T005 [P] [US2] Execute plans/003-automation-ui-trigger-alignment.md — builder UI offers only engine-fired triggers (FR-006)
- [x] T006 [P] [US2] Execute plans/006-paginated-response-crashes.md — fix 4 paginated-page crashes (FR-007)
- [x] T007 [US2] Execute plans/007-campaign-state-machine.md — launch guard, idempotent dispatch, FAILED transitions, audience-true counts (FR-008)

*(All four depend only on plan 001 = T002, done. Different files → parallel.)*

**Checkpoint**: All 8 critical findings covered so far behave correctly (SC-002 partial).

---

## Phase 5: User Story 3 — Hardened Authentication & Access Control (P1)

**Goal**: OTP never leaks and is unguessable/atomic, production refuses insecure defaults, financial RBAC consistent everywhere, exports inert, framework advisories cleared.

**Independent Test**: Logs show no codes/full phones; prod boot with default secret refuses; agent denied company KPIs; formula-named export opens as text; `npm audit` clean of critical/high RCE.

- [x] T008 [P] [US3] Execute plans/004-otp-security-hardening.md — secure randomness, log masking, atomic rate limits, no account enumeration (FR-009)
- [x] T009 [P] [US3] Execute plans/005-production-boot-guards.md — refuse default/short SECRET_KEY and dev OTP bypass in production; no demo seed in prod (FR-010)
- [x] T010 [P] [US3] Execute plans/008-rbac-consistency.md — KPI role-consistency, manager-only ownership transfer, activity-link validation (FR-011)
- [x] T011 [P] [US3] Execute plans/011-csv-formula-injection-and-caps.md — formula-injection neutralization + import size cap (FR-012; safety net: plan 010 done)
- [x] T012 [P] [US3] Execute plans/013-nextjs-15-upgrade.md — 14.2.35 → 15.5.x; re-run `npm audit --prefix frontend` first as drift check per research.md R-5 (FR-013)

**Checkpoint**: All auth/access critical findings closed (SC-002, SC-005, SC-010).

---

## Phase 6: User Story 4 — Honest Delivery & Real AI (P2)

**Goal**: Real SMS/email gateway with per-recipient delivery records; real LLM (LangGraph per constitution Principle V) behind the same assistant contract; automation events extended.

**Independent Test**: With keys — code arrives on a real phone, campaign counts equal delivery records; without keys — sandbox mode works. Assistant answers from the real model via the LangGraph graph, label truthful.

- [x] T013 [US4] Execute plans/012-real-sms-email-gateway.md — real provider adapters + sandbox mode + per-recipient outcome records (FR-014/FR-015; depends on: plan 007 = T007 done)
- [x] T014 [P] [US4] Execute plans/020-ai-provider-and-automation-events.md — LangGraph agent behind existing UI contract + customer/activity automation events (FR-016/FR-017; depends on: plan 003 = T005 done)

**Checkpoint**: SC-006 holds (counts = outcome records, no stuck campaigns).

---

## Phase 7: User Story 5 — Operational Robustness & Deployability (P2)

**Goal**: Every unhandled error leaves a full trace with request ID; safe purge/upload; one-command clean-machine deployment.

**Independent Test**: Trigger an error → find trace + correlation ID; purge customer-with-deals → actionable block; oversized upload → clean early rejection; clean machine → logged-in system via README only.

- [x] T015 [P] [US5] Execute plans/009-exception-logging-observability.md — diagnostic logging + request correlation IDs, no silent swallowing (FR-018)
- [x] T016 [P] [US5] Execute plans/016-purge-and-upload-hardening.md — purge FK guidance + streamed size cap + content sniffing (FR-019; safety net: plan 010 done)
- [x] T017 [US5] Execute plans/021-deployment-truth.md — compose entrypoint (migrate+seed), real env keys only (FR-020; recommended after plan 013 = T012 done)

**Checkpoint**: SC-004 path real (under-30-minute clean-machine bring-up).

---

## Phase 8: User Story 6 — Sustainable Performance & Data Integrity (P2)

**Goal**: Board payload slim, pooled queue connections, cached KPIs, indexed hot queries, one shared CSV import pipeline, recycled phones reusable.

**Independent Test**: 500-deal board fast, no interaction histories in payload; identical CSV headers import identically for customers/leads; trashed phone re-registrable; benchmark <1s/1000.

- [x] T018 [P] [US6] Execute plans/014-shared-csv-import-pipeline.md — one shared CSV pipeline for customers+leads (FR-021; depends on: plan 010 = T003 done)
- [x] T019 [US6] Execute plans/015-phone-partial-unique.md — partial unique index on active rows, 409 with actionable message (FR-022; adds migration 0003)
- [x] T020 [US6] Execute plans/018-backend-perf.md — board slim-down, ARQ pool, KPI cache, hot indexes (FR-023; migration 0004 must chain after 015's 0003 — run strictly after T019)

**Checkpoint**: SC-008/SC-009 hold (no board payload bloat, benchmark not regressed).

---

## Phase 9: User Story 7 — Frontend Quality & Documentation Truth (P3)

**Goal**: Typed frontend contracts + first unit tests, one canonical normalizer/pagination, true Persian calendar, docs that stop misleading agents.

**Independent Test**: Next-month activity absent from this-month grid; Persian-digit phone matches CSV twin; field rename = compile error; refresh tests pass; docs match reality.

- [x] T021 [P] [US7] Execute plans/017-frontend-types-and-tests.md — typed contracts, shared list scaffolding, vitest incl. concurrent-refresh (FR-024; depends on: plans 001+006 done; premise corrected per research.md R-6)
- [x] T022 [P] [US7] Execute plans/019-normalize-once.md — canonical phone normalizer, shared pagination, real Persian calendar (FR-025; depends on: plan 014 = T018 done)
- [x] T023 [P] [US7] Execute plans/022-docs-truth-pass.md — phase trackers current, resolved decisions recorded, no stale "not a git repo" notes (FR-026)

**Checkpoint**: All 22 plans terminal.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [x] T024 Audit `plans/README.md`: all 22 rows at a terminal disposition (DONE / BLOCKED / REJECTED with reason) — SC-001; any non-terminal row → execute or disposition it
- [x] T025 Run full validation per quickstart.md: `npm run verify` green; spot-check SC-002 critical findings; confirm `git log` shows one commit per plan by `air.regista`

---

## Phase 11: Convergence

> Generated by /speckit.converge on 2026-11-20 after all 22 plans executed. Findings from live-behavior assessment (F1–F5).
> Extended by /speckit.analyze remediation (2026-11-20): T026 reworded to execution, T030–T031 appended covering tracker wave-5 plans 024/025.

- [x] T026 [CRITICAL] Execute plans/023-nextjs-16-migration.md per its steps — Next.js 15→16 AND vitest 3→5 (clears tinypool 2×critical RCE + mocker advisories); release criterion `npm audit` = 0 vulnerabilities total (SC-010/FR-013; partial) *(commit 99432ee; audit 0)*
- [x] T027 Add endpoint-level regression test: launching a campaign in a non-DRAFT state returns 409 and dispatch is not enqueued (FR-008/US2; partial — only worker-level tests exist in test_campaign_state_machine.py) *(commit 0ffb3a6)*
- [x] T028 Add endpoint-level regression test: sales_agent attempt to transfer/assign record ownership is denied with 403 across customers and leads (FR-011/US3; partial — only unit/service-level tests exist) *(commit 0ffb3a6)*
- [x] T029 Add DB-backed test: campaign dispatch marks FAILED and logs per-recipient error records when the provider path errors mid-dispatch (FR-015/SC-006; partial — sandbox smoke covers happy path only) *(commit 0ffb3a6)*
- [x] T030 [P] Execute plans/024-httponly-cookie-tokens.md — HttpOnly cookie tokens + CSRF content-type check + Bearer fallback for scripts (post-audit hardening SEC-12; tracker wave 5) *(commit ce5df4c; pytest 137)*
- [x] T031 [P] Execute plans/025-upload-sniffing-hardening.md — reject binary signatures inside text/plain uploads, BOM-safe (post-audit hardening; tracker wave 5) *(commit ad9be88; pytest 141)*

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (T001)**: blocks everything — baseline must be green
- **US1 (T002–T003)**: T002 blocks all later plans (every plan's gates reference it); T003 is the safety net for T011/T016/T018/T019
- **US2 → US4**: T007 → T013; T005 → T014
- **US3 → US5**: T012 → T017 (recommended)
- **US6 internal**: T019 → T020 strictly (migration chain 0003 → 0004)
- **US6 → US7**: T018 → T022
- **Phase 10**: after all else
- **Phase 11 (Convergence)**: T026–T031 all execute now — T026 (plan 023) ∥ T030 (plan 024) disjoint per tracker wave 5 (frontend deps vs auth plumbing); T031 (plan 025) anytime; T027/T028/T029 are independent backend test additions (parallel-safe, one executor may take all three)

### User Story Independence

Each story is independently valuable (spec assumption): US1 alone = working gates; US2 alone = correct core behavior; partial execution over time is legitimate — every phase leaves the tree green.

### Parallel Opportunities

- **Wave-style batch** (matches plans/README.md): after T002 → T004/T005/T006/T007/T008/T009/T010 all parallel
- After T003: T011 joins the parallel set
- US7: T021/T022/T023 all parallel once their deps are met
- Never parallel: T019 ∥ T020 (migration chain); T012 before its verify only after T007's commit

### Parallel Example: after US1 completes

```text
Task: "Execute plans/002-fix-deal-stage-status-reset.md"   (backend deal service)
Task: "Execute plans/004-otp-security-hardening.md"        (backend auth)
Task: "Execute plans/006-paginated-response-crashes.md"    (frontend pages)
— different files, hard deps met (plan 001 done)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. T001 baseline green → 2. T002 (plan 001) + T003 (plan 010) → 3. **STOP and VALIDATE**: `npm run verify` one command, real endpoint tests, skip-clean behavior → deployable value: trustworthy regression safety for everything after.

### Incremental Delivery

Each subsequent story phase = an independently verifiable increment; commit-per-plan + tracker rows give progress visibility at any stop point (SC-001/SC-003 live-checked by Phase 10).

---

## Notes

- [P] here means "different files AND hard deps met" — check the plan's own "Depends on" before launching
- Never improvise past a plan's STOP condition: BLOCKED-with-evidence is a valid outcome (spec Edge Cases)
- Constitution workflow §5: every work session (not every plan) logs progress/handoffs in `docs/04-implementation-log/` — part of the executor protocol, no separate task
- Re-run `npm audit --prefix frontend` right before T012 (research.md R-5)
- Plan 020 (T014) ships LangGraph per constitution Principle V (user decision 2026-11-19) — watch its pip-install STOP condition for dependency conflicts
- Operator decisions pending (NOT tasks): Docker disk move C:→E:, dev-DB reset — they block nothing above
