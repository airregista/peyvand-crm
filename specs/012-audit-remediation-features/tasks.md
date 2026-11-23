# Tasks: رفع کامل یافته‌های ممیزی مرورگری و فیچرهای پیشنهادی (Audit Remediation & Features)

**Input**: Design documents from `specs/012-audit-remediation-features/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Organization**: Tasks are grouped by user story to enable independent implementation, automated verification, and mandatory browser QA testing after each story.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`
- **[P]**: Can run in parallel (independent files and components)
- **[Story]**: Mapped user story (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- **Task IDs**: Sequential integers (`T001` - `T094`); suffix `b` (e.g. `T007b`, `T032b`, `T041b`, `T081b`) denotes supplemental tasks inserted to maintain stable ID numbering for existing tasks.
- Every task includes explicit file paths, database constraints, and verification criteria.

---

## Phase 1: Setup (Shared Infrastructure & Environment)

**Purpose**: آماده‌سازی محیط تست، تطبیق تنظیمات و شِماهای پایه‌ای مشترک

- [x] T001 Verify database connectivity and current Alembic migration state in `backend/alembic/versions/`
- [x] T002 [P] Configure shared API error handler for HTTP 409 Conflict in `frontend/src/lib/api.ts`
- [x] T003 [P] Add Persian currency and thousands-separator helpers in `frontend/src/lib/formatters.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: زیرساخت‌های مسدودکننده که قبل از شروع استوری‌ها باید برقرار باشند

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T004 [P] Verify and update `Customer` and `Company` soft-delete cascade rules and schemas in `backend/app/models/customer.py`
- [x] T005 [P] Add Foundational schemas: `CompanyUpdate` in `backend/app/schemas/customer.py`, `UserUpdateRequest(role, is_active)` in `backend/app/schemas/auth.py`, `CampaignUpdate` and `CampaignLogResponse` in `backend/app/schemas/campaign.py`, and `LeadRejectRequest` and `LeadConvertResponse` in `backend/app/schemas/lead.py`
- [x] T006 [P] Ensure `DealStatus` enum (`open`, `won`, `lost`) is exposed in `backend/app/schemas/deal.py`; update `BoardDealResponse` to include `owner: Optional[UserResponse]` and `expected_close_date: Optional[datetime]`; and clarify rotting calculation authority remains strictly in `backend/app/services/deal_service.py` using `last_activity_at or created_at` fallback
- [x] T007 Configure unified role-check middleware and dependency helpers in `backend/app/api/deps.py`, including query param `?token=` fallback for EventSource / SSE authentication
- [x] T007b [P] Add missing shadcn UI primitives `table.tsx` and `switch.tsx` (accessible switch primitive supporting RTL and ARIA attributes) in `frontend/src/components/ui/`

**Checkpoint**: زیرساخت پایه‌ای آماده است — اجرای موازی یا ترتیبی استوری‌ها آغاز می‌شود.

---

## Phase 3: User Story 1 - امنیت و صحت پایپ‌لاین فروش (Priority: P1) 🎯 MVP

**Goal**: محافظت از تبدیل سرنخ بر مبنای مالکیت، تفکیک معاملات Won/Lost در بورد و محاسبات، دیالوگ تایید Won، قفل درگ معامله باخته، حذف نرم معامله با گارد فعالیت‌های فعال و یکسان‌سازی ارزش پایپ‌لاین.

**Independent Test**:
1. لاگین با `sales_agent` و تلاش برای تبدیل سرنخ دیگران از کنسول مرورگر → دریافت 403 Forbidden.
2. تبدیل معامله به Won با دیالوگ تایید → خروج کارت از ستون‌های فعال، عدم احتساب در جمع ارزش بورد، مشاهده در فیلتر «برده».
3. تلاش برای درگ معامله باخته → مسدود بودن درگ.
4. حذف معامله دارای فعالیت باز → خطای ۴۰۹؛ پس از بستن فعالیت → حذف نرم و انتقال به سطل بازیافت.
5. انطباق دقیق عدد «ارزش کل پایپ‌لاین» در داشبورد و بورد فروش.

### Automated Tests for User Story 1
- [x] T008 [P] [US1] Backend test for lead conversion ownership check (403 for other agent) and already-converted status guard (400 Bad Request) in `backend/tests/test_leads.py`
- [x] T009 [P] [US1] Backend test for deal soft deletion with active activity guard (409 conflict vs 204 success) in `backend/tests/test_deals.py`
- [x] T010 [P] [US1] Backend test for board filtering (open vs won vs lost) and pipeline total value alignment in `backend/tests/test_deals.py`

### Backend Implementation for User Story 1
- [x] T011 [US1] Enforce agent ownership check in `convert_lead_to_customer` in `backend/app/services/lead_service.py` per contract `contracts/leads-api.md`
- [x] T012 [US1] Implement active activity dependency check (409 Conflict) inside `deal_service.delete_deal` in `backend/app/services/deal_service.py` adhering to Principle III, and wire `DELETE /api/v1/deals/{deal_id}` endpoint in `backend/app/api/deals.py` delegating strictly to the service per `contracts/deals-api.md`
- [x] T013 [US1] Update `get_pipeline_board` in `backend/app/services/deal_service.py` to filter `status == DealStatus.OPEN` by default, maintain authority of `is_rotten` calculation strictly in `deal_service.py` based on stage `rotten_days` and `last_activity_at or created_at`, populate `owner` (`Optional[UserResponse]`) and `expected_close_date` (`Optional[datetime]`) in `BoardDealResponse`, and enforce Principle III RBAC: for `sales_agent`, lock `owner_id` to `current_user.id` and calculate `total_pipeline_value` strictly over personal deals
- [x] T014 [US1] Add stage transition guard preventing stage changes on `lost` or `won` deals (400 Bad Request unless reopened; 403 for unauthorized reopening) in `backend/app/services/deal_service.py`
- [x] T015 [US1] Ensure `Deal` soft-deletion slicing, restore, and purge work seamlessly in `backend/app/api/trash.py` per contracts (with 30-day retention query filtering; automated cron purge deferred)

### Frontend Implementation for User Story 1
- [x] T016 [US1] Add status filter dropdown («معاملات فعال», «موفق / Won», «ناموفق / Lost», «همه») to Kanban board in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [x] T017 [US1] Add confirmation `AlertDialog` before marking deal as Won in `frontend/src/components/deals/deal-sheet.tsx`
- [x] T018 [US1] Disable `draggable` property and navigation chevrons for `lost` and `won` deal cards in `frontend/src/app/(dashboard)/pipeline/page.tsx` (or extracted `frontend/src/components/deals/deal-card.tsx`)
- [x] T019 [US1] Add «حذف معامله» button with `AlertDialog` confirmation in `frontend/src/components/deals/deal-sheet.tsx`
- [x] T020 [US1] Align total pipeline value KPI calculation and labels across `frontend/src/app/(dashboard)/dashboard/page.tsx`, `frontend/src/app/(dashboard)/pipeline/page.tsx`, and `frontend/src/app/(dashboard)/reporting/page.tsx`
- [x] T021 [US1] Add deal entity filter tab («معاملات») to trash bin page in `frontend/src/app/(dashboard)/trash/page.tsx`
- [ ] T089 [US1] Implement role-adaptive 4th metric card in `frontend/src/app/(dashboard)/dashboard/page.tsx` fetching won deals from `/api/v1/deals/board?status=won` for `sales_manager` and `sales_agent`, and retaining system queue health for `admin` per FR-019

### Mandatory Browser Verification for User Story 1
- [x] T022 [US1] Run browser verification via Playwright/CDP for US1 scenarios (lead convert 403, won dialog, lost drag lock, deal soft-delete, board KPI match) and capture evidence screenshots in `docs/04-implementation-log/2026-11-21-browser-audit/`
- [ ] T090 [US1] Run browser verification via Playwright/CDP for role-adaptive dashboard card across admin, sales_manager, and sales_agent in `frontend/src/app/(dashboard)/dashboard/page.tsx`

**Checkpoint**: User Story 1 (MVP) کاملاً عملیاتی و با مرورگر راستی‌آزمایی شده است.

---

## Phase 4: User Story 2 - کامل بودن CRUD و شفافیت خطاها (Priority: P1)

**Goal**: دیالوگ ساخت شرکت، CRUD کامل شرکت با گارد وابستگی مخاطبین، انتخاب شرکت در فرم مشتری، ریست فرم‌ها، اعتبارسنجی فارسی با `noValidate`، استانداردسازی خطای تکراری ۴۰۹، استریم SSE وضعیت زنده کمپین، شفافیت ناموفق‌ها و مدیریت پیش‌نویس کمپین.

**Independent Test**:
1. کلیک «شرکت جدید» در تب شرکت‌ها → دیالوگ باز شود و شرکت ذخیره گردد.
2. تلاش برای حذف شرکت دارای مخاطب → خطای وابستگی فارسی (۴۰۹).
3. باز/بسته کردن فرم مشتری و سابمیت خالی → فرم ریست شود و بازخورد فارسی زیر اینپوت نمایش یابد.
4. ثبت شماره تکراری → خطای ۴۰۹ با یک پیام بدون تکرار Toast.
5. ارسال کمپین → وضعیت در کارت بدون reload با SSE تغییر کند؛ تعداد ناموفق‌ها (>0) نمایش داده شود.
6. ویرایش، تکثیر و حذف کمپین پیش‌نویس کار کند.

### Automated Tests for User Story 2
- [x] T023 [P] [US2] Backend test for company CRUD (`PATCH`, `DELETE`) with contact dependency check (409) in `backend/tests/test_companies.py`
- [x] T024 [P] [US2] Backend test for duplicate phone 409 status code in `backend/tests/test_customers.py`
- [x] T025 [P] [US2] Backend test for campaign draft CRUD, launch 0-recipient guard, and recipient logs in `backend/tests/test_campaigns.py`

### Backend Implementation for User Story 2
- [x] T026 [US2] Implement company search query parameter (`name`, `industry`, `phone`) and `PATCH /api/v1/customers/companies/{company_id}` for updating company details in `backend/app/services/customer_service.py` and `backend/app/api/customers.py` per `contracts/companies-api.md`
- [x] T027 [US2] Implement contact dependency check (409 Conflict) inside `customer_service.delete_company` in `backend/app/services/customer_service.py` adhering to Principle III, and wire `DELETE /api/v1/customers/companies/{company_id}` endpoint in `backend/app/api/customers.py` delegating strictly to the service per `contracts/companies-api.md`
- [x] T028 [US2] Standardize duplicate customer/lead phone error HTTP status code to `409 Conflict` in `backend/app/services/customer_service.py` and `backend/app/services/lead_service.py`
- [x] T029 [US2] Implement `GET /api/v1/campaigns/stream` SSE endpoint pushing campaign status, sent_count, and failed_count in `backend/app/api/campaigns.py` per `contracts/campaigns-sse-api.md`, and update `backend/app/workers/tasks.py:dispatch_campaign_batch` to publish progress events and status updates to Redis channel `campaign:stream` for the SSE endpoint
- [x] T030 [US2] Implement `PATCH /api/v1/campaigns/{id}` (draft edit), `POST /api/v1/campaigns/{id}/duplicate`, and `DELETE /api/v1/campaigns/{id}` in `backend/app/api/campaigns.py`
- [x] T031 [US2] Add 0-recipient guard on campaign launch (`total_recipients == 0` -> 400 Bad Request) in `backend/app/api/campaigns.py`
- [x] T032 [US2] Implement `GET /api/v1/campaigns/{id}/logs` endpoint for recipient-level log delivery in `backend/app/api/campaigns.py`
- [x] T032b [US2] Add `Company` soft-deletion slicing, restore, and purge in `backend/app/api/trash.py` per `contracts/companies-api.md` (with 30-day retention query filtering; automated cron purge deferred)

### Frontend Implementation for User Story 2
- [x] T033 [US2] Create and mount `CompanyDialog` component for new/edit company in `frontend/src/components/customers/company-dialog.tsx` and wire to `frontend/src/app/(dashboard)/customers/page.tsx`
- [x] T034 [US2] Add edit and delete action buttons to company cards with confirmation `AlertDialog` in `frontend/src/app/(dashboard)/customers/page.tsx`
- [x] T035 [US2] Add company combobox selector (`company_id`) in `frontend/src/app/(dashboard)/customers/page.tsx` (or extracted `frontend/src/components/customers/customer-dialog.tsx`)
- [x] T036 [US2] Add `noValidate` to forms, reset form state on dialog close/success, Persian placeholder digits, and add Persian inline validation on empty submit across main forms (customer, company, lead, and automation dialogs) in `frontend/src/app/(dashboard)/customers/page.tsx` (or `customer-dialog.tsx`), `frontend/src/components/customers/company-dialog.tsx`, `frontend/src/app/(dashboard)/leads/page.tsx` (or `lead-dialog.tsx`), and `frontend/src/app/(dashboard)/automations/page.tsx`
- [x] T037 [US2] Unify error display for 409 conflict to a single channel (dialog banner or toast, not both) in `frontend/src/app/(dashboard)/customers/page.tsx` (or `customer-dialog.tsx`)
- [x] T038 [US2] Connect `EventSource` / SSE listener to `/campaigns/stream` for live card status updates without page reload in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [x] T039 [US2] Display honest `failed_count` (partially-failed badge and count) on campaign cards in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [x] T040 [US2] Add edit, duplicate, and delete actions on draft campaign cards with confirmation `AlertDialog`, soft-deletion call, `noValidate`, and Persian form validation in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [x] T041 [US2] Create `CampaignLogSheet` component for viewing recipient-level delivery logs in `frontend/src/components/campaigns/campaign-log-sheet.tsx`
- [x] T041b [US2] Add company entity filter tab («شرکت‌ها») to trash bin page in `frontend/src/app/(dashboard)/trash/page.tsx`

### Mandatory Browser Verification for User Story 2
- [x] T042 [US2] Run browser verification via Playwright/CDP for US2 scenarios (company dialog opens & saves, delete blocked if contacts exist, form reset, empty submit Persian feedback, campaign SSE live status, failed count visible) and capture evidence in `docs/04-implementation-log/2026-11-21-browser-audit/`

**Checkpoint**: User Story 2 کامل و راستی‌آزمایی شده است.

---

## Phase 5: User Story 3 - کنترل دسترسی در UI و مدیریت کاربران ادمین (Priority: P2)

**Goal**: مخفی‌سازی آیتم‌های غیرمجاز در منو بر اساس نقش، صفحه ۴۰۳ یکدست فارسی، ماژول مدیریت کاربران برای ادمین، و مسدودسازی ورود کاربر غیرفعال با حفظ مالکیت داده‌ها.

**Independent Test**:
1. لاگین با `sales_agent` → سایدبار فقط موارد مجاز را نشان دهد؛ دسترسی مستقیم به `/campaigns` یا `/trash` → پیام «دسترسی محدود شده است».
2. لاگین با `admin` → دسترسی به بخش «مدیریت کاربران»؛ لیست کاربران نمایش داده شود.
3. تغییر نقش کاربر و غیرفعال‌سازی توسط ادمین کار کند.
4. تلاش ورود کاربر غیرفعال با OTP → دریافت خطای ۴۰۳ و مسدود شدن لاگین.

### Automated Tests for User Story 3
- [x] T043 [P] [US3] Backend test for admin user listing and update (`GET /auth/users`, `PATCH /auth/users/{id}`) in `backend/tests/test_admin_users.py`
- [x] T044 [P] [US3] Backend test for inactive user login rejection at OTP verify and token refresh in `backend/tests/test_auth.py`

### Backend Implementation for User Story 3
- [x] T045 [US3] Implement `UserService` (`get_all_users`, `update_user_role_and_status` using `UserUpdateRequest`) adhering to Principle III layered architecture in `backend/app/services/user_service.py`
- [x] T046 [US3] Wire `GET /api/v1/auth/users` and `PATCH /api/v1/auth/users/{user_id}` in `backend/app/api/auth.py` delegating to `UserService` per `contracts/users-admin-api.md`
- [x] T047 [US3] Prevent self-deactivation or self-role-demotion by current admin (returning HTTP 400 Bad Request with Persian detail «امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد») in `backend/app/services/user_service.py` and `backend/app/api/auth.py`
- [x] T048 [US3] Verify inactive user rejection in `verify_otp` and `refresh_access_token` returning 403 Forbidden with Persian detail in `backend/app/api/auth.py`

### Frontend Implementation for User Story 3
- [x] T049 [US3] Filter sidebar navigation items based on `user.role` (hide campaigns, automations, reporting, trash for `sales_agent`) and set `aria-current="page"` on the active link in `frontend/src/components/layout/shell.tsx`
- [x] T050 [US3] Create uniform Persian access-restricted fallback component (`AccessRestrictedView`) in `frontend/src/components/shared/access-restricted-view.tsx`
- [x] T051 [US3] Guard restricted pages (/campaigns, /automations, /trash, /reporting, and /admin/users) to render `AccessRestrictedView` for unauthorized roles in `frontend/src/app/(dashboard)/campaigns/page.tsx`, `automations/page.tsx`, `trash/page.tsx`, `reporting/page.tsx`, and `admin/users/page.tsx`
- [x] T052 [US3] Create Admin User Management page (`/admin/users`) strictly composing shadcn/ui primitives (`@/components/ui/table`, `@/components/ui/switch`, `@/components/ui/button`) with zero native HTML elements per Principle II, supporting mobile parity (cards on mobile viewport <= 640px, dense table on desktop) in `frontend/src/app/(dashboard)/admin/users/page.tsx`
- [x] T053 [US3] Add navigation link to «مدیریت کاربران» in sidebar visible strictly for `admin` in `frontend/src/components/layout/shell.tsx`

### Mandatory Browser Verification for User Story 3
- [x] T054 [US3] Run browser verification via Playwright/CDP for US3 scenarios (agent sidebar filtered, direct URL access 403 banner, admin users management table, inactive user login blocked) including 10-sample RBAC penetration test per SC-003, and capture evidence in `docs/04-implementation-log/2026-11-21-browser-audit/`

**Checkpoint**: User Story 3 کامل و راستی‌آزمایی شده است.

---

## Phase 6: User Story 4 - صفحات جزئیات و زمینه غنی‌تر رکوردها (Priority: P2)

**Goal**: صفحه جزئیات سرنخ با ویرایش یادداشت و رد با دلیل، ویرایش/حذف فعالیت در تقویم با نمایش ساعت و اتصال موجودیت، متادیتای کارت معامله (مالک، تاریخ، پوسیدگی) و فیلتر مالک کاریز.

**Independent Test**:
1. کلیک روی سرنخ در `/leads` → شیت جزئیات باز شود؛ ویرایش یادداشت ذخیره شود؛ دکمه «رد با دلیل» وضعیت را به باخته با دلیل تغییر دهد.
2. کلیک روی فعالیت در تقویم → دیالوگ ویرایش با ساعت و امکان حذف فعالیت کار کند.
3. بورد کاریز: کارت معامله مالک، تاریخ قرارداد و نشان پوسیدگی را نمایش دهد؛ فیلتر کارشناس مسئول کار کند.
4. توست ثبت سرنخ نام مسئول تخصیص‌یافته را نشان دهد.

### Automated Tests for User Story 4
- [x] T055 [P] [US4] Backend test for reject lead with reason (`POST /leads/{id}/reject`) in `backend/tests/test_leads.py`
- [x] T056 [P] [US4] Backend test for activity edit/delete and entity linking in `backend/tests/test_activities.py`

### Backend Implementation for User Story 4
- [x] T057 [US4] Implement `POST /api/v1/leads/{lead_id}/reject` endpoint with `lost_reason` and optional notes in `backend/app/api/leads.py` per `contracts/leads-api.md`
- [x] T058 [US4] Include assigned user full name in lead creation and conversion response payloads in `backend/app/services/lead_service.py`
- [x] T059 [US4] Ensure `Activity` serialization includes formatted due time and linked entity summary in `backend/app/schemas/activity.py`

### Frontend Implementation for User Story 4
- [x] T060 [US4] Create `LeadDetailSheet` with editable notes, activity timeline (rendering activities linked via `Activity.lead_id` and creation timestamp), and actions in `frontend/src/components/leads/lead-detail-sheet.tsx`
- [x] T061 [US4] Create `LeadRejectDialog` with reason categories enum and notes in `frontend/src/components/leads/lead-reject-dialog.tsx`
- [x] T062 [US4] Wire lead card click to open `LeadDetailSheet` in `frontend/src/app/(dashboard)/leads/page.tsx`
- [x] T063 [US4] Display assigned agent name in lead creation and conversion success toasts in `frontend/src/app/(dashboard)/leads/page.tsx`
- [x] T064 [US4] Create edit/delete activity dialog with due time picker and customer/deal/lead combobox in `frontend/src/app/(dashboard)/calendar/page.tsx` (or extracted `frontend/src/components/calendar/activity-dialog.tsx`)
- [x] T065 [US4] Display Persian time digits (e.g. `۱۴:۳۰`) on calendar activity chips and cards in `frontend/src/app/(dashboard)/calendar/page.tsx`
- [x] T066 [US4] Display owner name, contract date, and rotting badge («فرصت پوسیده») on deal cards in `frontend/src/app/(dashboard)/pipeline/page.tsx` (or extracted `frontend/src/components/deals/deal-card.tsx`)
- [x] T067 [US4] Add owner filter dropdown in Kanban board toolbar for sales manager and admin in `frontend/src/app/(dashboard)/pipeline/page.tsx`

### Mandatory Browser Verification for User Story 4
- [x] T068 [US4] Run browser verification via Playwright/CDP for US4 scenarios (lead detail sheet, notes edit, reject with reason dialog, activity edit/delete, deal card rotting badge & owner filter) and capture evidence in `docs/04-implementation-log/2026-11-21-browser-audit/`

**Checkpoint**: User Story 4 کامل و راستی‌آزمایی شده است.

---

## Phase 7: User Story 5 - گزارشات قابل فیلتر و خروجی‌گیر (Priority: P3)

**Goal**: فیلتر بازه تاریخ در گزارشات (سریع + سفارشی)، فیلتر کارشناسان بدون داده، دکمه خروجی CSV و چاپ، نمودار روند یا قیف، و جداکننده هزارگان ارقام.

**Independent Test**:
1. انتخاب بازه تاریخی «ماه جاری» در گزارشات → مقادیر KPI و جدول به‌روز شوند.
2. تیک «فقط داده‌دار» → ردیف‌های صفر حذف شوند.
3. کلیک «خروجی CSV» → دانلود فایل `peyvand_performance_report.csv` با هدرهای استاندارد فارسی.
4. رندر صحیح نمودار روند فروش ماهانه و جداکننده هزارگان روی تمام اعداد.

### Automated Tests for User Story 5
- [x] T069 [P] [US5] Backend test for reporting KPI & leaderboard date filtering (`from_date`, `to_date`) in `backend/tests/test_reporting.py`
- [x] T070 [P] [US5] Backend test for performance report CSV export in `backend/tests/test_reporting.py`

### Backend Implementation for User Story 5
- [x] T071 [US5] Add `from_date`, `to_date`, and `hide_zero_activity` query parameters to `/kpi` and `/agent-performance` endpoints in `backend/app/api/reporting.py`; implement date filtering and 6-month sales trend aggregation in `backend/app/services/reporting_service.py` returning standard ISO month periods (`YYYY-MM`), and update Redis caching to incorporate date filter hashes (or bypass cache when date filters are active) per `contracts/reporting-api.md`
- [x] T072 [US5] Implement `GET /api/v1/reporting/export` endpoint generating UTF-8-sig CSV (`peyvand_performance_report.csv`) for agent performance in `backend/app/api/reporting.py` per `contracts/reporting-api.md`

### Frontend Implementation for User Story 5
- [x] T073 [US5] Add date range filter selector («همه», «امروز», «۷ روز اخیر», «ماه جاری», «بازه سفارشی») to reporting page in `frontend/src/app/(dashboard)/reporting/page.tsx`
- [x] T074 [US5] Add toggle filter «پنهان‌سازی کارشناسان بدون عملکرد» in `frontend/src/app/(dashboard)/reporting/page.tsx`
- [x] T075 [US5] Add CSV Export button triggering download of `peyvand_performance_report.csv` and Print button invoking `window.print()` strictly using `@/components/ui/button` in `frontend/src/app/(dashboard)/reporting/page.tsx`
- [x] T076 [US5] Add responsive native SVG monthly sales trend chart wrapped in shadcn Card primitives, with touch tooltips and mobile viewport scaling (>= 360px per Principle II) using semantic design tokens in `frontend/src/app/(dashboard)/reporting/page.tsx`
- [x] T077 [US5] Apply thousands-separator formatting to all count and monetary KPI metrics across `frontend/src/app/(dashboard)/reporting/page.tsx` and `frontend/src/app/(dashboard)/dashboard/page.tsx`

### Mandatory Browser Verification for User Story 5
- [x] T078 [US5] Run browser verification via Playwright/CDP for US5 scenarios (date range change, CSV download, zero-row filter, chart render, thousands separator) and capture evidence in `docs/04-implementation-log/2026-11-21-browser-audit/`

**Checkpoint**: User Story 5 کامل و راستی‌آزمایی شده است.

---

## Phase 8: User Story 6 - کیفیت UI/UX و دسترس‌پذیری (Priority: P3)

**Goal**: اضافه کردن صفات `role="alert"` و `aria-live` روی خطاهای فرم، اصلاح کنتراست‌های زیر AA، ورودی عددی OTP در موبایل با ارقام فارسی، هایلایت مقصد درگ در بورد، بهبود اسکرول افقی RTL بورد، و بومی‌سازی دکمه انتخاب فایل.

**Independent Test**:
1. بازرسی DOM خطاهای فرم: وجود `role="alert"` و `aria-live="assertive"`.
2. بازرسی اینپوت OTP موبایل: `inputmode="numeric"`، پلیس‌هولدر ارقام فارسی و `autocomplete="one-time-code"`.
3. کشیدن کارت در بورد: هایلایت شدن ستون مقصد (`border-primary bg-primary/5`) و اسکرول افقی روان در حالت RTL.
4. دکمه انتخاب فایل در ورود گروهی با استایل و متن فارسی («انتخاب فایل CSV»).

### Frontend Implementation for User Story 6
- [x] T079 [P] [US6] Add `role="alert"` and `aria-live="assertive"` to all form error banner and inline error components in `frontend/src/components/ui/`
- [x] T080 [P] [US6] Add `noValidate`, Persian empty submit validation, Persian placeholder digits, `inputMode="numeric"`, `pattern="[0-9]*"`, and `autoComplete="one-time-code"` to login & OTP forms in `frontend/src/app/(auth)/login/page.tsx`
- [x] T081 [US6] Add drop-target visual highlight styling on Kanban board columns during drag over in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [x] T081b [US6] Improve RTL horizontal scrollbar and touch pan interaction on Kanban columns container in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [x] T082 [US6] Audit and fix color contrast for success text, rank badges, and muted text to meet WCAG AA (>= 4.5:1) in `frontend/src/app/globals.css`
- [x] T083 [US6] Localize file upload input button text to Persian («انتخاب فایل») and encapsulate with shadcn-compliant styling per Principle II in `frontend/src/components/shared/csv-import-dialog.tsx`
- [ ] T091 [US6] Enable font-feature-settings: "ss01" in `frontend/src/app/globals.css` for inputs and textareas to render Persian digits in Vazirmatn font per FR-020
- [ ] T092 [US6] Implement real-time Persian digit unicode conversion and caret-preserving typing in `frontend/src/components/ui/input.tsx` per FR-020
- [ ] T093 [US6] Update `frontend/src/app/(auth)/login/page.tsx`, `frontend/src/components/shared/phone-field.tsx`, and `frontend/src/components/shared/money-field.tsx` to support seamless Persian digits while normalizing clean ASCII payloads on submit per FR-020

### Mandatory Browser Verification for User Story 6
- [x] T084 [US6] Run browser verification via Playwright/CDP for US6 scenarios (a11y aria-live inspection, mobile OTP keyboard mode, DnD drop highlight, RTL scroll, AA contrast check) and capture evidence in `docs/04-implementation-log/2026-11-21-browser-audit/`
- [ ] T094 [US6] Run browser verification via Playwright/CDP for Persian digit typing across login mobile, OTP, money field, and customer phone inputs per FR-020

**Checkpoint**: User Story 6 کامل و راستی‌آزمایی شده است.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: پاکسازی، تثبیت رگرسیون، و مستندسازی تجمیعی گزارش ممیزی

- [x] T085 Run entire backend test suite (`pytest tests/ -v`) in `backend/` ensuring 100% green status
- [x] T086 Run frontend typecheck (`npm run typecheck`) and linter (`npm run lint`) in `frontend/`
- [x] T087 [P] Execute quickstart end-to-end scenarios per `specs/012-audit-remediation-features/quickstart.md`
- [x] T088 Compile consolidated browser audit remediation report in `docs/04-implementation-log/2026-11-21-browser-audit/remediation-summary.md`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001-T003)"] --> Foundational["Phase 2: Foundational (T004-T007b)"]
    Foundational --> US1["Phase 3: US1 - امنیت و بورد فروش (T008-T022) 🎯 MVP"]
    Foundational --> US2["Phase 4: US2 - شرکت، فرم‌ها و کمپین (T023-T042)"]
    US1 --> US3["Phase 5: US3 - کنترل دسترسی و ادمین (T043-T054)"]
    US1 --> US4["Phase 6: US4 - جزئیات، تقویم و کارت (T055-T068)"]
    US1 --> US5["Phase 7: US5 - گزارشات بازه‌ای و CSV (T069-T078)"]
    US2 --> US6["Phase 8: US6 - دسترس‌پذیری و UX (T079-T084)"]
    US3 --> Polish["Phase 9: Polish & Final Review (T085-T088)"]
    US4 --> Polish
    US5 --> Polish
    US6 --> Polish
```

### Story Dependencies:
- **Phase 1 (Setup) & Phase 2 (Foundational)**: پیش‌نیاز همه استوری‌ها.
- **US1 (P1 - MVP)**: مستقل از سایر استوری‌ها؛ بلافاصله پس از فونداسیون قابل پیاده‌سازی و تحویل است.
- **US2 (P1)**: مستقل در لایه شرکت‌ها و کمپین؛ می‌تواند به صورت موازی با US1 پیاده‌سازی شود.
- **US3 (P2)**: به مدل نقش‌ها و منوهای کامل‌شده نیاز دارد؛ پس از US1 اجرا می‌شود.
- **US4 (P2)**: به رکوردهای سرنخ، فعالیت و معامله متصل است؛ پس از US1 اجرا می‌شود.
- **US5 (P3)**: به تثبیت ارقام ارزش پایپ‌لاین در US1 وابسته است.
- **US6 (P3)**: پس از آماده‌سازی فرم‌ها و بورد اجرا شده و کیفیت دسترس‌پذیری را صیقل می‌دهد.

---

## Parallel Opportunities

1. **Setup & Foundational**:
   - `T002` (Frontend API) و `T004` (Backend Models) می‌توانند به صورت کاملاً موازی اجرا شوند.
2. **درون هر استوری**:
   - تست‌های خودکار بک‌اند (`[P]`) همزمان با آماده‌سازی کامپوننت‌های فرانت‌اند قابل نوشتن هستند.
   - کارهای بک‌اند (`api/deals.py`, `services/deal_service.py`) و کارهای فرانت‌اند (`pipeline/page.tsx`, `deal-card.tsx`) در فایل‌های مجزا هستند و تداخلی ندارند.
3. **بین استوری‌های هم‌اولویت**:
   - پس از تکمیل فونداسیون، `US1` و `US2` می‌توانند توسط دو دولوپر یا در دو سشن کاری مستقل پیاده‌سازی شوند.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. تکمیل Phase 1 (Setup) و Phase 2 (Foundational).
2. تکمیل Phase 3 (User Story 1: امنیت تبدیل، بورد تفکیک‌شده Won/Lost، حذف نرم معامله، و یکسان‌سازی ارزش پایپ‌لاین).
3. **توقف و راستی‌آزمایی مرورگری کامل (T022)**: اطمینان ۱۰۰٪ از صحت قلب پایپ‌لاین CRM قبل از دست‌زدن به سایر ماژول‌ها.

### تحویل افزایشی (Incremental Delivery)
1. **گام ۱**: استقرار MVP (User Story 1) و دریافت فیدبک.
2. **گام ۲**: استقرار User Story 2 (حل باگ‌های شرکت، فرم‌ها و کمپین SSE).
3. **گام ۳**: استقرار User Stories 3 و 4 (مدیریت کاربران ادمین و غنی‌سازی شیت‌ها).
4. **گام ۴**: استقرار User Stories 5 و 6 (گزارشات تحلیلی و دسترسی‌پذیری نهایی).
5. در تمام مراحل، سوییت تست خودکار بک‌اند و تست مرورگری برای تک‌تک استوری‌ها اجرا و ثبت می‌شود.
