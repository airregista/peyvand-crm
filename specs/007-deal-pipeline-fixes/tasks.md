# Tasks: Deal Pipeline Mutation & Serialization Remediation

**Input**: Design documents from `/specs/007-deal-pipeline-fixes/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Verification & Baseline)

**Purpose**: Verify backend database fixtures and reproduction of the serialization defect

- [X] T001 Run baseline deal tests via `python -m pytest tests/test_deals.py -q` in `backend/`
- [X] T002 [P] Verify CORS preflight middleware and exception handler headers in `backend/app/main.py`

---

## Phase 2: Foundational (Backend Serialization & Schemas)

**Purpose**: Fix the root cause `MissingGreenlet` async lazy-load defect in the backend service layer

- [X] T003 Ensure `DealResponse` in `backend/app/schemas/deal.py` nests `CustomerBriefResponse` (from `app.schemas.customer`) and `PipelineStageResponse` with `from_attributes=True` to prevent lazy-load greenlet errors
- [X] T004 Update `create_deal` in `backend/app/services/deal_service.py` to eagerly load `customer` and `stage` relationships prior to returning `DealResponse`
- [X] T005 Update `update_deal` in `backend/app/services/deal_service.py` to eagerly load `customer` and `stage` relationships prior to returning `DealResponse`
- [X] T006 [P] Add regression pytest ensuring deal creation and update serialize without `MissingGreenlet` in `backend/tests/test_deals.py`

**Checkpoint**: Foundation ready — deal endpoints return HTTP 200/201 with full JSON serialization.

---

## Phase 3: User Story 1 - Deal Creation (ثبت و ایجاد معامله جدید در پایپ‌لاین) (Priority: P1) 🎯 MVP

**Goal**: Allow authenticated users to create deals from the UI modal, validating customer selection and parsing Persian numerals.  
**Independent Test**: Open `/pipeline`, click "معامله جدید", enter title and Persian value `۱۵۰،۰۰۰،۰۰۰`, select customer, and submit; verify deal card immediately appears on board.

- [X] T007 [US1] Enforce mandatory customer selection in Create Deal modal with Persian warning toast in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T008 [US1] Normalize Persian and English numeric digits in deal value input before submission in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T009 [US1] Connect Create Deal modal form submission to `POST /api/v1/deals` and trigger board refetch in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T010 [US1] Verify deal creation end-to-end without console/network 500 errors via automated integration test or browser smoke check

**Checkpoint**: User Story 1 (MVP) is complete and testable independently.

---

## Phase 4: User Story 2 - Deal Details & Inline Updates (ویرایش و ذخیره تغییرات) (Priority: P1)

**Goal**: Enable viewing deal details in the Deal Sheet, modifying title, value, or stage, and saving changes.  
**Independent Test**: Click a deal card, change its title and value, click "ذخیره تغییرات"; verify sheet closes, success toast appears, and card on board reflects changes.

- [X] T011 [US2] Wire "ذخیره تغییرات" button in `frontend/src/components/deals/deal-sheet.tsx` to dispatch `PATCH /api/v1/deals/{id}` with title, value, and stage_id
- [X] T012 [US2] Update optimistic board state and stage column totals on deal update in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T013 [US2] Display localized Persian success toast upon saving deal changes in `frontend/src/components/deals/deal-sheet.tsx`

**Checkpoint**: User Stories 1 and 2 are complete.

---

## Phase 5: User Story 3 - Deal Outcome Transition: Won & Lost (برد و باخت) (Priority: P1)

**Goal**: Finalize deals as won (emerald badge, celebratory feedback) or lost (mandatory loss reason and notes).  
**Independent Test**: Mark one deal as Won; verify emerald badge and metrics update. Mark another as Lost with reason "قیمت بالا"; verify red badge and loss reason persisted.

- [X] T014 [US3] Implement `handleWin` action in `frontend/src/components/deals/deal-sheet.tsx` calling `PATCH /api/v1/deals/{id}` with `status: "won"`
- [X] T015 [US3] Connect `LostReasonModal` submission in `frontend/src/components/deals/deal-sheet.tsx` to save `status: "lost"`, `lost_reason_category`, and `lost_reason_notes`
- [X] T016 [US3] Update column metrics and lock edit controls on terminal deals in `frontend/src/components/deals/deal-sheet.tsx`

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - Kanban Stage Transitions & Mobile Parity (Priority: P2)

**Goal**: Smoothly transition cards between columns via desktop drag-and-drop or mobile stage selector fallback.  
**Independent Test**: Drag a card on desktop or use stage dropdown on mobile viewports (<768px); verify stage transition API succeeds and totals recalculate.

- [X] T017 [US4] Verify `onDragEnd` handler in `frontend/src/app/(dashboard)/pipeline/page.tsx` calls dedicated `PATCH /api/v1/deals/{id}/stage` with `stage_id: targetStageId`
- [X] T018 [US4] Recalculate column counts and financial totals reactively upon card drop in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T018b [US4] Implement mobile-responsive stage selector in `frontend/src/components/deals/deal-sheet.tsx` and deal cards for viewports <768px with min 44x44px touch targets satisfying Constitution Principle II

**Checkpoint**: User Stories 1 through 4 are complete.

---

## Phase 7: User Story 5 - Reopening Terminal Deals (Priority: P3)

**Goal**: Allow `admin` and `sales_manager` roles to reopen closed deals, while hiding or disabling action for standard agents.  
**Independent Test**: Open a won/lost deal as admin; click "بازگشایی مجدد معامله"; verify status reverts to open.

- [X] T019 [US5] Add backend RBAC guard on deal status reset in `backend/app/api/deals.py` and `backend/app/services/deal_service.py` restricting reopening to `admin` and `sales_manager` with HTTP 403 Forbidden for `sales_agent`
- [X] T020 [US5] Render "بازگشایی مجدد معامله" button in `frontend/src/components/deals/deal-sheet.tsx` conditional upon user role

**Checkpoint**: All 5 User Stories are complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Automated test runs and pipeline verification

- [X] T021 Run backend deal test suite via `python -m pytest tests/test_deals.py -q` in `backend/`
- [X] T022 Run frontend typecheck via `npm run typecheck` in `frontend/`
- [X] T023 Execute quickstart smoke scenarios from `specs/007-deal-pipeline-fixes/quickstart.md`

---

## Phase 9: Convergence

- [X] T024 [US3] Disable and lock edit controls (title, value, stage dropdown, and save button) on terminal deals (`isTerminal && !canReopen`) in `frontend/src/components/deals/deal-sheet.tsx` per FR-004, US3/AC1, tasks.md T016 (partial)
- [X] T025 [US3] Enforce backend guard in `update_deal` in `backend/app/services/deal_service.py` to prevent standard `sales_agent` from editing terminal deals without managerial reopening per FR-004, FR-006, Constitution Principle III (partial)
- [X] T026 [US1] [US2] [US5] Implement automated regression pytest suite in `backend/tests/test_deals.py` verifying deal creation and update serialization without `MissingGreenlet`, KPI cache invalidation, and RBAC 403 Forbidden on deal reopening per SC-004, tasks.md T006/T021, Constitution Principle VI (missing)

---

## Phase 10: Convergence

- [X] T027 [CRITICAL] Validate `stage_id` on `create_deal` and `update_deal` in `backend/app/services/deal_service.py` against existing active stages of the deal's pipeline, gracefully falling back to the first available active stage (or rejecting with a Persian 4xx) so a nonexistent/inactive stage never raises an FK IntegrityError 500 per spec Edge Case "Deals on Inactive/Deleted Stages", FR-001, Constitution Principle VI (partial)
- [X] T028 [CRITICAL] Enlarge mobile quick-move stage buttons in `frontend/src/app/(dashboard)/pipeline/page.tsx` to minimum 44x44px touch targets and make them visible on touch devices (remove hover-only `opacity-0 group-hover:opacity-100` reveal) per tasks.md T018b, Constitution Principle II (partial)
- [X] T029 [US3] Enforce mandatory `lost_reason_category` when any endpoint transitions a deal to `lost` (reject `status="lost"` without a category with a Persian 4xx) in `backend/app/schemas/deal.py` or `backend/app/services/deal_service.py` per FR-005, US3/AC3, contracts/deal-contracts.md §3 (missing)
- [X] T030 Fix the three stale regression tests in `backend/tests/test_deals.py` so the suite passes: schema test must supply `last_activity_at` and real datetimes; both RBAC tests must use agent-owned terminal deals so the terminal-guard 403 branch (`deal_service.py:350-363`) is reached instead of the ownership 403 per tasks.md T021/T026, SC-004 (partial)
- [X] T031 [US1] [US2] Add endpoint-level regression pytests in `backend/tests/test_deals.py` (or a db-marked sibling) exercising `POST /api/v1/deals` and `PATCH /api/v1/deals/{id}` against the live app: full JSON serialization without `MissingGreenlet` (nested customer/stage present) and KPI cache invalidation on deal mutation per tasks.md T006/T026, SC-004, SC-002, FR-002 (missing)

---

## Phase 11: Convergence

- [X] T032 Fix `update_deal` in `backend/app/services/deal_service.py` so the `_resolve_stage`-validated stage is actually assigned to `deal.stage_id` (today the resolved value is written into the already-consumed `update_data` dict after the `setattr` loop, so a stale/invalid `stage_id` from `PATCH /api/v1/deals/{id}` still reaches the DB raw and raises an FK IntegrityError 500), and add a db-marked regression pytest patching a deal with a nonexistent `stage_id` expecting graceful fallback to the pipeline's first stage per spec Edge Case "Deals on Inactive/Deleted Stages", FR-003, tasks.md T027 (partial)
- [X] T033 Replace the hardcoded `bg-emerald-600 text-white` override on the won-status Badge in `frontend/src/components/deals/deal-sheet.tsx` with the existing house `variant="success"` emerald badge from `frontend/src/components/ui/badge.tsx` per US3/AC1, Constitution Principle II (contradicts)
