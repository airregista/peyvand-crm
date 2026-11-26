---

description: "Task list for 020-product-defect-remediation: complete remediation of 54 unique CRM defects across P1–P5"
---

# Tasks: رفع کامل ایرادهای محصول (۵۴ ایراد شناسایی‌شده از دموی جامع)

**Input**: Design documents from `/specs/020-product-defect-remediation/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [api-contracts.md](./contracts/api-contracts.md), [ui-contracts.md](./contracts/ui-contracts.md), [quickstart.md](./quickstart.md)

**Tests**: شامل تست‌های بک‌اند (`pytest`) و فرانت‌اند (`vitest`) برای جلوگیری از رگرسیون (`SC-008`) و تضمین نبود پیام موفقیت کاذب (`SC-003`).

**Organization**: وظایف بر اساس User Storyهای مشخصات (`US1` تا `US5` مطابق اولویت `P1` تا `P5`) دسته‌بندی شده‌اند تا هر بخش به‌صورت مستقل قابل پیاده‌سازی و آزمون باشد.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: قابل اجرا به‌صورت موازی (فایل‌های مستقل، بدون وابستگی به تسک ناتمام)
- **[Story]**: نگاشت به User Story در `spec.md` (`US1`..`US5`)
- **مسیر فایل دقیق**: در شرح هر تسک ذکر شده است

---

## Phase 1: Setup (Baseline & Gates Verification)

**Purpose**: اطمینان از سبز بودن گیت‌های فعلی پیش از شروع تغییرات

- [X] T001 Verify baseline backend test suite passes via `pytest` in `backend/tests/`
- [X] T002 [P] Verify baseline frontend gates (`npm run typecheck`, `npm run lint`, `npm test`) pass in `frontend/`

---

## Phase 2: Foundational (Shared Error Display & Settings Guard)

**Purpose**: زیرساخت مشترک نمایش خطا در دیالوگ‌ها (`FR-005`) پیش از شروع User Storyها

**⚠️ CRITICAL**: تغییر پیام‌رسانی خطای دیالوگ‌ها و حذف کد مرده‌ی اعتبارسنجی پایه باید پیش از پیاده‌سازی فرم‌های P1–P5 آماده باشد.

- [X] T003 Standardize inline Persian `{ detail }` error extraction helper for modal/dialog mutations (`FR-005`) in `frontend/src/lib/api.ts`
- [X] T004 [P] Fix unreachable validation («مبلغ باید بزرگتر از صفر باشد») by allowing submit/blur validation instead of disabling save silently (`FR-005`) in `frontend/src/components/settings/company-settings-card.tsx`

**Checkpoint**: الگوی مشترک استخراج و نمایش خطای فارسی در دیالوگ‌ها آماده است.

---

## Phase 3: User Story 1 - رفع باگ‌های شکسته (کرش/سکوت) (Priority: P1) 🎯 MVP

**Goal**: رفع شکست‌های بحرانی و فریب‌دهنده شامل کرش ۵۰۰ تایید کاربر pending، ثبت واقعی سهمیه، خروجی تصویری دقیق نمودارها (PNG/SVG + رفع هشدار `Recharts width(0)/height(0)`), و بازیابی شفاف نشست همراه با حفظ مسیر مقصد.

**Independent Test**: تایید کاربر در انتظار بدون خطای ۵۰۰ (`FR-001`)، ذخیره‌ی سهمیه از دیالوگ با خطای فارسی هنگام شکست (`FR-002`, `FR-005`)، دانلود PNG/SVG واقعی روی هر نمودار داشبورد و گزارشات (`FR-003`)، و بازیابی توکن منقضی‌شده بدون خروج اجباری یا بازگشت به `?next=` پس از انقضای کامل (`FR-004`).

### Tests for User Story 1

- [X] T005 [P] [US1] Add pytest regression tests for `PATCH /api/v1/auth/users/{user_id}/approve` (with optional `role` and missing user `404`) and `POST /api/v1/auth/refresh` token rotation in `backend/tests/test_admin_users.py` and `backend/tests/test_auth.py`
- [X] T006 [P] [US1] Add Vitest tests for `EditUserQuotaDialog` (`PUT /api/v1/reporting/users/{userId}/quota` + inline Persian error), `ChartCard` `[data-chart-svg]` export, and `401` refresh + `?next=` redirect in `frontend/src/app/(dashboard)/admin/users/__tests__/admin-users.test.tsx`, `frontend/src/components/charts/__tests__/chart-components.test.tsx`, and `frontend/src/lib/__tests__/api.test.ts`

### Implementation for User Story 1

- [X] T007 [US1] Add optional `role: Optional[UserRole] = None` (`admin` | `sales_manager` | `sales_agent`) to `UserApprovalRequest` (`FR-001`) in `backend/app/schemas/auth.py`
- [X] T008 [US1] Fix `approve_user` (`PATCH /api/v1/auth/users/{user_id}/approve`) to filter `User.deleted_at.is_(None)`, apply optional `payload.role` and `payload.is_active` (supporting activate/deactivate), and return `404` («کاربر یافت نشد») when absent (`FR-001`) in `backend/app/api/auth.py`
- [X] T009 [P] [US1] Update `EditUserQuotaDialog` to call `PUT /api/v1/reporting/users/{userId}/quota` with `monthly_quota >= 0`, keep dialog open with inline Persian error on failure, and invalidate `["reporting"]` and `["admin-users"]` on success (`FR-002`, `FR-005`) in `frontend/src/components/analytics/edit-user-quota-dialog.tsx`
- [X] T010 [P] [US1] Fix `getSvgElement` in `frontend/src/components/charts/chart-card.tsx` and `frontend/src/lib/chart-export.ts` to select `[data-chart-svg]` / chart surface exclusively (never Lucide button icons) and tag `DonutChart`, `TrendAreaChart`, and `GaugeChart` SVGs (`FR-003`) in `frontend/src/components/charts/donut-chart.tsx`, `frontend/src/components/charts/trend-area-chart.tsx`, and `frontend/src/components/charts/gauge-chart.tsx`
- [X] T011 [US1] Add `<svg data-chart-svg>` graphic rendering to `frontend/src/components/charts/bar-chart.tsx` and `frontend/src/components/charts/funnel-chart.tsx` for real PNG/SVG export, fix donut tooltip hover coverage in `frontend/src/components/charts/donut-chart.tsx`, and defer inactive-tab chart mount in `frontend/src/app/(dashboard)/reporting/page.tsx` to eliminate `Recharts width(0)/height(0)` console warnings (`FR-003`)
- [X] T012 [US1] Verify refresh cookie issuance/rotation in `backend/app/api/auth.py` (`_set_auth_cookies`, `refresh_token`) and update `apiFetch`, `downloadBlob`, `redirectToLogin`, `AuthProvider.login`, and `DashboardLayout` to refresh transparently on `401` and preserve sanitized same-origin `?next=` path in `frontend/src/lib/api.ts`, `frontend/src/lib/auth-context.tsx`, and `frontend/src/app/(dashboard)/layout.tsx` (`FR-004`, serialized after T008 on `auth.py`)

**Checkpoint**: همه‌ی باگ‌های گروه `P1` مستقل قابل تست و تایید هستند (MVP آماده).

---

## Phase 4: User Story 2 - اصلاح باگ‌های رفتاری داده و منطق (Priority: P2)

**Goal**: اصلاح داده‌های اشتباه و پیام‌های گمراه‌کننده شامل تایم‌لاین سرنخ، شمارنده‌ی کارت «سرنخ‌های جدید»، نگاشت CSV سرنخ، پیش‌نمایش کانال کمپین، سطل بازیافت کمپین و شمارنده‌های کل تب‌ها، پاکسازی خطای شماره/ثبت‌نام pending، بازخوانی بورد معامله و تراز کلیک `+ سریع جدید`.

**Independent Test**: ساخت سرنخ `دمو-` با تایم‌لاین خالی (`FR-006`)، همخوانی عدد کارت «سرنخ‌های جدید» با لیست (`FR-007`)، ایمپورت CSV با منبع و نام کامل کارشناس (`FR-008`)، تغییر کانال کمپین با تغییر شمارنده (`FR-010`)، حذف کمپین و مشاهده در سطل با شمارنده‌ی دقیق تب‌ها (`FR-009`, `FR-011`)، پاکسازی خطای ویرایش شماره و پیام pending (`FR-012`, `FR-013`)، بازگشایی معامله (`FR-014`)، و کلیک دقیق `+ سریع جدید` (`FR-015`).

### Tests for User Story 2

- [X] T013 [P] [US2] Add pytest tests for `GET /api/v1/activities?lead_id=...`, `LeadStatus.NEW` count in manager KPIs, lead CSV verbatim `source` + `assigned_to_name`, `GET /api/v1/campaigns/preview-count?channel=email`, and `TrashService` campaign support + `counts` breakdown in `backend/tests/test_leads.py`, `backend/tests/test_reporting.py`, `backend/tests/test_campaigns.py`, and `backend/tests/test_trash.py`
- [X] T014 [P] [US2] Add Vitest tests for OTP error clearing on phone edit, pending re-registration message, campaign channel preview counter, trash full tab counts, and pipeline reopen cache invalidation in `frontend/src/app/(auth)/login/__tests__/login-page.test.tsx`, `frontend/src/components/campaigns/__tests__/campaign-log-sheet.test.tsx`, and `frontend/src/app/(dashboard)/pipeline/__tests__/pipeline-optimistic.test.tsx`

### Implementation for User Story 2

- [X] T015 [P] [US2] Add `lead_id`, `customer_id`, and `deal_id` query parameters to `GET /api/v1/activities` and apply `WHERE` filters in `backend/app/api/activities.py` and `backend/app/services/activity_service.py` (`FR-006`)
- [X] T016 [P] [US2] Update `_compute_manager_kpis` to count only `Lead.deleted_at.is_(None) & (Lead.status == LeadStatus.NEW)` for «سرنخ‌های جدید» (`FR-007`) in `backend/app/services/reporting_service.py`
- [X] T017 [P] [US2] Preserve verbatim CSV `source` string in `backend/app/services/csv_import.py` / `backend/app/api/leads.py` and display `assigned_to_name` (full name, never UUID hash) in `frontend/src/app/(dashboard)/leads/page.tsx` and `frontend/src/components/leads/lead-detail-sheet.tsx` (`FR-008`)
- [X] T018 [P] [US2] Add `channel: CampaignChannel = CampaignChannel.SMS` filtering to `GET /api/v1/campaigns/preview-count` (`email IS NOT NULL AND email != ''` when `channel == "email"`) returning `{ total_target, eligible_count, channel, target_type }` in `backend/app/api/campaigns.py` (`FR-010`)
- [X] T019 [US2] Update `frontend/src/app/(dashboard)/campaigns/page.tsx` to re-query `preview-count` on channel/target switch, reset properly on dialog reopen, show «X نفر از Y دارای ایمیل معتبر» label, and update delete dialog copy to state soft-delete to Recycle Bin (`FR-009`, `FR-010`, depends on T018)
- [X] T020 [P] [US2] Add `campaign` (`Campaign.deleted_at.is_not(None)`) to `list_trash`, `restore_item`, and `purge_item`, and return full-DB `counts: { all, deal, customer, lead, company, campaign }` in `backend/app/services/trash_service.py` and `backend/app/api/trash.py` (`FR-009`, `FR-011`)
- [X] T021 [US2] Update `frontend/src/app/(dashboard)/trash/page.tsx` to read tab counts from server `data.counts` (not page 1 slice) and add «کمپین‌ها» tab (`FR-009`, `FR-011`, depends on T020)
- [X] T022 [P] [US2] Clear `otpError` on «ویرایش شماره» click in `frontend/src/app/(auth)/login/page.tsx` (`FR-012`) and surface distinct pending-approval message («حساب کاربری شما در انتظار تایید مدیر سیستم است.») for already-registered inactive phones in `backend/app/api/auth.py` and `frontend/src/app/(auth)/login/page.tsx` (`FR-013`)
- [X] T023 [P] [US2] Ensure deal reopen (`PATCH /deals/{id}`) invalidates `["pipeline-board"]` and refreshes active status filters immediately without full reload (`FR-014`) in `frontend/src/components/deals/deal-sheet.tsx` and `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T024 [P] [US2] Replace overlapping welcome link/overlay with an interactive shadcn `DropdownMenu` / `Button` for «+ سریع جدید» on `sales_agent` dashboard so visual coordinates hit-test the button itself (`FR-015`) in `frontend/src/app/(dashboard)/dashboard/page.tsx`

**Checkpoint**: همه‌ی باگ‌های رفتاری `P2` رفع و مستقل قابل راستی‌آزمایی هستند.

---

## Phase 5: User Story 3 - بهبودهای UX و ناهمسانی‌ها (Priority: P3)

**Goal**: رفع اصطکاک‌های روزمره در شیت معامله، «مشاهده همه»، لنگر `#quota`، ناوبری تقویم و برچسب فیلترها، دید اولیه‌ی ویجت AI، دیپ‌لینک معامله، اسکلتون بارگذاری، دکمه‌ی چاپ همسان، تایید تغییر وضعیت سرنخ، هشدار CSV بالای ۵٬۰۰۰ ردیف، دیالوگ خطای شرکت، تاریخچه کارت سطل و راهنمای کمپین.

**Independent Test**: اسکرول کامل شیت معامله (`FR-016`)، باز شدن دیالوگ کامل «مشاهده همه» (`FR-017`)، رفتن مستقیم به `#quota` (`FR-018`)، جابه‌جایی ماه قبل/بعد و «امروز» در تقویم (`FR-019`)، نمایش متن فیلتر (`FR-020`)، دسترسی ویجت AI (`FR-021`)، باز شدن خودکار شیت با `?dealId=` (`FR-022`)، اسکلتون بارگذاری (`FR-023`)، چاپ همسان (`FR-024`)، تایید سرنخ (`FR-025`)، هشدار >5,000 ردیف CSV (`FR-026`)، دیالوگ خطای حذف شرکت (`FR-027`)، تاریخ حذف و روز باقی‌مانده در سطل (`FR-028`)، و راهنمای کنار «فاقد مخاطب هدف» (`FR-029`).

### Tests for User Story 3

- [X] T024a [P] [US3] Add pytest regression tests for `days_remaining` 30-day UTC calculation (`FR-028`) in `backend/tests/test_trash.py`
- [X] T024b [P] [US3] Add Vitest tests for lead quick-action pre-confirmation (`FR-025`), `> 5000` CSV warning `AlertDialog` (`FR-026`), persistent `409` company delete error dialog (`FR-027`), Shamsi calendar navigation/quick-complete (`FR-019`, `FR-020`, `FR-051`), and automation condition value clear (`FR-050`) in `frontend/src/app/(dashboard)/calendar/__tests__/calendar-page.test.tsx` and `frontend/src/components/automations/__tests__/automation-components.test.tsx`

### Implementation for User Story 3

- [X] T025 [P] [US3] Fix `DealDetailSheet` vertical scrolling container (`min-h-0 flex-1 overflow-y-auto`) so all lower fields are reachable (`FR-016`) in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T026 [US3] Replace constrained inner-scroll on «مشاهده همه» in `frontend/src/components/charts/bar-chart.tsx` and `frontend/src/app/(dashboard)/dashboard/page.tsx` with a dedicated `Dialog` / `Sheet` listing all items (`FR-017`)
- [X] T027 [US3] Add `id="quota"` anchor section to `frontend/src/components/settings/company-settings-card.tsx` / `frontend/src/app/(dashboard)/admin/settings/page.tsx` and update «تنظیمات سهمیه شرکت» link to `/admin/settings#quota` (`FR-018`) in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T028 [P] [US3] Add Shamsi prev/next month navigation + «امروز» button (`FR-019`), fix `SelectValue` label display on activity type filter (`FR-020`), and add quick «انجام شد» checkmark button on monthly grid cards (`FR-051`) in `frontend/src/app/(dashboard)/calendar/page.tsx`
- [X] T029 [P] [US3] Update message bubble layout in `frontend/src/components/assistant/ai-assistant-drawer.tsx` so long model text collapses with «مشاهده متن کامل» or renders widgets first so interactive widgets stay in initial view (`FR-021`)
- [X] T030 [P] [US3] Read `dealId` (and `deal_id`) search parameter on mount/navigation in `frontend/src/app/(dashboard)/pipeline/page.tsx` and auto-open `DealDetailSheet` (`FR-022`)
- [X] T031 [US3] Render `Skeleton` loading states during initial fetch instead of transient «۰ تومان» / «داده‌ای یافت نشد» (`FR-023`) in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T032 [US3] Add uniform working Print button (`Printer` Lucide icon) across all `ChartCard` instances on `/dashboard` and `/reporting` (`FR-024`) in `frontend/src/components/charts/chart-card.tsx`, `frontend/src/app/(dashboard)/dashboard/page.tsx`, and `frontend/src/app/(dashboard)/reporting/page.tsx`
- [X] T033 [US3] Add short pre-action confirmation dialog/popover before calling `PATCH` on «تماس» and «تایید» buttons (`FR-025`) in `frontend/src/app/(dashboard)/leads/page.tsx` and `frontend/src/components/leads/lead-detail-sheet.tsx`
- [X] T034 [US3] Add `> 5000` row count warning `AlertDialog` with exact count and «ادامه و دانلود» / «انصراف» actions before CSV download (`FR-026`) in `frontend/src/app/(dashboard)/customers/page.tsx` and `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T035 [US3] Keep persistent explanatory error message inside the delete `AlertDialog` when deleting a company with active contacts returns `409` (`FR-027`) in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T036 [P] [US3] Compute `days_remaining = max(0, 30 - (now_utc - ensure_utc(deleted_at)).days)` in `backend/app/services/trash_service.py` and display Shamsi `deleted_at` + remaining days `Badge` on each card (`FR-028`) in `frontend/src/app/(dashboard)/trash/page.tsx`
- [X] T037 [P] [US3] Place explanatory helper text beside disabled «فاقد مخاطب هدف» launch button (`FR-029`) in `frontend/src/app/(dashboard)/campaigns/page.tsx` and add 50-row prev/next pagination controls (`FR-049`) in `frontend/src/components/campaigns/campaign-log-sheet.tsx`
- [X] T038 [P] [US3] Clear previous expected value and enforce field-type validation when condition field changes (`FR-050`) in `frontend/src/components/automations/automation-form-dialog.tsx`

**Checkpoint**: همه‌ی بهبودهای UX و ناهمسانی‌های `P3` در کامپوننت‌های مربوطه کامل هستند.

---

## Phase 6: User Story 4 - دسترس‌پذیری و انسجام UI (Priority: P4)

**Goal**: تکمیل نام‌های قابل‌دسترس فارسی (`aria-label`), کیبوردپذیری `+ سریع جدید`, ماندگاری تم تیره در `localStorage`, هم‌ترازی کشوی موبایل با دسکتاپ، رفع هم‌پوشانی حباب AI موبایل و جلوگیری از scroll-chaining اعلان‌ها.

**Independent Test**: پیمایش کیبوردی و بررسی `aria-label` دکمه‌های آیکونی (`FR-030`, `FR-031`), رفرش صفحه با تم تیره (`FR-032`), دسترسی به AI و تم در کشوی موبایل بدون هم‌پوشانی حباب (`FR-033`) و تست اسکرول پنل اعلان‌ها (`FR-034`).

### Implementation for User Story 4

- [X] T039 [P] [US4] Add descriptive Persian `aria-label` attributes to all icon-only buttons (`ویرایش`, `تکثیر`, `حذف`, `باز کردن دستیار هوش مصنوعی`, etc.) (`FR-030`) in `frontend/src/app/(dashboard)/automations/page.tsx` and `frontend/src/components/assistant/ai-assistant-drawer.tsx`
- [X] T040 [US4] Ensure «+ سریع جدید» button is focusable (`Tab`), keyboard-activatable (`Enter`/`Space`), and labeled with Persian `aria-label` (`FR-031`, after `T024`/`T032` on `dashboard/page.tsx`) in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T041 [US4] Persist theme choice under `localStorage` key `peyvand_theme` (`"light"` | `"dark"`, default `"light"`) and synchronize `document.documentElement.classList` on mount and toggle (`FR-032`) in `frontend/src/components/layout/shell.tsx`
- [X] T042 [US4] Add AI Assistant trigger and Theme Toggle buttons inside mobile navigation `Sheet` drawer in `frontend/src/components/layout/shell.tsx` (after `T041`) and adjust mobile AI floating trigger position/content bottom padding (`FR-033`) in `frontend/src/components/assistant/ai-assistant-drawer.tsx` and `frontend/src/components/layout/shell.tsx`
- [X] T043 [P] [US4] Add `overscroll-contain` to scrollable notification list container (`FR-034`) in `frontend/src/components/layout/notification-bell.tsx`
- [X] T044 [US4] Add Vitest tests for `localStorage` theme persistence, mobile drawer AI/theme controls, and icon `aria-label` accessibility in `frontend/src/components/layout/__tests__/shell-navigation.test.tsx`

**Checkpoint**: الزامات دسترس‌پذیری و پوسته‌ی `P4` هم‌تراز در دسکتاپ و موبایل قابل تایید هستند.

---

## Phase 7: User Story 5 - تکمیل کمبودهای feature (Priority: P5)

**Goal**: افزودن پنل کاربران pending، ساخت/حذف/صفحه‌بندی کاربران، نرم‌حذف سرنخ و حذف کمپین ارسال‌شده، تاریخچه‌ی اجرای اتومیشن، جستجوی شرکت‌ها، حذف رویداد دستی تایم‌لاین مشتری، فیلتر منبع سرنخ، مخفی‌سازی کنترل‌های غیرمجاز `sales_agent`، مسیر زنده‌ی ویجت `ACCESS_RESTRICTED_CARD` و کنترل UI استریم زنده‌ی گزارش.

**Independent Test**: تایید/رد در پنل pending، افزودن و حذف کاربر (با مسدود شدن در صورت وابستگی)، صفحه‌بندی ۲۰تایی جدول کاربران، نرم‌حذف سرنخ غیرتبدیل‌شده، حذف کمپین ارسال‌شده به سطل، مشاهده‌ی جدول لاگ اتومیشن، جستجو در تب شرکت‌ها، حذف رویداد دستی تایم‌لاین طبق RBAC، فیلتر select + badge منبع سرنخ، مخفی بودن دکمه‌های CSV برای کارشناس، رندر `ACCESS_RESTRICTED_CARD` برای کارشناس در AI، و کلید/نشانگر استریم زنده در `/reporting`.

### Tests for User Story 5

- [X] T045 [P] [US5] Add pytest tests for paginated `GET /api/v1/auth/users`, `POST /api/v1/auth/users` (`409` duplicate phone), `DELETE /api/v1/auth/users/{user_id}` (`409` dependency counts / `400` self-delete), `DELETE /api/v1/leads/{lead_id}` (RBAC + converted `409`), `DELETE /api/v1/customers/{customer_id}/timeline/{timeline_id}` (system `400` + agent ownership `403`), `GET /api/v1/automations/{rule_id}/logs`, and AI `ACCESS_RESTRICTED_CARD` widget emission in `backend/tests/test_admin_users.py`, `backend/tests/test_leads.py`, `backend/tests/test_customers.py`, `backend/tests/test_automations.py`, and `backend/tests/test_ai_agent.py`

### Implementation for User Story 5

- [X] T046 [P] [US5] Add server-side pagination (`page`, `page_size=20`, `search`, `role`, `is_active`, `counts: { active, pending }`) to `GET /api/v1/auth/users`, add `POST /api/v1/auth/users` (`is_active=True`, `409` on duplicate phone), and add `DELETE /api/v1/auth/users/{user_id}` (`400` self-delete; `409` with dependency counts across `leads`, `customers`, `companies`, `deals`, `activities`, `automation_rules`, `campaigns`) in `backend/app/schemas/auth.py`, `backend/app/services/user_service.py`, and `backend/app/api/auth.py` (`FR-035`–`FR-038`)
- [X] T047 [US5] Add «در انتظار تایید» tab/panel (role `Select` + «تایید» via `PATCH /approve` with `is_active: true` + «رد» via confirmation `AlertDialog` calling `DELETE /auth/users/{id}`), «افزودن کاربر» dialog, «حذف کاربر» `AlertDialog` showing `409` dependency errors, and `PaginationFooter` (`page_size=20`) in `frontend/src/app/(dashboard)/admin/users/page.tsx` (`FR-035`, `FR-036`, `FR-037`, `FR-038`, depends on T046)
- [X] T048 [P] [US5] Implement `soft_delete_lead` and `DELETE /api/v1/leads/{lead_id}` (`admin`/`sales_manager` all; `sales_agent` only `assigned_to_id == current_user.id`; block `LeadStatus.CONVERTED` with `409`) (`FR-039`) in `backend/app/services/lead_service.py` and `backend/app/api/leads.py`
- [X] T049 [US5] Add lead delete button + confirmation `AlertDialog` in `frontend/src/app/(dashboard)/leads/page.tsx` and `frontend/src/components/leads/lead-detail-sheet.tsx`, and verify CSV import/export buttons are completely hidden for `sales_agent` (`FR-039`, `FR-046`, depends on T048)
- [X] T050 [P] [US5] Reject `PATCH /api/v1/campaigns/{campaign_id}` on `completed`/`failed`/`sending` (`409`: «کمپین ارسال‌شده قابل ویرایش نیست») in `backend/app/api/campaigns.py`, show Delete button on completed/failed campaigns and hide Edit button on sent campaigns in `frontend/src/app/(dashboard)/campaigns/page.tsx` (`FR-040`)
- [X] T051 [P] [US5] Persist `AutomationLog` (`executed` / `failed` with `reason`) in `backend/app/services/automation_service.py` and `backend/app/workers/tasks.py`, add `AutomationLogResponse` + `GET /api/v1/automations/{rule_id}/logs` in `backend/app/schemas/automation.py` & `backend/app/api/automations.py`, and render execution history list in `frontend/src/components/automations/automation-detail-sheet.tsx` (`FR-041`)
- [X] T052 [P] [US5] Pass `search` param from Companies tab to `GET /api/v1/customers/companies/all` (`FR-042`) and ensure CSV import/export buttons are completely hidden for `sales_agent` (`FR-046`) in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T053 [P] [US5] Implement `DELETE /api/v1/customers/{customer_id}/timeline/{timeline_id}` (block `stage`/`system`/`audit`/`conversion` with `400`; restrict `sales_agent` to `author_id == current_user.id` with `403`) in `backend/app/services/customer_service.py` & `backend/app/api/customers.py`, and add delete button (`Trash2`) + `AlertDialog` on manual timeline events in `frontend/src/components/customers/customer-profile-sheet.tsx` (`FR-043`)
- [X] T054 [P] [US5] Add standalone lead `source` `Select` filter synced with `?source=...`, removable `Badge`, and session persistence (`FR-044`) in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T055 [P] [US5] Bind management tool schemas (`get_manager_kpis`, `get_unassigned_leads`) for LLM awareness across roles while enforcing RBAC block in BOTH `action_node` (`backend/app/ai/graph.py`) AND `CRMToolRegistry` tool execution (`backend/app/ai/registry.py`) so unauthorized invocations emit `ACCESS_RESTRICTED_CARD` without executing restricted queries (`FR-045`)
- [X] T056 [P] [US5] Expose live stream connection status (`connected` | `connecting` | `paused` | `error`) and pause/resume toggle in `frontend/src/hooks/use-reporting-stream.ts` and render independent live stream `Badge` + `Switch` in `frontend/src/app/(dashboard)/reporting/page.tsx` (`FR-048`)
- [X] T057 [US5] Add Vitest coverage for `AdminUsersPage` (pending tab, add/delete user, pagination), `AutomationDetailSheet` (execution logs), `CustomerProfileSheet` (timeline delete), and `ReportingPage` (live stream toggle) in `frontend/src/app/(dashboard)/admin/users/__tests__/admin-users.test.tsx`, `frontend/src/components/automations/__tests__/automation-components.test.tsx`, and `frontend/src/app/(dashboard)/reporting/__tests__/reporting-page.test.tsx`

**Checkpoint**: تمام فیچرهای تکمیلی `P5` کامل و همخوان با RBAC هستند.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: کنترل کیفیت طراحی، گیت‌های خودکار و به‌روزرسانی ستون «وضعیت پس از رفع» در مستندات ۱۶ بخش دمو

- [X] T058 [P] Audit all modified frontend pages/components across `frontend/src/` for: (a) zero raw HTML tags, zero emojis, exclusive `lucide-react` icons, `Vazirmatn` font, and RTL logical classes per Constitution Principle II; (b) Persian `aria-label` on all icon-only buttons across main pages (`FR-030`, `SC-005`); (c) inline Persian error display on save/delete dialogs (`FR-005`, `SC-003`); and (d) `SelectValue` label rendering on filter dropdowns (`FR-020`)
- [X] T059 Run full backend `pytest` in `backend/` and full frontend gates (`npm run typecheck`, `npm run lint`, `npm test`) in `frontend/`
- [X] T060 Execute end-to-end validation scenarios in `specs/020-product-defect-remediation/quickstart.md` using `دمو-` test records and add «وضعیت پس از رفع» status column across all 16 `demo-assets/*/README.md` files (`SC-002`) — *Done 2026-11-27: live browser E2E executed in-session (Playwright, admin+agent OTP states): 25/25 scenarios passed incl. pending-approve, quota save (PUT /reporting/users/{id}/quota), chart PNG export (real chart file), calendar month nav, trash dates/counters, CSV size warning, company search, lead delete→trash→purge, add/delete user via UI, automation run history, AccessRestrictedCard (agent+VPN), deep-link deal sheet, theme persistence, quick-create a11y menu. Gates: pytest 302 passed, typecheck/lint clean, vitest 125 passed; demo records fully purged.*

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: بدون پیش‌نیاز — بلافاصله اجرا می‌شود.
- **Phase 2 (Foundational)**: وابسته به Phase 1 — زیرساخت خطای دیالوگ (`T003`, `T004`) پیش از استوری‌ها.
- **Phases 3–7 (`US1`..`US5`)**: پس از Phase 2 همگی قابل اجرا هستند؛ ترتیب پیشنهادی تک‌توسعه‌دهنده بر اساس اولویت: `US1 (P1)` → `US2 (P2)` → `US3 (P3)` → `US4 (P4)` → `US5 (P5)`.
- **Phase 8 (Polish)**: پس از تکمیل همه‌ی User Storyهای مورد نظر.

### Key Intra-Story Dependencies

- `US1`: `T007` → `T008` → `T012` (روی `auth.py`)؛ `T010` → `T011`.
- `US2`: `T018` → `T019`; `T020` → `T021`.
- `US3`: `T024a`/`T024b` (تست‌های پایه `US3`)؛ تسک‌های `dashboard/page.tsx` (`T026`, `T027`, `T031`, `T032`)، `leads/page.tsx` (`T033`, `T034`) و `customers/page.tsx` (`T034`, `T035`) روی فایل مشترک به ترتیب اعمال می‌شوند.
- `US4`: `T041` → `T042` (روی `shell.tsx`)؛ `T040` پس از تکمیل `dashboard/page.tsx` در `US2`/`US3`.
- `US5`: `T046` → `T047`; `T048` → `T049`; تست‌های `T057` پس از `T047`/`T051`/`T053`/`T056`.

### Parallel Opportunities

- درون `US1`: تست‌های `T005`/`T006` و اصلاحات `T009`, `T010` فایل‌های مجزا دارند و موازی اجرا می‌شوند (`T012` بعد از `T008` روی `auth.py`).
- درون `US2`: اصلاحات بک‌اند `T015`, `T016`, `T017`, `T018`, `T020` و اصلاحات مستقل فرانت‌اند `T022`, `T023`, `T024` همگی موازی هستند.
- درون `US3` و `US4`: تسک‌های نشان‌دارشده با `[P]` (`T024a`, `T024b`, `T025`, `T028`, `T029`, `T030`, `T036`, `T037`, `T038`, `T039`, `T043`) کاملاً مستقل و موازی‌اند؛ تسک‌های هم‌فایل (`dashboard/page.tsx`, `customers/page.tsx`, `leads/page.tsx`, `shell.tsx`) به‌صورت ترتیبی ادغام می‌شوند.
- درون `US5`: `T046`, `T048`, `T050`, `T051`, `T052`, `T053`, `T054`, `T055`, `T056` به‌صورت موازی قابل اجرا هستند (هماهنگی `T049` و `T054` روی `leads/page.tsx`).

---

## Parallel Example: User Story 1 (MVP)

```text
# تست‌های قرارداد و واحد به صورت موازی:
T005: backend/tests/test_admin_users.py + test_auth.py
T006: frontend/.../admin-users.test.tsx + chart-components.test.tsx + api.test.ts

# پیاده‌سازی هم‌زمان لایه‌های مستقل:
T007 -> T008 -> T012: backend/app/schemas/auth.py -> backend/app/api/auth.py -> frontend api.ts / auth-context.tsx
T009: frontend/src/components/analytics/edit-user-quota-dialog.tsx
T010 -> T011: frontend/src/components/charts/chart-card.tsx & chart-export.ts -> bar-chart.tsx / funnel-chart.tsx / reporting/page.tsx
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. اجرای Phase 1 (`T001`–`T002`) و Phase 2 (`T003`–`T004`).
2. اجرای کامل Phase 3 (`US1`, `T005`–`T012`).
3. **STOP and VALIDATE**: اجرای تست‌های `pytest` و `vitest` برای تایید pending، سهمیه، خروجی نمودارها و بازیابی نشست.

### Incremental Delivery

1. `US1 (P1)` → رفع کرش‌ها و شکست‌های بی‌صدا (MVP قابل نمایش).
2. `US2 (P2)` → صحت داده‌ها، شمارنده‌ها و تایم‌لاین.
3. `US3 (P3)` و `US4 (P4)` → رفع اصطکاک‌های UX، دسترس‌پذیری و ماندگاری تم.
4. `US5 (P5)` و Phase 8 → تکمیل فیچرهای غایب، گیت‌های کامل کدبیس و به‌روزرسانی جدول ۱۶ بخش دمو.


---

## Phase 9: Convergence

**Purpose**: بستن شکاف‌های شناسایی‌شده در ارزیابی `/speckit-converge` میان کد فعلی، `spec.md`، `contracts/*` و اصول قانون اساسی (Constitution II/III) پیش از تکمیل نهایی و اجرای `T060`

- [X] T061 CRITICAL: Replace raw HTML `<label>` tags with shadcn `<Label>` across shared/modal components (`phone-field.tsx`, `email-field.tsx`, `money-field.tsx`, `csv-import-dialog.tsx`, `activity-dialog.tsx`, `company-dialog.tsx`, `lead-convert-dialog.tsx`, `lead-reject-dialog.tsx`), replace hardcoded palette colors (`deal-sheet.tsx`, `pipeline/page.tsx`, `reporting/page.tsx`, `generative-ui/*`) with semantic design tokens, and replace physical `text-right`/`right:` utilities (`automation-detail-sheet.tsx`, `campaign-log-sheet.tsx`, `bar-chart.tsx`, etc.) with RTL logical classes per Constitution II (contradicts)
- [X] T062 Add `status=new` filter to the «سرنخ‌های جدید» KPI query in `frontend/src/app/(dashboard)/dashboard/page.tsx`, add regression coverage, and update `FR-007` status accuracy in `demo-assets/04-dashboard-manager/README.md` per FR-007 (contradicts)
- [X] T063 Make `test_rotten_deals_capped_at_five` in `backend/tests/test_reporting_db.py` deterministic against pre-existing older dev DB deals so the full `-m db` pytest suite passes without failures per SC-008 (partial)
- [X] T064 [P] Render explicit Persian selected labels inside `<SelectValue>` on filter/form `Select` controls in `leads/page.tsx`, `pipeline/page.tsx`, `reporting/page.tsx`, `admin/users/page.tsx`, and `customers/page.tsx` per FR-020 (partial)
- [X] T065 [P] Align RBAC enforcement on `GET /api/v1/leads/export` (`backend/app/api/leads.py`) and `GET /api/v1/customers/export` (`backend/app/api/customers.py`) and `backend/tests/test_exports_endpoints.py` with `FR-046` API restriction for `sales_agent` per FR-046 (contradicts)
- [X] T066 [P] Align `dispatch_campaign_batch` recipient query for `email` campaigns in `backend/app/workers/tasks.py` with `_count_eligible_audience` so contacts without email are excluded consistently and `sent_count + failed_count` never exceeds `total_recipients` per FR-010 (partial)
- [X] T067 [P] Add `assigned_to_name?: string | null` to `LeadResponse` in `frontend/src/lib/types.ts` (removing `(lead as any)` casts in `leads/page.tsx`), add loading skeletons to KPI cards in `frontend/src/app/(dashboard)/reporting/page.tsx`, and render the `403` pending-approval notice via shadcn `<Alert>` in `frontend/src/app/(auth)/login/page.tsx` per ui-contracts.md (partial)
- [X] T068 [P] Move `approve_user` logic from `backend/app/api/auth.py` into `UserService` (applying `role` update only when `is_active=True`), add internal RBAC guard in `get_unassigned_leads` (`backend/app/ai/tools/leads.py`), and reconcile `GET /api/v1/reporting/kpi` vs `contracts/api-contracts.md` (`manager-kpis` / «سرنخ در گردش») per Constitution III (partial)
