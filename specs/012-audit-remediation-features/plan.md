# Implementation Plan: رفع کامل یافته‌های ممیزی مرورگری و فیچرهای پیشنهادی (Audit Remediation & Features)

**Branch**: `012-audit-remediation-features` | **Date**: 2026-11-22 | **Spec**: [spec.md](file:///E:/AI%20bootcamp/PR/6/specs/012-audit-remediation-features/spec.md)

**Input**: Feature specification from `specs/012-audit-remediation-features/spec.md`

---

## Summary

این پلن پیاده‌سازی، کلیه ۴۵ باگ احصاشده در ممیزی مرورگری (شامل باگ امنیتی تبدیل سرنخ، معاملات Won/Lost در بورد، فقدان حذف معامله، دکمه مرده شرکت، فرم‌های sticky، وضعیت مرده کمپین، و نشت منوی RBAC) و حدود ۵۰ پیشنهاد بهبود تجربه کاربری و فیچرهای تکمیلی را در ۶ موج با اولویت‌های P1 تا P3 سازماندهی و حل می‌کند.
رویکرد فنی مبتنی بر فلسفه Ponytail (ساده‌ترین و کوتاه‌ترین تغییر کارا)، تفکیک شفاف لایه‌ها (FastAPI Routers/Services/Models و Next.js 16/App Router/shadcn)، معماری SSE برای به‌روزرسانی زنده کمپین، گاردهای وابستگی دیتابیسی (عدم حذف معامله با فعالیت فعال و عدم حذف شرکت با مخاطب فعال)، و الزام صریح به **تست مرورگریِ هر مورد بلافاصله پس از پیاده‌سازی** است.

---

## Technical Context

**Language/Version**: Python 3.11+ (Backend), TypeScript / Node 20+ (Frontend)  
**Primary Dependencies**:
- Backend: FastAPI, Pydantic v2, SQLAlchemy 2.0 (Asyncpg), Alembic, Redis (Redis-py / ARQ), Pytest
- Frontend: Next.js 14+/16 (App Router), Tailwind CSS, shadcn/ui, TanStack Query v5, Lucide Icons, Vazirmatn font  
**Storage**: PostgreSQL 16 (Relational Database with JSONB, UUID, Partial Indexes), Redis 7 (OTP, Rate-Limiting, Caching, SSE/Queue Broker)  
**Testing**: Pytest (Backend API & RBAC tests), Playwright / Browser tools (Mandatory post-story verification), TypeScript `tsc --noEmit` & ESLint (Frontend gates)  
**Target Platform**: Web Browsers (Chrome, Firefox, Safari, Edge) across Desktop (dense multi-column) and Mobile viewports (360px - 4K), RTL layout native  
**Project Type**: Web Application (FastAPI backend + Next.js frontend)  
**Performance Goals**:
- پاسخگویی اندپوینت‌های فیلترشده و بورد: p95 < 150ms
- تأخیر به‌روزرسانی زنده وضعیت کمپین از طریق SSE: < 2 ثانیه
- بدون reload صفحه در تغییرات وضعیت و انتقال مراحل  
**Constraints**:
- عدم استفاده از کتابخانه‌های خارجی سنگین غیرضروری
- حفظ کامل اعتبارسنجی فارسی در مرزهای ورودی (`noValidate` + بازخورد فارسی)
- بدون حذف داده‌های تاریخی؛ استفاده یکپارچه از `SoftDeleteMixin` و سطل بازیافت ۳۰ روزه  
**Scale/Scope**:
- ۶ استوری کاربردی (User Stories US1 to US6)
- ۴۵ باگ بسته شده + ماژول‌های کامل مدیریت کاربران ادمین و CRUD شرکت‌ها
- پایگاه داده شامل ده‌ها هزار رکورد مخاطب و معامله با صفحه‌بندی پایدار

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-evaluated post-design.*

| Principle | Requirement | Plan Alignment & Status | Gate |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All features specified and planned before code | Spec, Research, Data Model, Contracts, and Quickstart completely generated in `specs/012-audit-remediation-features/`. | **PASS** |
| **II. Frontend Architectural Purity & Design System** | shadcn/ui reusability, zero hardcoded styling, Vazirmatn font exclusive, RTL native, Full Desktop & Mobile parity | All new dialogs, sheets, cards and forms use shadcn/ui primitives (`@/components/ui`), semantic design tokens, `font-vazirmatn`, native RTL classes (`start`, `end`, `ms-`, `me-`), and tested at 390px mobile and desktop. | **PASS** |
| **III. Backend Architecture & Strict RBAC** | FastAPI Clean Architecture (Routers → Services → Models), JWT/OTP, Strict 3-Tier RBAC (`admin`, `sales_manager`, `sales_agent`) | Enforced lead convert ownership check in service layer; UI navigation items filtered strictly by role; admin user management endpoint protected by `require_role([UserRole.ADMIN])`. Inactive user login blocked at OTP verify and refresh token. | **PASS** |
| **IV. Mandatory Asynchronous Queueing** | Bulk campaigns & automations offloaded to Redis/ARQ queue | Campaign dispatch retained on ARQ worker; live status updates delivered via lightweight SSE stream (`EventSource`). | **PASS** |
| **V. Agentic AI & Generative UI** | LangGraph & Generative UI widgets | Core CRM entities remain fully compatible with LangGraph tools and generative widgets. | **PASS** |
| **VI. Ponytail Implementation Philosophy** | Minimal code, standard library first, shortest working solution, no speculative abstractions | Native SSE endpoint without socket bloat; reusing existing `SoftDeleteMixin` and trash architecture; reusing existing `Customer` and `Company` relationships; zero new external libraries added. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/012-audit-remediation-features/
├── spec.md              # Feature specification & user stories
├── plan.md              # This implementation plan
├── research.md          # Phase 0: Decisions, rationale, alternatives
├── data-model.md        # Phase 1: Entity specs, schemas, state transitions
├── quickstart.md        # Phase 1: Runnable verification guide
└── contracts/           # Phase 1: Interface contracts
    ├── leads-api.md
    ├── deals-api.md
    ├── companies-api.md
    ├── campaigns-sse-api.md
    ├── users-admin-api.md
    ├── activities-api.md
    └── reporting-api.md
```

### Source Code (repository root layout)

```text
backend/
├── app/
│   ├── api/
│   │   ├── auth.py              # Extended: GET /users, PATCH /users/{id} delegating to user_service
│   │   ├── deals.py             # Extended: DELETE /{deal_id}, board status/owner filters
│   │   ├── leads.py             # Extended: convert ownership check, reject with reason
│   │   ├── customers.py         # Extended: PATCH/DELETE /companies, dependency checks
│   │   ├── campaigns.py         # Extended: SSE stream, draft edit/dup/del, recipient logs
│   │   ├── activities.py        # Verified: full PATCH/DELETE, entity links, time format
│   │   ├── reporting.py         # Extended: date range query params, CSV export
│   │   └── trash.py             # Extended: deal & company slicing and restore
│   ├── models/
│   │   ├── deal.py              # Deal status, rotting, soft-delete
│   │   ├── customer.py          # Company, Customer relationships
│   │   ├── campaign.py          # Campaign, CampaignLog, failed_count
│   │   └── user.py              # User roles and active state
│   └── services/
│       ├── user_service.py      # Admin user listing, role assignment & active toggle (Principle III)
│       ├── lead_service.py      # Lead convert RBAC guard
│       ├── deal_service.py      # Soft-delete deal, active activity guard, board metrics
│       ├── customer_service.py  # Company CRUD, contact dependency guard
│       └── reporting_service.py # Unified pipeline calculation, date range filtering
└── tests/
    ├── test_leads.py            # RBAC convert tests
    ├── test_deals.py            # Deal delete & won/lost board tests
    ├── test_companies.py        # Company CRUD & contact guard tests
    ├── test_campaigns.py        # Campaign SSE & draft CRUD tests
    └── test_admin_users.py      # Admin user management & inactive block tests

frontend/
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/page.tsx   # Unified pipeline value display
│   │   │   ├── pipeline/page.tsx    # Kanban won/lost filter, drag guards, delete dialog
│   │   │   ├── leads/page.tsx       # Lead detail sheet, notes editing, reject with reason
│   │   │   ├── customers/page.tsx   # Mounted CompanyDialog, company CRUD & selector
│   │   │   ├── calendar/page.tsx    # Activity edit/delete, time display, entity picker
│   │   │   ├── campaigns/page.tsx   # SSE live status, error count, draft CRUD, log sheet
│   │   │   ├── reporting/page.tsx   # Date range filter, CSV export, print, chart
│   │   │   ├── trash/page.tsx       # Entity filter tabs (Customer, Company, Deal)
│   │   │   └── admin/users/page.tsx # Admin user management table and toggle
│   │   └── (auth)/login/page.tsx    # Numeric OTP inputmode, autocomplete, noValidate
│   ├── components/
│   │   ├── layout/
│   │   │   └── app-sidebar.tsx      # Role-based navigation filtering
│   │   ├── deals/
│   │   │   ├── deal-card.tsx        # Rotting badge, owner, close date, won/lost style
│   │   │   └── deal-detail-sheet.tsx# Delete deal action & confirm dialog
│   │   ├── customers/
│   │   │   ├── company-dialog.tsx   # Mounted create/edit company dialog
│   │   │   └── customer-dialog.tsx  # Form reset, noValidate, company selector
│   │   ├── leads/
│   │   │   └── lead-detail-sheet.tsx# Lead notes editor & reject dialog
│   │   └── ui/                      # shadcn/ui accessible components with aria-live
│   └── lib/
│       ├── api.ts                   # Unified 409 conflict handling & SSE helper
│       └── formatters.ts            # Persian digits, currency, and date formatters
```

**Structure Decision**:
معماری دوگانه وب استاندارد موجود (`backend/` با FastAPI Clean Architecture و `frontend/` با Next.js App Router) بدون نیاز به افزودن لایه‌های واسط یا فریمورک‌های جدید حفظ و تقویت می‌شود.

---

## Complexity Tracking

> تمام اصول قانون اساسی و دستورالعمل‌های پروژه بدون هیچ تخلف یا انحرافی پاس شده‌اند.

| نیازمندی | راهکار انتخابی (ساده‌ترین راه‌حل کارا) | گزینه پیچیده‌تر رد شده |
|---|---|---|
| به‌روزرسانی زنده کمپین | SSE استاندارد HTTP با `StreamingResponse` | WebSockets دوطرفه با پروتکل پیچیده Handshake |
| حفاظت از داده در حذف معامله | بررسی شرطی فعالیت‌های فعال در سرویس با خطای ۴۰۹ | ماشین حالت توزیع‌شده با قفل‌های پیچیده دیتابیس |
| تفکیک معاملات Won/Lost | فیلتر کوئری در بورد و استایل‌دهی شرطی به کارت | ایجاد پایپ‌لاین‌های مجزا یا جداول مستقل برای آرشیو |
| مدیریت کاربران ادمین | الحاق اندپوینت‌های ادمین به ماژول `auth` با منطق ایزوله در `user_service` (رعایت اصل III) و جدول تک‌صفحه‌ای | سرویس مستقل IAM با میکروسرویس جداگانه |

---

## Execution Phases

1. **موج ۱ (User Story 1 - P1)**: امنیت و صحت پایپ‌لاین فروش (چک مالکیت تبدیل سرنخ، تفکیک معاملات Won/Lost در بورد، غیرفعال‌سازی درگ باخته، دیالوگ تایید Won، حذف نرم معامله با گارد فعالیت، یکسان‌سازی ارزش پایپ‌لاین). تست مرورگری و ثبت اسکرین‌شات.
2. **موج ۲ (User Story 2 - P1)**: کامل بودن CRUD و شفافیت خطاها (رندر دیالوگ شرکت جدید، CRUD شرکت و گارد مخاطب، ریست فرم‌ها، اعتبارسنجی فارسی با `noValidate`، استانداردسازی ۴۰۹، SSE وضعیت زنده کمپین و نمایش ناموفق‌ها، CRUD پیش‌نویس کمپین). تست مرورگری و ثبت اسکرین‌شات.
3. **موج ۳ (User Story 3 - P2)**: کنترل دسترسی در UI و مدیریت کاربران ادمین (فیلتر آیتم‌های سایدبار بر اساس نقش، صفحه ۴۰۳ یکدست، صفحه و اندپوینت‌های مدیریت کاربران ادمین، مسدودسازی ورود کاربر غیرفعال). تست مرورگری و ثبت اسکرین‌شات.
4. **موج ۴ (User Story 4 - P2)**: صفحات جزئیات و زمینه غنی‌تر رکوردها (شیت جزئیات سرنخ با ویرایش یادداشت و رد با دلیل، ویرایش/حذف فعالیت در تقویم، نمایش ساعت و اتصال موجودیت، متادیتای کارت معامله و فیلتر مالک). تست مرورگری و ثبت اسکرین‌شات.
5. **موج ۵ (User Story 5 - P3)**: گزارشات قابل فیلتر و خروجی‌گیر (فیلتر بازه تاریخ در KPI و رتبه‌بندی، خروجی CSV، چاپ، نمودار روند، جداکننده هزارگان). تست مرورگری و ثبت اسکرین‌شات.
6. **موج ۶ (User Story 6 - P3)**: کیفیت UI/UX و دسترس‌پذیری (صفات `role="alert"` و `aria-live` روی بنرهای خطا، صفت `aria-current="page"` روی منوی فعال، کنتراست AA، بهینه‌سازی فرم لاگین/OTP موبایل با ارقام فارسی، هایلایت مقصد درگ و بهبود اسکرول افقی RTL بورد). تست مرورگری نهایی و گزارش تجمیعی.
