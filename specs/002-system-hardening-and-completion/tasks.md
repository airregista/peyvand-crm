---
description: "Task list for comprehensive CRM system hardening and completion"
---

# Tasks: 002-system-hardening-and-completion (ارتقا، تثبیت امنیتی و رفع نقایص جامع سامانه CRM پیوند)

**Input**: Design documents from `specs/002-system-hardening-and-completion/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api-spec.md`, `quickstart.md`
**Constitution Reference**: `.specify/memory/constitution.md` (Strict 3-Tier RBAC, Vazirmatn font, RTL layout, Async Redis queue, Ponytail minimal-diff philosophy)

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g. [US1], [US2], etc. - omitted for Setup, Foundational, and Polish)
- Clear file paths specified in all descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Test infrastructure, configuration anchors, and project tooling setup.

- [X] T001 Configure backend test fixtures and mock database engine in backend/tests/conftest.py for async pytest execution
- [X] T002 [P] Configure backend upload storage anchor directory resolution in backend/app/core/config.py ensuring backend/uploads/ path resolves consistently
- [X] T003 [P] Add Next.js ESLint / TypeScript configuration file in frontend/.eslintrc.json to enable non-interactive linting

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core model discovery registry and shared authorization prerequisites that MUST be complete before ANY user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Register and export all 12 core models (User, UserRole, Company, Customer, CustomerTimeline, Lead, LeadStatus, LeadPriority, Deal, DealStatus, CurrencyCode, Pipeline, PipelineStage, Activity, ActivityType, Attachment, AttachmentEntityType, Campaign, CampaignLog, CampaignChannel, CampaignStatus, AutomationRule) in backend/app/models/__init__.py to provide complete schema metadata for Alembic and relationships
- [X] T005 [P] Export and validate check_record_access helper in backend/app/api/deps.py to enforce strict 3-tier RBAC across object-level lookups

**Checkpoint**: Foundation ready - user story implementation can now begin.

---

## Phase 3: User Story 1 - Reliable & Crash-Resilient Tabular Data Exports (Priority: P1) 🎯 MVP

**Goal**: Fix CSV exports for Leads, Customers, and Deals so they execute reliably without 500 runtime crashes and produce UTF-8 BOM localized files.

**Independent Test**: Issue authenticated `GET /api/v1/leads/export` and `GET /api/v1/customers/export` requests with records in all statuses and verify HTTP 200 responses with valid Persian headers and values.

### Tests for User Story 1 ⚠️

- [X] T006 [P] [US1] Write automated regression test in backend/tests/test_exports_crash_fix.py covering Lead CSV export with LeadStatus.LOST, zero-records export edge case, and Customer CSV export with eager-loaded Customer.owner

### Implementation for User Story 1

- [X] T007 [P] [US1] Add explicit owner relationship owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id]) in backend/app/models/customer.py to resolve Customer.owner eager-loading during export
- [X] T008 [US1] Update status_labels dictionary in backend/app/api/leads.py replacing non-existent LeadStatus.UNQUALIFIED with LeadStatus.LOST: "رد شده / سوخته"
- [X] T009 [US1] Harden Customer CSV export in backend/app/api/customers.py to safely handle records where owner or company is null and output UTF-8 BOM (\ufeff)
- [X] T010 [US1] Harden Deal CSV export in backend/app/api/deals.py ensuring localized stage names and currency values format cleanly without throwing errors on null fields

**Checkpoint**: At this point, User Story 1 (MVP) is fully functional and independently testable.

---

## Phase 4: User Story 2 - Strict Access Control & File Attachment Integrity (Priority: P1)

**Goal**: Eliminate IDOR vulnerabilities on attachment endpoints, enforce 3-tier RBAC ownership, sanitize filenames against path traversal, and prevent lead leakage in AI assistant tools.

**Independent Test**: As Sales Agent 2, attempt to download or delete an attachment uploaded by Sales Agent 1 on an unassigned entity and assert `403 Forbidden`. Attempt filename path traversal `../../etc/passwd` and assert clean sanitization.

### Tests for User Story 2 ⚠️

- [X] T011 [P] [US2] Write security test suite in backend/tests/test_attachments_security.py verifying 403 Forbidden for cross-agent IDOR download/delete attempts, successful download for admin/manager/owner, and filename traversal sanitization

### Implementation for User Story 2

- [X] T012 [P] [US2] Implement filename sanitization and secure path resolution in backend/app/api/attachments.py using Path(file.filename or "file").name and validating against allowed MIME prefixes (image/, application/pdf, application/vnd.ms-excel, application/vnd.openxmlformats-officedocument., text/plain)
- [X] T013 [US2] Enforce RBAC ownership checks on GET /attachments/{attachment_id}/download and DELETE /attachments/{attachment_id} in backend/app/api/attachments.py using check_record_access(current_user, attachment.uploaded_by_id) and parent entity ownership validation for sales agents
- [X] T014 [P] [US2] Scope lead search tool in backend/app/ai/tools.py by checking caller role, filtering by Lead.assigned_to_id == current_user.id when caller has sales_agent role

**Checkpoint**: User Stories 1 AND 2 are both functional and verified independently.

---

## Phase 5: User Story 3 - Safe Organizational Lifecycle & Database Migration Parity (Priority: P1)

**Goal**: Prevent silent cascade deletion of customer contacts when a company/organization is deleted, and establish a full baseline Alembic migration containing all 12 models.

**Independent Test**: Delete a company associated with multiple customers; verify the company record is deleted while customer records remain intact with `company_id = NULL`. Run Alembic autogenerate to confirm all 12 models are recognized.

### Tests for User Story 3 ⚠️

- [X] T015 [P] [US3] Write unit/integration test in backend/tests/test_cascade_and_models.py verifying that deleting a Company sets Customer.company_id = NULL without deleting the customer record

### Implementation for User Story 3

- [X] T016 [US3] Update Company.customers relationship in backend/app/models/customer.py from cascade="all, delete-orphan" to verbatim cascade="save-update, merge"
- [X] T017 [US3] Generate baseline Alembic revision script in backend/alembic/versions/0001_initial_schema.py tracking all 12 registered models

**Checkpoint**: User Stories 1, 2, and 3 (all P1 items) are complete and verified.

---

## Phase 6: User Story 4 - High-Throughput Analytics & Bounded Notification Polling (Priority: P2)

**Goal**: Eliminate N+1 query loops across manager leaderboard reporting and lead round-robin distribution, decouple customer interaction loading, and bound notification polling queries to sub-50ms latency.

**Independent Test**: Execute `GET /api/v1/reporting/agent-performance` and `GET /api/v1/notifications/poll` with 50 seeded agents, verifying single-batch SQL execution and response time under 1 second.

### Tests for User Story 4 ⚠️

- [X] T018 [P] [US4] Write performance test in backend/tests/test_query_optimizations.py asserting batched execution for leaderboard, lead distribution, and notification polling

### Implementation for User Story 4

- [X] T019 [US4] Refactor get_agent_leaderboard in backend/app/services/reporting_service.py to use two batched SQL queries with GROUP BY (aggregating deals by owner_id and activities by assigned_to_id), reducing queries from 4N+1 to 3
- [X] T020 [US4] Refactor get_next_round_robin_agent in backend/app/services/lead_service.py to use a single GROUP BY assigned_to_id query counting active un-converted leads instead of per-agent query iteration
- [X] T021 [P] [US4] Decouple Customer.interactions eager-loading from list_customers in backend/app/services/customer_service.py, reserving interaction timeline loading strictly for get_customer_by_id
- [X] T022 [US4] Rewrite rotten deal detection in backend/app/api/notifications.py to join PipelineStage directly in SQL with Deal.last_activity_at <= func.now() - (PipelineStage.rotten_days * func.cast('1 day', INTERVAL)) and strict LIMIT 5, eliminating in-memory table scans

**Checkpoint**: User Story 4 is complete with all N+1 loops eliminated and polling queries bounded.

---

## Phase 7: User Story 5 - Persistent Dashboard Shell & Seamless Session Continuity (Priority: P2)

**Goal**: Create a unified Next.js dashboard layout that eliminates shell remounting and layout flash, protect routes with an unauthenticated guard, and provide silent token refresh via `POST /api/v1/auth/refresh` and client HTTP interceptor.

**Independent Test**: Navigate between `/dashboard`, `/leads`, and `/pipeline`, confirming `<Shell>` does not remount. Test silent token refresh by issuing a request with an expired access token and verifying automatic renewal with the refresh token.

### Tests for User Story 5 ⚠️

- [X] T023 [P] [US5] Write unit test in backend/tests/test_auth_refresh.py verifying POST /api/v1/auth/refresh issues a fresh access token for a valid refresh token and rejects expired/invalid tokens with 401

### Implementation for User Story 5

- [X] T024 [US5] Implement POST /api/v1/auth/refresh endpoint in backend/app/api/auth.py accepting {"refresh_token": str}, validating via security.decode_token, and returning a new 60-minute access token
- [X] T025 [P] [US5] Create unified dashboard layout in frontend/src/app/(dashboard)/layout.tsx wrapping all children with persistent Shell, an unauthenticated route guard redirecting to /login, and a Persian loading skeleton
- [X] T026 [US5] Remove redundant local Shell wrappers and local header/sidebar imports from all 9 dashboard pages in frontend/src/app/(dashboard)/ (dashboard, leads, customers, pipeline, calendar, campaigns, automations, reporting, trash)
- [X] T027 [US5] Update client API client in frontend/src/lib/api.ts with an automatic 401 response interceptor that calls POST /api/v1/auth/refresh using stored refresh_token, retrying original request on success or clearing tokens and redirecting to /login on failure

**Checkpoint**: User Story 5 is complete with smooth persistent navigation and silent token refresh.

---

## Phase 8: User Story 6 - Reliable Event-Driven Automation Execution (Priority: P3)

**Goal**: Connect `AutomationEngine.execute_event` to lead creation, deal creation, and deal stage change endpoints with strict 3-depth recursion safeguards.

**Independent Test**: Configure an automation rule, create a lead matching criteria, and verify that the automation action triggers and logs an execution entry.

### Tests for User Story 6 ⚠️

- [X] T028 [P] [US6] Write integration test in backend/tests/test_automations_triggers.py validating that creating a lead and updating a deal stage invokes AutomationEngine.execute_event and logs rule execution without exceeding depth limit 3

### Implementation for User Story 6

- [X] T029 [US6] Connect AutomationEngine.execute_event("on_lead_created", lead_data) hook in backend/app/api/leads.py upon successful lead creation commit
- [X] T030 [US6] Connect AutomationEngine.execute_event("on_deal_created", deal_data) and execute_event("on_deal_stage_changed", deal_data) hooks in backend/app/api/deals.py upon deal creation and stage transition commits

**Checkpoint**: User Story 6 is complete with event-driven automation triggers active.

---

## Phase 9: User Story 7 - Interactive Pipeline Kanban & Persian Calendar Scheduler (Priority: P3)

**Goal**: Enhance pipeline board with smooth touch and desktop drag-and-drop Kanban transitions with optimistic total updates, and build a monthly/weekly Persian Jalali calendar grid.

**Independent Test**: Drag a deal card to a different stage on `/pipeline` and verify optimistic update followed by backend persistence. Open `/calendar` and verify Persian month/day grid rendering scheduled activities.

### Implementation for User Story 7

- [X] T031 [P] [US7] Enhance Kanban board in frontend/src/app/(dashboard)/pipeline/page.tsx supporting HTML5/touch drag-and-drop transitions between stages with optimistic stage column totals and error rollbacks
- [X] T032 [P] [US7] Implement Persian (Jalali) monthly and weekly grid calendar view in frontend/src/app/(dashboard)/calendar/page.tsx using Intl.DateTimeFormat("fa-IR") to render Shamsi months, day numbers, and scheduled activity badges

**Checkpoint**: All user stories (P1, P2, P3) are complete and independently testable.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Documentation updates, full regression testing, and final quality validation.

- [X] T033 [P] Update API documentation and feature change log in docs/00-STATE.md and docs/04-implementation-log/ reflecting resolved issues and new endpoints
- [X] T034 Run full backend automated test suite across all new tests (pytest tests/ -v) verifying 100% pass rate
- [X] T035 Run Next.js frontend TypeScript validation (cd frontend; npx tsc --noEmit) to verify zero type regressions
- [X] T036 Execute end-to-end verification scenarios per specs/002-system-hardening-and-completion/quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion - **BLOCKS all user stories**.
- **User Stories (Phase 3 through Phase 9)**: All depend on Foundational phase (T004, T005) completion.
  - Can proceed sequentially in priority order (P1 → P2 → P3) or in parallel across independent developers.
- **Polish (Phase 10)**: Depends on completion of all targeted user stories.

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Can start after Foundational (Phase 2). No dependencies on other stories.
- **User Story 2 (P1)**: Can start after Foundational (Phase 2). Depends on `check_record_access` from T005.
- **User Story 3 (P1)**: Can start after Foundational (Phase 2). Depends on T004 (all models exported for Alembic).
- **User Story 4 (P2)**: Can start after Foundational (Phase 2). Independent of other stories.
- **User Story 5 (P2)**: Can start after Foundational (Phase 2). Frontend layout and backend auth refresh are independent.
- **User Story 6 (P3)**: Can start after Foundational (Phase 2). Integrates with `leads.py` and `deals.py`.
- **User Story 7 (P3)**: Can start after Foundational (Phase 2). Frontend views (Kanban and Calendar) build on existing API models.

### Within Each User Story

- Tests (when included) MUST be written first.
- Models and schemas before services.
- Services before API endpoints and router hooks.
- Core backend changes before frontend client integration.
- Story complete and verified before declaring checkpoint reached.

---

## Parallel Execution Opportunities

- **Setup & Foundational**:
  - `T002` (config path anchor) and `T003` (frontend ESLint config) can run in parallel with `T001`.
  - `T005` (check_record_access) can run in parallel with `T004` (models __init__.py).
- **User Story 1**:
  - `T006` (export test) and `T007` (Customer.owner relationship) can run in parallel.
- **User Story 2**:
  - `T011` (security test), `T012` (filename sanitization), and `T014` (AI tool scoping) can run in parallel.
- **User Story 3**:
  - `T015` (cascade test) can run in parallel with `T016` (cascade relationship update).
- **User Story 4**:
  - `T018` (performance test) and `T021` (customer timeline decoupling) can run in parallel.
- **User Story 5**:
  - `T023` (refresh test), `T024` (refresh endpoint), and `T025` (dashboard layout) can run in parallel.
- **User Story 6**:
  - `T028` (automation test) can run in parallel with router integration tasks.
- **User Story 7**:
  - `T031` (Kanban drag-and-drop) and `T032` (Jalali calendar grid) can run completely in parallel.

---

## Parallel Example: User Story 1 & User Story 2

```bash
# In parallel - Model update and test writing for US1:
Task: "T006 [P] [US1] Write automated regression test in backend/tests/test_exports_crash_fix.py"
Task: "T007 [P] [US1] Add explicit owner relationship owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id]) in backend/app/models/customer.py"

# In parallel - Attachment sanitization and AI tool scoping for US2:
Task: "T012 [P] [US2] Implement filename sanitization and secure path resolution in backend/app/api/attachments.py"
Task: "T014 [P] [US2] Scope lead search tool in backend/app/ai/tools.py"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete **Phase 1: Setup** (`T001` - `T003`).
2. Complete **Phase 2: Foundational** (`T004` - `T005`) - blocking prerequisites.
3. Complete **Phase 3: User Story 1** (`T006` - `T010`).
4. **STOP and VALIDATE**: Verify that Lead, Customer, and Deal exports generate valid UTF-8 CSVs without 500 errors.
5. Deploy/Demo MVP increment.

### Incremental Delivery (Priority Order)

1. **Iteration 1 (MVP - P1 Data Integrity & Safety)**:
   - Deliver US1 (Exports), US2 (Attachment Security & IDOR), and US3 (Company Cascade & Alembic).
   - Guarantees zero data loss, secure document boundaries, and complete database migrations.
2. **Iteration 2 (P2 Performance & UX Core)**:
   - Deliver US4 (Aggregated Leaderboard & Bounded Poller) and US5 (Unified Dashboard Layout & Token Refresh).
   - Eliminates N+1 database pressure and delivers smooth, persistent navigation without mid-session logouts.
3. **Iteration 3 (P3 Automations & Productivity Polish)**:
   - Deliver US6 (Event-Driven Automations) and US7 (Kanban Drag-and-Drop & Jalali Calendar Grid).
   - Connects business event triggers and maximizes sales agent productivity on desktop and mobile.
4. **Iteration 4 (Final Polish)**:
   - Execute Phase 10 verification and documentation updates (`T033` - `T036`).

---

## Notes

- Every task strictly adheres to the format: `- [ ] [TaskID] [P?] [Story?] Description with file path`.
- All database model updates respect the exact constraints documented in `data-model.md`.
- No speculative abstractions or unnecessary wrappers are added, preserving the Ponytail implementation philosophy.
