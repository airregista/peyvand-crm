---
description: "Task list for feature 003-audit-fixes-and-hardening"
---

# Tasks: Audit Remediation, System Hardening & Optimization

**Input**: Design documents from `/specs/003-audit-fixes-and-hardening/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api-spec.md, quickstart.md — all complete and clarify-synced (2026-11-19).

**Tests**: Included ONLY where plan.md explicitly lists test files (`backend/tests/test_auth_refresh.py`, `backend/tests/test_attachments_security.py`) and as a final quickstart validation pass. No other test suites requested.

**Organization**: Tasks grouped by user story (US1–US7) per spec.md priorities.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to
- Exact file paths in descriptions; constraints quoted verbatim from data-model.md

## Path Conventions

- **Web app**: `backend/app/...`, `backend/tests/...`, `frontend/src/...` (matches plan.md Project Structure)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verify the working baseline before touching code

- [X] T001 Verify environment per quickstart.md §1–2: `docker compose up -d` (Postgres :5432, Redis :6379), `alembic upgrade head`, `python -m app.initial_data`, frontend `npm install` — confirm clean baseline before any change

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared schema + helpers that user stories depend on

- [X] T002 Alembic migration in `backend/alembic/versions/`: pre-migration dedup cleanup (keep lowest-id active record per phone), then partial unique index on `customers.phone` and `leads.phone` "WHERE deleted_at IS NULL" (Data-Model §1.4 Uniqueness Invariant, FR-007a)
- [X] T003 [P] Define `ensure_utc(dt)` helper in `backend/app/services/deal_service.py` per Research §Topic 6: naive → `dt.replace(tzinfo=timezone.utc)`, aware → `dt.astimezone(timezone.utc)`

**Checkpoint**: Foundation ready — user story implementation can begin

---

## Phase 3: User Story 1 — Reliable CSV Export & Bulk Import (P1) ⭐ MVP

**Goal**: Authenticated CSV export works; 1,000-row imports complete < 1000ms with Skip & Report dedup
**Independent Test**: quickstart.md Scenario C + Scenario E (500 contacts, < 1000ms, duplicates reported in `errors` with row index)

- [X] T004 [P] [US1] Export `downloadBlob(url, filename)` helper in `frontend/src/lib/api.ts` using `getAccessToken()` + `API_BASE_URL` with automatic 401 refresh (FR-001/FR-002, Research §Topic 1)
- [X] T005 [P] [US1] Refactor "خروجی اکسل (CSV)" button in `frontend/src/app/(dashboard)/customers/page.tsx` to use `downloadBlob` (remove raw `fetch`, `localStorage.getItem("token")`, hardcoded `http://localhost:8000/api/v1`)
- [X] T006 [P] [US1] Refactor `frontend/src/components/shared/csv-import-dialog.tsx` to `apiFetch` (already supports FormData without overriding multipart headers) and `frontend/src/app/(dashboard)/leads/page.tsx` export to `downloadBlob`
- [X] T007 [P] [US1] Create phone normalization utility in `backend/app/utils/normalize.py`: Persian ۰-۹ → Latin digits, `+98`/`0098` → `0`, strip separators, canonical 11-digit `09xxxxxxxxx` (Spec §Assumptions) — used as the dedup match key
- [X] T008 [US1] Rewrite `import_customers_csv` in `backend/app/api/customers.py`: normalize phones, single set query `SELECT phone FROM customers WHERE phone IN :batch_phones AND deleted_at IS NULL`, single bulk commit, Skip & Report (`total_rows`, `imported_count`, `skipped_count`, `errors: [{row, phone, reason}]` per Contracts §4.1); CSV encoding detection per Spec §Edge Cases — read BOM first (UTF-8-sig), fall back to UTF-8 strict, then Windows-1256, rejecting only when none decode
- [X] T009 [US1] Mirror the same batch logic (incl. encoding detection) for `import_leads_csv` in `backend/app/api/leads.py`
- [X] T010 [US1] [SUPERSEDED by T036] Catch unique-constraint `IntegrityError` in both import endpoints and route the offending row through the same Skip & Report path (FR-007a; no raw DB error to client) — kept for history; T036 is the active per-row savepoint implementation

**Checkpoint**: US1 independently testable (SC-001, SC-002 < 1000ms)

---

## Phase 4: User Story 2 — Resilient Authentication & Strict Access Control (P1)

**Goal**: Token-type confusion impossible; attachments authorized upload+download, non-blocking I/O
**Independent Test**: quickstart.md Scenario A (pytest token separation) + Scenario B prerequisites

- [X] T011 [P] [US2] Enforce `payload.get("type") == "access"` in `backend/app/api/deps.py:get_current_user`; reject otherwise with 401 detail `"توکن نامعتبر یا منقضی است."` (Data-Model §1.1 Invariant)
- [X] T012 [P] [US2] Enforce `type == "refresh"` in `backend/app/api/auth.py:refresh_access_token`; reject otherwise with 401 detail `"توکن دسترسی در این اندپوینت پذیرفته نمی‌شود."` (Contracts §1.1)
- [X] T013 [P] [US2] Parent entity + ownership checks in `backend/app/api/attachments.py` upload: parent exists and `deleted_at IS NULL` else 404; `admin`/`sales_manager` allowed; `sales_agent` only if `customer.owner_id`/`deal.owner_id`/`lead.assigned_to_id == user.id` else 403 (Data-Model §1.3)
- [X] T014 [P] [US2] Storage hardening in same file: writes via `asyncio.to_thread`, partitioned path `uploads/{entity_type}/{YYYY-MM}/{uuid}_{safe_filename}`, `file_size <= 10,485,760` bytes, `file_name String(255)`, early Content-Length guard → 413 before transfer (FR-005, Contracts §2.1/§2.2)
- [X] T015 [US2] Add `GET /api/v1/attachments/{attachment_id}/download` in `backend/app/api/attachments.py`: identical authz to upload, binary stream with `Content-Disposition: attachment; filename="<file_name>"` (Contracts §2.2) — authz refined by T037 (uploader bypass removed)
- [X] T016 [P] [US2] Regression tests in `backend/tests/test_auth_refresh.py`: access token rejected on `/auth/refresh`; refresh token rejected as Bearer on `/customers` (SC-004)
- [X] T017 [P] [US2] Regression tests in `backend/tests/test_attachments_security.py`: cross-agent upload/download → 403; deleted parent → 404; >10 MB Content-Length → 413

**Checkpoint**: US2 independently testable (SC-004 zero confusion)

---

## Phase 5: User Story 3 — Cohesive Lead Conversion & Pipeline Visibility (P2)

**Goal**: Converted deals always land on the default pipeline's first stage
**Independent Test**: quickstart.md Scenario B (deal appears in `stages[0]` of active board)

- [X] T018 [US3] In `backend/app/services/lead_service.py`: resolve-or-create default pipeline (self-healing per FR-006a — none → create with initial stage; multiple → lowest `id`), set `deal.pipeline_id` and `deal.stage_id` = stage with lowest `order_index ASC` (Data-Model §1.2)
- [X] T019 [US3] Fix manual deal-create stage fallback in `frontend/src/app/(dashboard)/pipeline/page.tsx` (plan.md Project Structure; extends FR-006's guarantee to the manual create flow so deals never save without a stage)

**Checkpoint**: US3 independently testable (SC-003)

---

## Phase 6: User Story 4 — Accurate Stagnant Alerts & Timezone (P2)

**Goal**: Rotten-deal and reminder math exact in UTC
**Independent Test**: Set due dates across differing client/server timezones; "X days inactive" matches UTC elapsed

- [X] T020 [US4] Apply `ensure_utc` to `last_activity_at` (`DateTime(timezone=True)`) inactivity/rotten calculations in `backend/app/services/deal_service.py` (replaces `.replace(tzinfo=utc)` misuse, Research §Topic 6)
- [X] T021 [US4] Apply `ensure_utc` in reminder/due filters in `backend/app/api/notifications.py`

**Checkpoint**: US4 independently testable (SC-005)

---

## Phase 7: User Story 5 — Scalable Browsing & Bounded Queries (P3)

**Goal**: Listings paginated and bounded under 10k+ rows
**Independent Test**: `GET /activities|trash|companies/all` return `PaginatedResponse` with defaults and reject `page_size > 100` with 422

- [X] T022 [P] [US5] Add pagination to `backend/app/api/activities.py`: `page >= 1`, `page_size` int `>= 1 and <= 100` default 50, out-of-range → 422 Persian message (FR-009a), response `PaginatedResponse[ActivityResponse]` (`items`, `total`, `page`, `page_size`, `total_pages` per Data-Model §1.5) — Persian detail completed by T038
- [X] T023 [P] [US5] Same for `backend/app/api/trash.py` — Persian 422 detail completed by T038
- [X] T024 [P] [US5] Same for `/customers/companies/all` in `backend/app/api/customers.py` (default 50 — was 100, Contracts §5.3 note); also bound Kanban board query in deals to open/recent deals (Research §Topic 7) — Persian 422 detail completed by T038

**Checkpoint**: US5 independently testable

---

## Phase 8: User Story 6 — Async Actions & Queue Dispatching (P3)

**Goal**: Campaigns/automations dispatch via ARQ; launch fails safe
**Independent Test**: quickstart.md Scenario F (launch → "sending" with Redis; Redis down → 503 + status stays "draft")

- [X] T025 [US6] In `backend/app/api/campaigns.py`: ARQ Redis pool, enqueue `dispatch_campaign_batch(campaign_id)`, set `campaign.status = "sending"`; on connection failure revert to `draft`, log, return 503 `"خطا در برقراری ارتباط با صف پردازش پیام‌ها. وضعیت کمپین در حالت پیش‌نویس باقی ماند."` (Contracts §6.1)
- [X] T026 [P] [US6] Implement ARQ worker handlers in `backend/app/workers/tasks.py`
- [X] T027 [P] [US6] Dispatch automation SMS/email actions through ARQ with error boundaries in `backend/app/services/automation_service.py` (Constitution Principle IV)

**Checkpoint**: US6 independently testable

---

## Phase 9: User Story 7 — Verification Baseline & Containerization (P4)

**Goal**: lint exit 0; one-command full stack
**Independent Test**: `npm --prefix frontend run lint` exit 0; `docker compose up` brings up 5 healthy tiers

- [X] T028 [P] [US7] Add `eslint` + `eslint-config-next` to `frontend/package.json` devDependencies; resolve findings until `npm run lint` exits 0 (SC-006, FR-011; test-execution baseline verified in T001)
- [X] T029 [P] [US7] Create `backend/Dockerfile`
- [X] T030 [P] [US7] Create `frontend/Dockerfile`
- [X] T031 [US7] Expand `docker-compose.yml` with `backend`, `worker`, `frontend` services — full 5-tier stack: Postgres, Redis, API, Worker, Next.js (FR-012, SC-007)

**Checkpoint**: US7 independently testable

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T032 [P] Restore AI Assistant Drawer trigger: pass `onOpenAiAssistant` from `frontend/src/app/(dashboard)/layout.tsx` to Shell (Constitution Principle V mandate — pre-existing regression restored within this feature's scope per plan.md; not spec-derived)
- [X] T033 [SUPERSEDED by T042] Run full quickstart.md validation (Scenarios A–F) and record results — kept for history; T042 is the single active validation task
- [X] T034 Write session log to `docs/04-implementation-log/` per Constitution workflow §5

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1**: No dependencies
- **Phase 2**: After Phase 1 — T002 blocks US1 (T008–T010); T003 blocks US4 (T020–T021)
- **US1–US7**: All after Phase 2; independent of each other except:
  - US2 T016–T017 (tests) written after their implementation tasks in the same phase
  - US5 T024 touches `customers.py`, which US1 T008 also edits — run sequentially, not in parallel
- **Polish**: After all desired stories
- **Phase 11 (Convergence)**: After Phases 1–10. T035 must land before any final campaign/queue validation; T036 depends on T002 (migration applied); T042 depends on Postgres/Redis availability and should be last; T037/T038/T039/T040/T041/T043 are otherwise independent.

### Parallel Opportunities
- Phase 2: T002 ∥ T003
- US1: T004–T007 all parallel (distinct files); then T008 → T009 → T010 sequential
- US2: T011 ∥ T012 ∥ T013/T014 (attachments.py) ∥ T016 ∥ T017; T015 after T013
- US5: T022 ∥ T023 ∥ T024; US7: T028 ∥ T029 ∥ T030

## Parallel Example: User Story 2

```text
Task: "Enforce type == access in backend/app/api/deps.py"
Task: "Enforce type == refresh in backend/app/api/auth.py"
Task: "Parent entity + ownership checks in backend/app/api/attachments.py"
Task: "Regression tests in backend/tests/test_auth_refresh.py"
Task: "Regression tests in backend/tests/test_attachments_security.py"
```

## Implementation Strategy

### MVP First (User Story 1)
1. Phase 1 → Phase 2 → US1 (CSV export/import fixed and fast)
2. **STOP and VALIDATE** (quickstart Scenarios C + E)
3. Then US2 (security), then P2→P4 stories in order

### Incremental Delivery
Each story is independently deployable; US2 strongly recommended before any production exposure (token confusion is an active vulnerability).

---

## Phase 11: Convergence

- [X] T035 [CRITICAL] Align ARQ Redis DSN across producer and worker: use the same settings.REDIS_URL in backend/app/api/campaigns.py (launch), backend/app/services/automation_service.py (dispatch), and backend/app/workers/worker.py so enqueued jobs reach the worker (FR-010, contradicts) — VERIFIED: Scenario F end-to-end (launch → sending → worker picked up dispatch_campaign_batch → campaign COMPLETED, 7007 sent)
- [X] T036 [HIGH] Handle unique-constraint violations per row with Skip & Report in backend/app/api/customers.py and backend/app/api/leads.py — implemented as bulk flush + post-commit reconciliation (per-row savepoints measured 6.1s/1000 rows and violated SC-002; reconciliation preserves Skip & Report semantics: raced phones land in errors[] and skipped_count, no 409 on the happy path)
- [X] T037 [HIGH] Remove the uploader-only access bypass in verify_attachment_access (backend/app/api/attachments.py) so a sales_agent may download only when they own/are assigned to the parent record, matching the upload rule (FR-004a, contradicts)
- [X] T038 [HIGH] Add a RequestValidationError handler in backend/app/main.py so page_size > 100 returns HTTP 422 with a Persian detail, not Pydantic's English default (FR-009a, partial) — VERIFIED: invalid campaign payload returned {"field":"...","message":"مقدار نامعتبر"}
- [X] T039 [MEDIUM] Align AttachmentEntityType with the three supported values (customer, deal, lead) in backend/app/models/attachment.py and backend/app/api/attachments.py; ACTIVITY member removed, Lead branch made explicit (Data-Model 1.3, contradicts)
- [X] T040 [MEDIUM] Add a benchmark test asserting a 1,000-contact CSV import completes in under 1000ms (SC-002, partial) — backend/tests/test_import_benchmark.py: measured 368ms (PASS)
- [X] T041 [MEDIUM] Add regression tests for ensure_utc across the SC-005 verification timezone set (UTC, Asia/Tehran, Europe/Berlin, America/New_York) including DST boundaries (SC-005, partial) — backend/tests/test_timezone.py: 14/14 PASS
- [X] T042 [MEDIUM] Run full quickstart.md validation (Scenarios A-F) and record results — ALL PASS with Docker Postgres+Redis: A (12/12 pytest auth+attachments), B (lead→convert→board first stage), C (CSV export 921KB), D (lint exit 0), E (500 import + 500 dup skip, 533ms/25ms), F (campaign launch → sending → worker COMPLETED). Also fixed: 0001 migration regenerated from models (9 tables were drifted), UnboundLocalError `now` in deal_service board query, missing eager-loads on Deal.customer.company/interactions
- [X] T043 [LOW] Align the default page_size of list_customers and list_leads from 20 to 50 to match the single documented pagination default (Data-Model 1.5, partial)

---

## Notes
- Tasks map to file paths in plan.md Project Structure; constraints quoted verbatim from data-model.md
- `shortcut:` markers from data-model (e.g. pre-dedup cleanup before unique index) are honored in T002
- Commit after each task; checkboxes here are implementation state (unlike reviewer checklists in `checklists/`)
