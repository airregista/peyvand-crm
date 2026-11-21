# Tasks: Full-System End-to-End Verification & Stabilization

**Input**: Design documents from `/specs/008-full-system-verification/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/008-full-system-verification/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/008-full-system-verification/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/008-full-system-verification/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/008-full-system-verification/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/008-full-system-verification/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Automated Test Baseline)

**Purpose**: Execute backend and frontend test suites to confirm clean baseline before walkthrough

- [X] T001 Execute full backend pytest suite via `python -m pytest tests/ -q` in `backend/`
- [X] T002 [P] Execute frontend typecheck and lint via `npm run typecheck && npm run lint` in `frontend/`
- [X] T003 [P] Execute frontend unit test suite via `npm test` in `frontend/`

---

## Phase 2: Foundational (Infrastructure & Health Check)

**Purpose**: Confirm Docker containers and background queues are responsive

- [X] T004 Verify Docker container health (`peyvand_backend`, `peyvand_redis`, `peyvand_postgres`) via `docker compose ps`
- [X] T005 Verify backend health endpoint via `curl -s http://localhost:8000/api/v1/health`
- [X] T005b [P] Verify standard CORS headers (`Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`) are present on both 200 OK and HTTP 4xx/5xx exception responses (FR-003) via automated curl/pytest checks

**Checkpoint**: Foundation ready — server containers and automated test suites green.

---

## Phase 3: User Story 1 - Full-Journey CRM Operational Stability (Priority: P1) 🎯 MVP

**Goal**: Navigate all 9 modules, verifying zero console errors, unhandled rejections, or network 500s.  
**Independent Test**: Perform end-to-end walkthrough of Dashboard, Leads, Customers, Pipeline, Calendar, Campaigns, Automations, Reporting, and Trash.

- [X] T006 [US1] Audit Dashboard (`/dashboard`) metrics, recent activity feeds, and theme switcher
- [X] T007 [US1] Audit Leads module (`/leads`) lead creation, status filters, priority chips, and search
- [X] T008 [US1] Audit Customers module (`/customers`) tab switching, customer profile sheet, and timelines
- [X] T009 [US1] Audit Calendar module (`/calendar`) Shamsi date picker popover and task scheduling
- [X] T010 [US1] Audit Campaigns module (`/campaigns`) campaign lifecycle state machine and recipient lists
- [X] T011 [US1] Audit Automations module (`/automations`) rule detail sheet, visual canvas, and toggles
- [X] T012 [US1] Audit Reporting module (`/reporting`) KPI conversion cards and chart rendering
- [X] T013 [US1] Audit Trash module (`/trash`) soft-deleted items list, restore actions, and purge

**Checkpoint**: User Story 1 (MVP) is complete.

---

## Phase 4: User Story 2 - Deal Mutation & ORM Serialization Remediation (Priority: P1)

**Goal**: Confirm deal creation, inline update, won transition, and lost reason dialog operate without greenlet errors.  
**Independent Test**: Create deal on `/pipeline`, edit value, mark Won, mark another Lost; verify all 4 mutations succeed.

- [X] T014 [US2] Verify deal creation modal saves without 500 error on `/pipeline`
- [X] T015 [US2] Verify inline title and value edits save from Deal Sheet on `/pipeline`
- [X] T016 [US2] Verify deal outcome Won transition updates emerald status and column metrics on `/pipeline`
- [X] T017 [US2] Verify deal outcome Lost transition persists reason and updates red badge on `/pipeline`
- [X] T017b [US2] Verify 3-tier RBAC security boundaries across roles: verify `sales_agent` cannot access company-wide metrics on `/reporting` or reopen closed deals on `/pipeline`, while `sales_manager` and `admin` retain full managerial authorization (Principle III, FR-007)

**Checkpoint**: User Stories 1 and 2 are complete.

---

## Phase 5: User Story 3 - Multilingual Persian Formatting & Responsive Usability (Priority: P2)

**Goal**: Validate Persian numeral normalization, currency helpers, Shamsi date picker, and 360px mobile to 4K desktop parity.  
**Independent Test**: Test Persian number input (`۱۲۳,۴۵۶`), 11-digit mobile phone input, and mobile drawer navigation.

- [X] T018 [US3] Verify Persian numeral parsing and live currency formatting across money fields
- [X] T019 [US3] Verify 11-digit Iranian mobile phone normalization and validation on Leads and Customers
- [X] T020 [US3] Verify mobile responsive layout (<768px): navigation drawer, card grids, touch targets

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - AI Assistant & Generative UI Integration (Priority: P2)

**Goal**: Ensure AI Assistant drawer opens cleanly, responds with Lucide icons, and streams Generative UI widgets.  
**Independent Test**: Open AI drawer, click prompt chip, verify conversational response with live CRM widget card.

- [X] T021 [US4] Verify AI Assistant drawer trigger, header logo, and quick prompt vector chips
- [X] T022 [US4] Verify LangGraph agent response streaming and inline Generative UI card rendering

**Checkpoint**: All 4 User Stories are complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final system sign-off and session report

- [X] T023 Run final complete backend test suite via `python -m pytest tests/ -q` in `backend/`
- [X] T024 Run final complete frontend verification via `npm run typecheck && npm run lint && npm test` in `frontend/`
- [X] T024b [P] Benchmark API response latency across core listing and mutation endpoints under concurrent load to confirm sub-500ms target (SC-003)
- [X] T025 Compile comprehensive system stability report in `docs/04-implementation-log/`

---

## Phase 8: Convergence

- [X] T026 Enforce minimum 44x44px mobile touch targets across notification-bell.tsx, dialog close buttons, and shell action buttons per Constitution II (partial)
- [X] T027 Ensure standard CORS headers on all 4xx/5xx responses including CSRF short-circuits in main.py with automated regression tests per FR-003, T005b (partial)
- [X] T028 Add automated RBAC regression tests for deal reopening restriction (agent 403, manager 200) and automation rule mutations per FR-007, Constitution III (partial)
- [X] T029 Implement automated latency benchmark test suite verifying core listing and mutation endpoints respond in <500ms per SC-003, T024b (missing)

---

## Phase 9: Convergence

- [X] T030 Replace hardcoded palette color classes (text-emerald-600, bg-amber-500/10, text-blue-600, text-gray-600, ...) with semantic design tokens across all 9 module pages and shared components (dashboard, calendar, reporting, leads, automations, trash, deal-sheet, widgets, toast, badge), adding success/warning/info tokens to globals.css and tailwind.config.ts as needed per Constitution II (contradicts)
- [X] T031 Add automated CORS regression tests asserting Access-Control-Allow-Origin and Access-Control-Allow-Credentials on 4xx/5xx responses (CSRF 403 short-circuit, 422 validation, 500 handler) per FR-003, T005b, T027 (partial)
- [X] T032 Implement automated latency benchmark tests verifying core listing and mutation endpoints respond in <500ms per SC-003, T024b, T029 (missing)
- [X] T033 Replace window.location.href navigation in GenerativeLeadCardList with in-app router navigation (no full page reload) per US4/AC2, FR-008 (contradicts)
- [X] T034 Load Vazirmatn via next/font/google in app/layout.tsx (replacing the CSS @import in globals.css) and remove font-mono digit styling in generative-ui widgets so the UI renders exclusively in Vazirmatn per Constitution II, SC-005 (partial)
- [X] T035 Add positive RBAC regression test that sales_manager can reopen a terminal deal (HTTP 200) per FR-007, T028 (partial)

