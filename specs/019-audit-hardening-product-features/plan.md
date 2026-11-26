# Implementation Plan: Audit Hardening & Product Parity (019)

**Branch**: `019-audit-hardening-product-features` | **Date**: 2026-11-24 | **Spec**: [specs/019-audit-hardening-product-features/spec.md](spec.md)

**Input**: Feature specification from `specs/019-audit-hardening-product-features/spec.md` (consolidating Plans 034 - 044)

## Summary

این طرح فنی برنامه جامع اجرای ۱۱ بسته کاری سخت‌سازی کدبیس (برنامه‌های اجرایی ۰۳۴ تا ۰۴۴) را تدوین می‌کند. دامنه طرح شامل:
۱. ایزولاسیون و پایداری نشست‌های پس‌زمینه دستیار هوش مصنوعی و اعمال سخت‌گیرانه کنترل دسترسی ۳ سطحی (RBAC) روی تغییر مرحله معاملات و مرحله‌بندی کارت عملیات ساخت سرنخ.
۲. مدیریت یکپارچگی داده و خطای ۴۰۹ تعارض در بازیابی سطل زباله، رفع کدهای تکراری در مایگریشن اولیه، استانداردسازی زمانی UTC و ایجاد ایندکس عملکردی `0007_company_deleted_at_index.py`.
۳. هماهنگ‌سازی کلید کش بورد کانبان با فیلترهای فعال، پالایش آرایه‌های خطای سرور و تصحیح انحراف تقویم شمسی در رابط کاربری.
۴. ابطال توکن Bearer در خروج، پاکسازی حافظه کش کلاینت و محدودسازی احراز هویت کوئری‌پارامتر به جریان‌های SSE.
۵. توسعه فیچرهای ارزش‌آفرین بومی ایران: وب‌سرویس پترن‌های پیامک سریع (کاوه‌نگار و SMS.ir)، خروجی استریمینگ اکسل و CSV با UTF-8 BOM و ضد تزریق فرمول با مصرف حافظه $O(1)$، و زمان‌بندی تأخیری در سازنده اتومیشن.
۶. ادغام گیت آزمون ریشه (`npm run verify` شامل ۲۲۷+ تست بک‌اند و ۸۸ تست ویتست فرانت‌اند) و تفکیک دیتابیس تست‌ها.

---

## Technical Context

**Language/Version**: Python 3.11+ (Backend), TypeScript 5+ / Node.js 20+ (Frontend)

**Primary Dependencies**:
- Backend: `fastapi`, `sqlalchemy[asyncio] 2.0`, `alembic`, `pydantic v2`, `arq`, `redis`, `jdatetime`, `langchain`, `langgraph`
- Frontend: `next.js 16 (App Router)`, `shadcn/ui` (Radix primitives), `tailwindcss`, `lucide-react`, `@tanstack/react-query`, `zustand`

**Storage**:
- Relational: PostgreSQL 16 (Asyncpg driver, primary store)
- In-Memory / Cache: Redis (Rate limiting, OTP, token revocation denylist, ARQ worker queue)

**Testing**:
- Backend: `pytest` (async pytest, hermetic fixtures, mock harnesses, isolated `TEST_DATABASE_URL`)
- Frontend: `vitest` (88 tests), `npm run typecheck`, `npm run lint`

**Target Platform**: Responsive Web Application (Desktop workstations and mobile viewports)

**Project Type**: Full-stack web application (FastAPI backend + Next.js 16 frontend)

**Performance Goals**:
- استریمینگ خروجی اکسل/CSV با مصرف حافظه ثابت $O(1)$ و بدون لود کل دیتابیس در RAM.
- ارسال کد ورود پیامکی در کمتر از ۵ ثانیه از طریق پترن‌های خدماتی کاوه‌نگار / SMS.ir.
- زمان پاسخگویی P95 جابه‌جایی کارت کانبان زیر ۱۰۰ میلی‌ثانیه با آپدیت خوش‌بینانه.

**Constraints**:
- پایبندی ۱۰۰٪ به قانون اساسی پروژه (عدم استفاده از ایموجی، الزام استفاده از کامپوننت‌های shadcn و آیکون‌های لوسید).
- رعایت کامل اصل RBAC سه سطحی (`admin`, `sales_manager`, `sales_agent`).
- رعایت الگوی Ponytail (کمترین تغییر کد مؤثر، بهره‌گیری از کتابخانه‌های استاندارد و حذف فایل‌های منسوخ).

**Scale/Scope**:
- ۱۱ برنامه اجرایی مجزا (Plans 034 تا 044).
- پوشش کامل بیش از ۲۲۷ تست بک‌اند و ۸۸ تست کلاینت در گیت اعتبارسنجی ریشه.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Requirement | Assessment | Compliance Status |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All features specified and planned before coding | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created | **PASSED** |
| **II. Design System & Component Purity** | Zero raw HTML tags; zero emojis; mandatory shadcn/ui components; Vazirmatn font; RTL | All UI enhancements use shadcn/ui primitives (`Button`, `Dialog`, `DropdownMenu`), Lucide icons, and semantic Tailwind tokens | **PASSED** |
| **III. Backend Clean Architecture & Strict RBAC** | Strict 3-tier isolation (`admin`, `sales_manager`, `sales_agent`) | Service layer decomposition (`ActivityService`, `TrashService`), AI action confirmation routed through `deal_service.move_deal_stage` with user check | **PASSED** |
| **IV. Asynchronous Queueing** | Long operations offloaded to background workers | Delayed automation actions offloaded via ARQ Redis queue with `_defer_by` parameter | **PASSED** |
| **V. Agentic AI & Generative UI** | LangGraph orchestration, interactive UI widgets | Background session lifecycle isolated via `AsyncSessionLocal()`, `stage_create_lead` renders `TASK_ACTION_CARD` | **PASSED** |
| **VI. Ponytail Simplicity** | Minimal working diff, no dead boilerplate, platform standard first | Deletion of dead `tools.py`, reuse of native streaming response with generator, single-line error extraction | **PASSED** |

---

## Project Structure

### Documentation (this feature)

```text
specs/019-audit-hardening-product-features/
├── spec.md              # Feature specification & user requirements
├── plan.md              # Implementation plan (this file)
├── research.md          # Technical research & architectural decisions (Phase 0)
├── data-model.md        # Database schema, state models & lifecycle (Phase 1)
├── quickstart.md        # Verification and end-to-end testing guide (Phase 1)
├── contracts/           # API and Generative UI contracts (Phase 1)
│   └── api-contracts.md
├── checklists/
│   └── requirements.md  # Spec quality checklist (16/16 verified)
└── tasks.md             # Implementation tasks (/speckit-tasks output)
```

### Source Code Layout

```text
backend/
├── alembic/
│   └── versions/
│       ├── 0001_initial_schema.py           # Deduplicated downgrade()
│       └── 0007_company_deleted_at_index.py # New sequential migration
├── app/
│   ├── ai/
│   │   ├── graph.py                         # System prompt XML boundary tags
│   │   ├── tools/
│   │   │   ├── deals.py                     # Pipeline scoping
│   │   │   └── leads.py                     # stage_create_lead tool
│   │   └── (deleted tools.py)               # Dead file removal
│   ├── api/
│   │   ├── ai_agent.py                      # Delegated domain action confirmation & CREATE_LEAD
│   │   ├── auth.py                          # Bearer header token revocation
│   │   ├── automations.py                   # Delayed actions and email support
│   │   ├── customers.py                     # Streaming CSV/Excel export
│   │   ├── deps.py                          # Query token narrowing
│   │   ├── leads.py                         # Streaming CSV/Excel export
│   │   └── trash.py                         # 409 conflict handling on restore
│   ├── services/
│   │   ├── activity_service.py              # Extracted activity domain logic
│   │   ├── ai_chat_service.py               # AsyncSessionLocal() title generation
│   │   ├── deal_service.py                  # RBAC validated stage movements
│   │   ├── export_service.py                # Streaming generator with BOM & formula sanitization
│   │   ├── providers.py                     # Kavenegar VerifyLookup & SMS.ir SendVerify
│   │   ├── reporting_service.py             # jdatetime month calculations
│   │   └── trash_service.py                 # Extracted soft-delete & restore logic
│   └── workers/
│       ├── tasks.py                         # Delayed automation state re-check
│       └── worker.py                        # ARQ WorkerSettings
└── tests/                                   # Isolated test fixtures & new regression tests

frontend/
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── pipeline/page.tsx            # activeBoardKey optimistic query sync & deep links
│   │   │   ├── leads/page.tsx               # Connect export button with active filters
│   │   │   └── customers/page.tsx           # Connect export button with active filters
│   ├── components/
│   │   ├── automations/
│   │   │   └── automation-form-dialog.tsx   # Delay duration selector
│   │   ├── calendar/
│   │   │   └── shamsi-date-picker.tsx       # Jalali true month step navigation
│   │   └── generative-ui/
│   │       └── types.ts                     # Add CREATE_LEAD action type
│   └── lib/
│       ├── api.ts                           # Extended getApiErrorMessage helper
│       ├── auth-context.tsx                 # queryClient.clear() upon logout
│       ├── formatters.ts                    # Nominal currency formatting
│       └── use-list-query.ts                # Reset pagination on filter change
└── src/**/__tests__/                        # Vitest component & UX tests

package.json                                 # npm run verify running both backend & vitest frontend
docker-compose.yml                           # Worker command python -m arq with entrypoint bypass
README.md                                    # Next.js 16 & true test count documentation pass
```

---

## Complexity Tracking

No violations of project principles. All changes leverage existing framework capabilities, standard library primitives, and eliminate dead code.
