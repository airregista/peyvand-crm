# Tasks: Audit Hardening & Product Parity (019)

**Input**: Design documents from `/specs/019-audit-hardening-product-features/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/
**Organization**: Tasks are grouped strictly by user story to enable independent implementation, testing, and delivery.

## Format: `- [ ] [ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no blocking dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], ...)
- All descriptions include explicit, verified file paths and constraint specifications.

---

## Phase 1: Setup & Foundational Prerequisites

**Purpose**: Core schema, migrations, and shared baseline infrastructure that must be completed before individual user stories.

- [X] T001 Remove duplicate `op.drop_table` calls in `backend/alembic/versions/0001_initial_schema.py:284-309` and verify migration downgrade
- [X] T002 Create sequential Alembic migration `backend/alembic/versions/0007_company_deleted_at_index.py` adding index on `companies.deleted_at`
- [X] T003 [P] Standardize datetime operations to UTC in `backend/app/api/activities.py:199` and `backend/app/services/customer_service.py:252` replacing non-UTC calls
- [X] T004 [P] Delete dead shadowed file `backend/app/ai/tools.py` to prevent module import ambiguity
- [X] T005 [P] Align landline phone regex pattern in `backend/app/schemas/common.py` and `backend/app/utils/normalize.py` to accept 8-digit landline numbers with optional province code
- [X] T006 Update `docker-compose.yml` worker service entrypoint to `command: ["python", "-m", "arq", "app.workers.worker.WorkerSettings"]`, add `entrypoint: []` (bypassing `entrypoint.sh`), and set `depends_on.backend.condition: service_healthy`

**Checkpoint**: Foundation ready - migration chain verified and database baseline clean without container race conditions.

---

## Phase 2: User Story 1 - امنیت و پایداری تعاملات دستیار هوش مصنوعی (Priority: P1) 🎯 MVP

**Goal**: ایزولاسیون نشست‌های پس‌زمینه هوش مصنوعی، اعتبارسنجی ۳ سطحی RBAC در تغییر مرحله معاملات و مرحله‌بندی کارت تأیید ایجاد سرنخ.

**Independent Test**:
اجرای `python -m pytest backend/tests/test_ai_agent.py -k "test_confirm_action_rbac_enforcement"` و اطمینان از رد درخواست تغییر معامله توسط کارشناس غیرمجاز و عدم کرش نشست در عنوان‌گذاری پس‌زمینه.

### Implementation for User Story 1

- [X] T007 [P] [US1] Refactor `auto_generate_title` in `backend/app/services/ai_chat_service.py:187` to use independent `AsyncSessionLocal()` lifecycle
- [X] T008 [P] [US1] Replace direct database commit in `backend/app/ai/tools/leads.py` with `stage_create_lead` emitting `TASK_ACTION_CARD` with action `CREATE_LEAD`
- [X] T009 [US1] Delegate `UPDATE_DEAL_STAGE` confirmation in `backend/app/api/ai_agent.py` to `deal_service.transition_deal_stage` with user RBAC validation, and implement execution branch for `CREATE_LEAD`
- [X] T010 [P] [US1] Add optional `pipeline_id: Optional[uuid.UUID] = None` scoping parameter to `get_pipeline_summary` in `backend/app/ai/tools/deals.py`
- [X] T011 [US1] Add prompt boundary XML tags (`<user_instruction>`, `<crm_context>`) in `SYSTEM_PROMPT` inside `backend/app/ai/graph.py`
- [X] T012 [P] [US1] Add `"CREATE_LEAD"` to `TaskActionCardProps["data"]["action_type"]` in `frontend/src/components/generative-ui/types.ts` and `ConfirmActionRequest["action_type"]` in `frontend/src/lib/ai-api.ts`
- [X] T013 [US1] Add test suite for AI lifecycle, staging cards, and RBAC rejection in `backend/tests/test_ai_agent.py`

**Checkpoint**: User Story 1 (MVP) is fully functional and independently verified.

---

## Phase 3: User Story 2 - جلوگیری از تعارض شماره در بازیابی زباله و پایداری مایگریشن‌ها (Priority: P1)

**Goal**: مهار خطای دیتابیس در بازیابی سرنخ/مشتری با شماره تکراری فعال و بازگرداندن خطای واضح ۴۰۹ به جای کرش ۵۰۰.

**Independent Test**:
اجرای `python -m pytest backend/tests/test_trash.py -k "test_restore_phone_collision"` و تأیید بازگشت خطای ۴۰۹ فارسی.

### Implementation for User Story 2

- [X] T014 [P] [US2] Catch `IntegrityError` in `restore_lead` endpoint in `backend/app/api/trash.py` and raise `HTTPException(409, detail="این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است")`
- [X] T015 [P] [US2] Catch `IntegrityError` in `restore_customer` endpoint in `backend/app/api/trash.py` and raise `HTTPException(409, detail="این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است")`
- [X] T016 [US2] Add unit and integration tests for trash restore collision conflict in `backend/tests/test_trash.py`

**Checkpoint**: User Story 2 verified - zero 500 errors on duplicate phone restores.

---

## Phase 4: User Story 3 - پایداری کانبان، تقویم جلالی و نمایش تمیز خطاها در رابط کاربری (Priority: P1)

**Goal**: هماهنگ‌سازی کلید کش بورد پایپ‌لاین با فیلترها، دیپ‌لینک معاملات، پالایش آرایه‌های خطای سرور و تصحیح انحراف تقویم شمسی.

**Independent Test**:
اجرای تست‌های ویتست در فرانت‌اند و درگ کردن کارت در بورد پایپ‌لاین فیلترشده بدون بازگشت به ستون اولیه.

### Implementation for User Story 3

- [X] T017 [US3] Align `stageTransitionMutation` cache key with `activeBoardKey = ["pipeline-board", statusFilter, ownerFilter]` in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T018 [P] [US3] Implement deep-link parameter handling (`dealId` auto-selection and `lost_reason` filter) in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T019 [P] [US3] Extend `getApiErrorMessage(err)` in `frontend/src/lib/api.ts` to parse array validation errors, and update error displays in `login/page.tsx`, `leads/page.tsx`, `pipeline/page.tsx`, and `trash/page.tsx`
- [X] T020 [P] [US3] Reset pagination state to page 1 upon search query or filter change in shared hook `frontend/src/lib/use-list-query.ts`
- [X] T021 [P] [US3] Fix month navigation day drift in `frontend/src/components/calendar/shamsi-date-picker.tsx` by stepping by true Jalali months instead of fixed 30 Gregorian days
- [X] T022 [P] [US3] Fix nominal currency string formatting in `frontend/src/lib/formatters.ts` to format foreign currency amounts without division by exchange rate
- [X] T023 [US3] Add frontend component tests in `frontend/src/app/(dashboard)/pipeline/__tests__/pipeline-optimistic.test.tsx` and `frontend/src/components/calendar/__tests__/shamsi-date-picker.test.tsx`

**Checkpoint**: User Story 3 verified - frontend pipeline Kanban, deep-links, and calendar navigation stable.

---

## Phase 5: User Story 4 - تضمین اعتبار گیت‌های جامع و محیط یکپارچه توسعه (Priority: P1)

**Goal**: ادغام کامل اجرای تست‌های ویتست و لینت فرانت‌اند در اسکریپت اعتبارسنجی ریشه و تضمین اجرای روان پایتون در محیط‌های ویندوز.

**Independent Test**:
اجرای دستور `npm run verify` در ریشه پروژه و تأیید اجرای موفق ۲۲۷+ تست سرور و ۸۸ تست کلاینت.

### Implementation for User Story 4

- [X] T024 [US4] Update root `package.json`: configure `test:frontend` to run `cd frontend && npm run typecheck && npm run lint && npm run test`
- [X] T025 [P] [US4] Configure cross-platform Python test runner script `scripts/test-backend.cjs` prioritizing active virtualenv (`VIRTUAL_ENV`) in root `package.json`
- [X] T026 [P] [US4] Anchor `.env` file loading in `backend/app/core/config.py` to root `.env`, and sync root `.env.example`
- [X] T027 [US4] Verify clean execution of `npm run verify` from project root

**Checkpoint**: User Story 4 verified - root verification gate strictly covers backend tests, frontend typecheck, linting, and vitest.

---

## Phase 6: User Story 5 - ابطال کامل نشست در خروج و ایزولاسیون کش مرورگر (Priority: P2)

**Goal**: ابطال توکن‌های Bearer در هدر درخواست هنگام خروج، ثبت در لیست سیاه ردیس و پاکسازی کش حافظه کلاینت.

**Independent Test**:
تلاش برای ارسال درخواست با توکن پس از خروج و دریافت خطای ۴۰۱ Unauthorized.

### Implementation for User Story 5

- [X] T028 [US5] Extract Bearer token from `Authorization` header in `backend/app/api/auth.py` `/logout` endpoint and record `jti` in Redis denylist with remaining TTL
- [X] T029 [P] [US5] Restrict `?token=` query parameter authentication in `backend/app/api/deps.py` strictly to streaming SSE routes (`/api/v1/ai/chat/stream`)
- [X] T030 [P] [US5] Invoke `queryClient.clear()` upon user logout in `frontend/src/lib/auth-context.tsx:68-72`
- [X] T031 [US5] Add backend test for Bearer token revocation on logout in `backend/tests/test_auth.py`

**Checkpoint**: User Story 5 verified - complete token invalidation and client cache cleared.

---

## Phase 7: User Story 6 - تحویل قطعی پیامک ورود با الگوهای خدماتی ایران (Priority: P2)

**Goal**: ارسال کدهای OTP از طریق وب‌سرویس پترن‌های خدماتی کاوه‌نگار (`VerifyLookup`) و SMS.ir (`SendVerify`) برای دور زدن بلک‌لیست تبلیغاتی.

**Independent Test**:
ارسال کد ورود در محیط تست و اطمینان از چاپ کد در لاگ در محیط DEV و فراخوانی وب‌سرویس پترن در PROD.

### Implementation for User Story 6

- [X] T032 [P] [US6] Implement `VerifyLookup` template lookup adapter for Kavenegar in `backend/app/services/providers.py`
- [X] T033 [P] [US6] Implement `SendVerify` fast-delivery template adapter for SMS.ir in `backend/app/services/providers.py`
- [X] T034 [US6] Add development environment fallback in `backend/app/services/providers.py` to log OTP code to console when API keys are not configured
- [X] T035 [US6] Add unit and integration tests for pattern SMS dispatch and dev logging in `backend/tests/test_sms.py`

**Checkpoint**: User Story 6 verified - fast-delivery SMS lookup adapter functional with dev fallback.

---

## Phase 8: User Story 7 - خروجی اکسل و CSV استریمینگ امن سرنخ‌ها و مشتریان (Priority: P2)

**Goal**: ایجاد اندپوینت‌های استریمینگ خروجی فایل برای سرنخ‌ها و مشتریان با UTF-8 BOM فارسی و ضد تزریق فرمول با مصرف حافظه $O(1)$.

**Independent Test**:
دانلود خروجی سرنخ‌ها و باز کردن در مایکروسافت اکسل بدون به‌هم‌ریختگی حروف فارسی و اجرای تست `test_export_leads_streaming`.

### Implementation for User Story 7

- [X] T036 [P] [US7] Implement `sanitize_formula(val)` and `ExportService.stream_csv` in `backend/app/services/export_service.py` with leading UTF-8 BOM (`\ufeff`)
- [X] T037 [US7] Implement streaming `GET /api/v1/leads/export` endpoint with role-based filtering in `backend/app/api/leads.py`
- [X] T038 [US7] Implement streaming `GET /api/v1/customers/export` endpoint with role-based filtering in `backend/app/api/customers.py`
- [X] T039 [P] [US7] Connect existing CSV export button in `frontend/src/app/(dashboard)/leads/page.tsx` to streaming endpoint with active filter query parameters
- [X] T040 [P] [US7] Connect existing CSV export button in `frontend/src/app/(dashboard)/customers/page.tsx` to streaming endpoint with active filter query parameters
- [X] T041 [US7] Add backend integration tests for leads and customers CSV export in `backend/tests/test_leads.py` and `backend/tests/test_customers.py`

**Checkpoint**: User Story 7 verified - streaming export working with zero memory leaks and clean Persian Excel display.

---

## Phase 9: User Story 8 - ایزولاسیون دیتابیس تست‌ها و تفکیک لایه‌های سرویس (Priority: P2)

**Goal**: پشتیبانی از دیتابیس آزمون مجزا در CI و تفکیک سرویس‌های فعالیت و زباله‌دان.

**Independent Test**:
اجرای سوییت تست روی دیتابیس ایزوله و بررسی صحت کارکرد کلاس‌های سرویس جدید.

### Implementation for User Story 8

- [X] T042 [P] [US8] Support `TEST_DATABASE_URL` with session-scoped DDL setup and register `app.dependency_overrides[get_db]` in `backend/tests/conftest.py`, with strict CI unreachability failure
- [X] T043 [P] [US8] Extract `ActivityService` domain methods from router into `backend/app/services/activity_service.py`
- [X] T044 [P] [US8] Extract `TrashService` domain methods from router into `backend/app/services/trash_service.py`
- [X] T045 [P] [US8] Calculate monthly reporting metrics using `jdatetime` in `backend/app/services/reporting_service.py`
- [X] T046 [US8] Add regression tests for extracted service layers in `backend/tests/test_services.py`

**Checkpoint**: User Story 8 verified - clean service architecture and test DB isolation.

---

## Phase 10: User Story 9 - زمان‌بندی تأخیری و ارسال ایمیل در سازنده بصری اتومیشن (Priority: P3)

**Goal**: افزودن امکان تعریف تأخیر زمانی (دقیقه/ساعت/روز) و اکشن ارسال ایمیل در اتومیشن با اعتبارسنجی مجدد موجودیت در زمان اجرا.

**Independent Test**:
ایجاد اتومیشن تأخیری، تست تغییر مرحله قبل از سررسید و تأیید لغو خودکار در ورکر.

### Implementation for User Story 9

- [X] T047 [P] [US9] Update `AutomationActionSchema` in `backend/app/schemas/automation.py` to support `delay_offset_seconds: int = 0` and `action_type: ActionType` within JSONB actions
- [X] T048 [US9] Implement delayed task execution with entity state re-check in `backend/app/workers/tasks.py` and `backend/app/workers/worker.py` (cancel if deleted or stage changed)
- [X] T049 [P] [US9] Add delay duration selector in `frontend/src/components/automations/automation-form-dialog.tsx`
- [X] T050 [US9] Add delayed automation test with stage-change cancellation in `backend/tests/test_automations.py`

**Checkpoint**: User Story 9 verified - delayed automation actions and email dispatch functional.

---

## Phase 11: User Story 10 - انطباق مستندات فنی و راهنمای سیستم با واقعیت کدبیس (Priority: P3)

**Goal**: به‌روزرسانی مستندات، راهنماها و مراجع کدهای مایگریشن منطبق با آخرین نگارش سیستم.

**Independent Test**:
بازبینی مستندات و تأیید انطباق نسخه Next.js 16، آمار تست‌ها و مراجع مایگریشن.

### Implementation for User Story 10

- [X] T051 [P] [US10] Update `README.md` to reference Next.js 16 and true test suite counts (227+ backend, 88 frontend)
- [X] T052 [P] [US10] Reconcile migration reference `0006_ai_chat_sessions.py` across all Spec 018 documents (`specs/018-autonomous-role-ai-assistant/spec.md`, `plan.md`, `tasks.md`, `research.md`)
- [X] T053 [P] [US10] Reconcile active state and session log entries in `docs/00-STATE.md`

**Checkpoint**: User Story 10 verified - technical documentation is 100% truthful to code.

---

## Phase 12: Polish & Cross-Cutting Verification

**Purpose**: اعتبارسنجی نهایی تمام گیت‌ها و سناریوهای کوئیک‌استارت.

- [X] T054 Execute full root verification gate `npm run verify` (backend pytest + frontend vitest)
- [X] T055 [P] Run end-to-end quickstart validation scenarios defined in `specs/019-audit-hardening-product-features/quickstart.md`
- [X] T056 Update implementation plan status rows 034 to 044 from TODO to DONE in `plans/README.md`

---

## Dependencies & Execution Order

```text
Phase 1: Setup & Foundational Prerequisites (T001-T006)
   │
   ├── Phase 2: User Story 1 - AI Lifecycle & Staging (T007-T013) [P1 - MVP]
   ├── Phase 3: User Story 2 - Trash Restore Collisions (T014-T016) [P1]
   ├── Phase 4: User Story 3 - Frontend Pipeline & Calendar (T017-T023) [P1]
   └── Phase 5: User Story 4 - Root Verify Gates (T024-T027) [P1]
         │
         ├── Phase 6: User Story 5 - Auth Token Revocation (T028-T031) [P2]
         ├── Phase 7: User Story 6 - SMS Fast-Delivery Patterns (T032-T035) [P2]
         ├── Phase 8: User Story 7 - Streaming CSV/Excel Export (T036-T041) [P2]
         └── Phase 9: User Story 8 - Service Decomposition & Test DB (T042-T046) [P2]
               │
               ├── Phase 10: User Story 9 - Delayed Automations & Email (T047-T050) [P3]
               └── Phase 11: User Story 10 - Docs Truth Pass (T051-T053) [P3]
                     │
                     └── Phase 12: Polish & Cross-Cutting Verification (T054-T056)
```

---

## Parallel Opportunities

- **Foundational**: T003, T004, T005 can execute simultaneously.
- **User Story 1**: T007 (backend agent), T008 (tool staging), T010 (pipeline tool), and T012 (frontend types) can run in parallel.
- **User Story 3**: T018 (deep-links), T019 (error sanitizer), T020 (useListQuery pagination), T021 (shamsi date picker), and T022 (currency formatters) can run in parallel across independent frontend files.
- **User Story 7**: T036 (backend export service), T039 (leads page button), and T040 (customers page button) can run in parallel.
- **User Story 8**: T042 (conftest), T043 (activity service), T044 (trash service), and T045 (jdatetime reporting) touch disjoint files and can execute concurrently.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (Foundational: T001-T006) to ensure schema baseline and downgrade integrity.
2. Complete Phase 2 (User Story 1: T007-T013) to harden the AI assistant lifecycle, stage create lead, and eliminate RBAC bypasses.
3. Validate User Story 1 independently with `python -m pytest backend/tests/test_ai_agent.py`.

### Incremental Wave Delivery (Following `plans/README.md`)
- **Wave 8 (P1 AI Core & Gates)**: US1 (AI Agent Hardening) + US4 (Root Verify Script).
- **Wave 9 (P1 Integrity & P2 Auth)**: US2 (Trash Collision 409) + US5 (Auth Token Revocation).
- **Wave 10 (P1 UX & P3 Docs)**: US3 (Pipeline Filter Sync & Shamsi Fix) + US10 (Docs Truth).
- **Wave 11 (P2 Architecture & Services)**: US8 (Test DB Isolation & Service Decomposition).
- **Wave 12 (Product Parity Deliverables)**: US6 (SMS Fast-Delivery) + US7 (Streaming CSV/Excel) + US9 (Delayed Automations).

---

## Phase 13: Convergence

**Source**: Convergence assessment (2026-11-25) of spec.md / plan.md / tasks.md against the current codebase. Append-only; prior phases and task IDs untouched.

- [X] T057 [P] Replace raw `<label>` tags with shadcn/ui `Label` (first run `npx shadcn@latest add label`) in the spec-019 touched files `frontend/src/components/automations/automation-form-dialog.tsx`, `frontend/src/app/(dashboard)/leads/page.tsx`, `frontend/src/app/(dashboard)/customers/page.tsx`, `frontend/src/app/(auth)/login/page.tsx`, `frontend/src/components/calendar/shamsi-date-picker.tsx`, and swap the text arrows (U+2190/U+2192) at `automation-form-dialog.tsx:430,446` for lucide `ArrowLeft`/`ArrowRight` icons per Constitution II (contradicts) — CRITICAL
- [X] T058 [P] Fix stale RBAC test `test_exports_require_manager_role` in `backend/tests/test_exports_endpoints.py:95-101` to assert 200 with row-scoped records for a sales_agent on `/customers/export` (endpoint scopes by design per `backend/app/api/customers.py:52-53`) — currently red whenever the test DB is available per US7/AC4 (contradicts) — CRITICAL
- [X] T059 [P] [US9] Persist a cancellation record with reason into an automation history/event store when a delayed automation is cancelled in `backend/app/workers/tasks.py:137-211` (today log-only; no history model exists in `backend/app/models/`) per US9/AC3 (missing)
- [X] T060 [P] [US6] Enforce the PROD branch in OTP dispatch (`backend/app/services/providers.py:88-91`, `backend/app/services/otp_service.py:49-54`): raise structured Persian 503 on provider failure or missing keys in PROD and never sandbox-log the OTP in PROD per US6/AC3 and FR-019 (contradicts)
- [X] T061 [P] [US5] Add backend test in `backend/tests/test_auth.py` closing the loop: logout with `Authorization: Bearer` header, then replay the same Bearer token on a protected route and assert 401 per US5 independent test / T031 (partial)
- [X] T062 [P] [US1] Wrap runtime user messages in `<user_instruction>...</user_instruction>` tags in `backend/app/ai/agent.py:43` so the boundary declared in `SYSTEM_PROMPT` (`backend/app/ai/graph.py:27`) is actually applied per FR-005 / US1/AC4 (partial)
- [X] T063 [P] [US7] Accept and apply the `source` filter query param in `GET /leads/export` (`backend/app/api/leads.py:36-39`) matching the frontend filter sent at `frontend/src/app/(dashboard)/leads/page.tsx:104` per T039 / US7/AC1 (partial)
- [X] T064 [P] [US1] Remove test-double detection branches (`hasattr(db, "_mock_return_value")` / `AsyncMock` type checks) in `backend/app/services/ai_chat_service.py:237,324` and cover the real isolated `AsyncSessionLocal()` title-generation path in tests per FR-001 / T007 (unrequested)

---

## Phase 14: Convergence

**Source**: Second convergence assessment (2026-11-25, 6 parallel verification agents over current source; prior Phase 13 tasks untouched). Append-only.

- [X] T065 [P] Replace the 3 raw `<label>` tags in `frontend/src/app/(dashboard)/pipeline/page.tsx:633,653,676` with shadcn/ui `Label` (already installed at `frontend/src/components/ui/label.tsx`) — this file IS in spec-019 scope (T017/T018/T019 touch it) but was omitted from T057's file list per Constitution II / T057 (contradicts) — CRITICAL
- [X] T066 [P] Update the backend expected test count in `README.md:26` from "237+ passed" to the live suite count (277 passed) per T051 / US10 (partial)
- [X] T067 [P] Use `jdatetime` for the manager-KPI 6-month trend period keys in `backend/app/services/reporting_service.py:303-352` (currently Gregorian `%Y-%m` keys at lines 311/342/347 with a static Persian label map, while core monthly metrics already use jdatetime) per FR-027 (partial)
