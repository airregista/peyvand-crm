# Tasks: Remediation of Code Review Findings

**Input**: Design documents from `/specs/005-remediate-review-findings/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Configuration & Limits)

**Purpose**: Define configuration constants for upload bounds and allowed attachment types

- [X] T001 Ensure `MAX_IMPORT_BYTES = 5 * 1024 * 1024` (5MB) and `ALLOWED_ATTACHMENT_MIME_TYPES` are defined in `backend/app/core/config.py`
- [X] T002 [P] Verify baseline backend test suite status via `python -m pytest tests/ -q` in `backend/`

---

## Phase 2: Foundational (Test Infrastructure)

**Purpose**: Test fixtures to verify memory bounding, company linkage, and error isolation

- [X] T003 Create test fixture for faulty automation engine mock in `backend/tests/test_leads.py`
- [X] T004 [P] Create test fixture for multi-company CSV import in `backend/tests/test_csv_import.py`

**Checkpoint**: Foundation ready — test fixtures in place to drive remediation.

---

## Phase 3: User Story 1 - Resilient Lead Capture Under Automation Faults (Priority: P1) 🎯 MVP

**Goal**: Guarantee lead records commit safely and client receives HTTP 201 even if secondary automations throw errors.  
**Independent Test**: Trigger lead creation while automation engine raises an unhandled exception; verify lead row is committed, client receives 201, and error is logged.

- [X] T005 [US1] Audit and verify automation dispatch in `backend/app/services/lead_service.py` uses isolated `try...except Exception` with structured `logger.exception`
- [X] T006 [US1] Ensure DB session commits the lead before dispatching secondary automation events in `backend/app/services/lead_service.py`
- [X] T007 [US1] Verify lead fault isolation test passes via `python -m pytest tests/test_leads.py -k "test_create_lead_automation_error_does_not_fail_lead" -q` in `backend/`

**Checkpoint**: User Story 1 (MVP) is complete and testable independently.

---

## Phase 4: User Story 2 - Complete Company Association in Customer Data Imports (Priority: P2)

**Goal**: Create missing companies and link `customer.company_id` during CSV import so no customer remains orphaned.  
**Independent Test**: Import CSV with 5 customer rows referencing a new company; verify exactly 1 company created and all 5 customers linked.

- [X] T008 [US2] Extract unique company names from CSV rows and query/create missing `Company` records in bulk in `backend/app/services/csv_import.py`
- [X] T009 [US2] Build name-to-id company lookup map and assign `customer.company_id` to valid customer rows in `backend/app/services/csv_import.py`
- [X] T010 [US2] Add unit test in `backend/tests/test_csv_import.py` verifying new companies created and customers linked upon import

**Checkpoint**: User Stories 1 and 2 are complete.

---

## Phase 5: User Story 3 - Early Upload Size Bounding (Priority: P3)

**Goal**: Abort streaming file uploads exceeding 5 MB in 64KB chunks with HTTP 413, preventing server memory spikes.  
**Independent Test**: Upload a 6 MB CSV file; verify request aborts with 413 Payload Too Large without loading entire file in memory.

- [X] T011 [US3] Refactor CSV upload endpoints in `backend/app/api/customers.py` and `backend/app/api/leads.py` to process `UploadFile` in 64KB streaming chunks, aborting with HTTP 413 if accumulated bytes > `MAX_IMPORT_BYTES` (5MB) before full in-memory buffering
- [X] T012 [US3] Verify streaming 10MB upload size guard (`MAX_UPLOAD_SIZE_BYTES`) and 64KB chunk iteration in attachment upload endpoint `backend/app/api/attachments.py`
- [X] T013 [US3] Add unit test in `backend/tests/test_csv_import.py` confirming 413 error on oversized upload

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - Instant Managerial KPI Updates on Deal Status Changes (Priority: P4)

**Goal**: Invalidate reporting and KPI cache immediately when a deal's status is changed to Won or Lost.  
**Independent Test**: Update a deal to Won; verify manager KPI cache is deleted and subsequent query recalculates fresh totals.

- [X] T014 [US4] Add Redis cache invalidation call on deal status mutation in `backend/app/services/deal_service.py`
- [X] T015 [US4] Add unit test verifying KPI cache key deletion on deal status change in `backend/tests/test_deals.py`

**Checkpoint**: User Stories 1 through 4 are complete.

---

## Phase 7: User Story 5 - Transparent File Format Validation for Attachments (Priority: P5)

**Goal**: Provide descriptive Persian error message specifying allowed file formats when attachment validation fails.  
**Independent Test**: Upload an executable or disallowed format; verify response returns HTTP 415 with Persian message listing allowed formats.

- [X] T016 [US5] Update attachment rejection exception in `backend/app/api/attachments.py` to raise HTTP 415 Unsupported Media Type with detail: `"فرمت فایل ارسالی مجاز نیست. فرمت‌های مجاز: PDF، تصاویر (PNG, JPG, WebP) و CSV."`
- [X] T017 [US5] Add unit test in `backend/tests/test_attachments.py` verifying localized error message and HTTP 415 status code

**Checkpoint**: All 5 User Stories are complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Run full backend test suite to guarantee zero regressions

- [X] T018 Run complete pytest suite via `python -m pytest tests/ -q` in `backend/`
- [X] T019 Execute verification checklist from `specs/005-remediate-review-findings/quickstart.md`


---

## Phase 9: Convergence

- [X] T020 [US5] Update attachment rejection error detail in `backend/app/api/attachments.py` to explicit Persian message listing allowed formats (`"فرمت فایل ارسالی مجاز نیست. فرمت‌های مجاز: PDF، تصاویر (PNG, JPG, WebP) و CSV."`) per FR-007, SC-005, contracts/remediation-contracts.md (contradicts)
- [X] T021 [US2] Import and use `ensure_company_id_uuid` in `backend/app/api/customers.py` for robust UUID validation during CSV company linkage per FR-004, plan.md (partial)
- [X] T022 [US5] Align `test_upload_rejects_disallowed_mime` in `backend/tests/test_attachments_endpoints.py` to expect HTTP 415 and verify localized allowed-formats message per SC-005, tasks.md T017 (contradicts)
- [X] T023 [US1] [US2] [US3] [US4] Implement missing automated tests for lead fault isolation under automation failure, customer CSV company creation/linkage, 5MB upload bound abortion, and deal status KPI cache invalidation per SC-001, SC-002, SC-003, SC-004, tasks.md T003/T004/T010/T013/T015 (missing)

---

## Phase 10: Convergence

- [X] T024 [CRITICAL] [US1] Add `import logging` to `backend/app/services/lead_service.py` so the automation-fault except handler (line ~206) logs instead of raising `NameError`, keeping lead creation at HTTP 201 when automation throws per FR-001, FR-002, US1/AC2, SC-001 (partial)
- [X] T025 [US1] [US2] [US3] Implement the missing automated tests: lead creation returns 201 with automation engine patched to raise, CSV customer import creates and links companies (one company for duplicate names), and >5MB import upload returns 413, in `backend/tests/` per SC-001, SC-002, SC-003, tasks.md T023 (missing)
- [X] T026 [US2] Include the count of newly created companies (and customers linked) in the customer CSV import response per contracts/remediation-contracts.md §2 (partial)
