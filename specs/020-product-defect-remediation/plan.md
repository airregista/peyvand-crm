# Implementation Plan: رفع کامل ایرادهای محصول (۵۴ ایراد شناسایی‌شده از دموی جامع)

**Branch**: `020-product-defect-remediation` | **Date**: 2026-11-26 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/020-product-defect-remediation/spec.md`

## Summary

این طرح ۵۴ ایراد یکتای مستندشده در ۱۶ بخش `demo-assets/*/README.md` (در قالب `FR-001` تا `FR-051` با ادغام `FR-047` در `FR-044` در ۵ اولویت `P1` تا `P5`) را بدون نیاز به مایگریشن جدید دیتابیس و بدون افزودن وابستگی خارجی رفع می‌کند. رویکرد فنی شامل رفع شکست‌های بحرانی تایید کاربر و سهمیه و خروجی نمودارها و بازیابی شفاف نشست (`P1`)، اصلاح کوئری‌ها و داده‌های تایم‌لاین/شمارنده‌ها/سطل بازیافت/کمپین (`P2`)، بهبود تعاملات شیت/تقویم/فیلتر/دیپ‌لینک و استریم زنده (`P3`)، تکمیل دسترس‌پذیری و ماندگاری تم (`P4`)، و افزودن قابلیت‌های حذف/ایجاد/صفحه‌بندی/تاریخچه‌ی اتومیشن و فعال‌سازی مسیر ویجت عدم‌دسترسی هوش مصنوعی (`P5`) با کمترین تغییر ممکن (Ponytail) است.

## Technical Context

**Language/Version**: Python 3.11+ (Backend), TypeScript 5+ / Next.js `^16.4.6` / React `^19.0.0` (Frontend)
**Primary Dependencies**: FastAPI `>=0.111`, SQLAlchemy 2.0 Async, Pydantic v2, Redis / ARQ, LangChain + LangGraph; Next.js App Router, Tailwind CSS `^3.4.4`, shadcn/ui (`@radix-ui/react-*`), Lucide React (`lucide-react`), TanStack Query `^5.45.0`, Recharts `^3.11.0`
**Storage**: PostgreSQL (اسکیما و مدل‌های موجود شامل `SoftDeleteMixin`, `users.monthly_quota`, `automation_logs`, `customer_timelines` کفایت می‌کنند — بدون مایگریشن Alembic جدید) + Redis (Refresh denylist, Pub/Sub استریم گزارش و کمپین) + مرورگر `localStorage` (ماندگاری تم)
**Testing**: Pytest (`backend/tests/` — ۴۵ ماژول تست فعلی)، Vitest + React Testing Library + jsdom (`frontend/vitest.config.mts`)، `npm run typecheck`، `npm run lint`
**Target Platform**: Web application (دسکتاپ واکنش‌گرا + موبایل از ۳۶۰px تا ۴K، راست‌به‌چپ RTL با فونت Vazirmatn)
**Project Type**: Full-stack web application (`backend/` + `frontend/`)
**Performance Goals**: رندر فوری حالت بارگذاری (Skeleton بدون پرش داده‌ی صفر)، صفحه‌بندی سرور-ساید کاربران (۲۰ تایی) و لاگ کمپین (۵۰ تایی)، پیش‌نمایش آنی شمارنده‌ی کمپین و هشدار حجمی CSV بالای ۵٬۰۰۰ ردیف پیش از شروع دانلود
**Constraints**: حفظ کامل RBAC سه‌سطحی (`admin`, `sales_manager`, `sales_agent`)، پیام‌های خطای فارسی کاربر-محور، صفر تگ HTML خام، صفر ایموجی، بدون دستکاری داده‌ی واقعی محیط دمو (تست با رکوردهای `دمو-`)
**Scale/Scope**: پوشش کامل الزام‌های عملکردی (`FR-001` تا `FR-051`، با ادغام `FR-047` در `FR-044`) متناظر با ۵۹ ردیف گزارش در `demo-assets/01` تا `demo-assets/16` (۵۴ ایراد یکتا)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| اصل قانون اساسی | وضعیت پیش از طراحی | وضعیت پس از طراحی (Phase 1) | تطبیق در طراحی |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | PASS | PASS | مشخصات با ۱۰ شفاف‌سازی در [spec.md](./spec.md) قفل شد؛ `research.md`, `data-model.md`, `contracts/*`, `quickstart.md` پیش از کدنویسی تولید شدند. |
| **II. Frontend Purity & Design System** | PASS | PASS | صفر تگ HTML خام، صفر ایموجی، استفاده‌ی کامل از کامپوننت‌های `@/components/ui/` و آیکون‌های `lucide-react`، فونت Vazirmatn، جهت `rtl`، هم‌ترازی دسکتاپ و کشوی موبایل (`FR-033`) و رفع هم‌پوشانی موبایل. |
| **III. Backend Clean Architecture & Strict RBAC** | PASS | PASS | جداسازی Router → Service → Model/Schema در `auth.py`, `leads.py`, `customers.py`, `trash.py`, `automations.py`, `ai_agent.py`. اعمال RBAC برای حذف سرنخ (`FR-039`)، حذف تایم‌لاین مشتری (`FR-043`)، مخفی‌سازی کنترل‌های غیرمجاز `sales_agent` (`FR-046`) و تایید در سطح Dependency. |
| **IV. Mandatory Async Queueing** | PASS | PASS | صف ARQ موجود در `backend/app/workers/tasks.py` برای کمپین و اتومیشن دست‌نخورده و سازگار با ثبت لاگ اتومیشن (`FR-041`) و پالایش ایمیل (`FR-010`) حفظ می‌شود. |
| **V. Agentic AI & Generative UI** | PASS | PASS | فعال‌سازی مسیر رندر `ACCESS_RESTRICTED_CARD` بدون کاهش امنیت RBAC (`FR-045`) و نمایش ویجت‌ها در دید اولیه بدون ایموجی (`FR-021`). |
| **VI. Ponytail (Lazy Senior Dev)** | PASS | PASS | صفر مایگریشن جدید، صفر پکیج جدید، استفاده از `TrashService`, `PaginationFooter`, `AutomationLog` و اندپوینت سهمیه‌ی موجود `PUT /reporting/users/{user_id}/quota` به‌جای ساخت سرویس‌های موازی. |

## Project Structure

### Documentation (this feature)

```text
specs/020-product-defect-remediation/
├── spec.md                    # مشخصات به‌روزشده با ۱۰ شفاف‌سازی
├── plan.md                    # این فایل
├── research.md                # ممیزی ۵۴ ایراد دمو + تصمیم‌های فنی Phase 0
├── data-model.md              # مدل داده، قواعد اعتبارسنجی و انتقال وضعیت
├── quickstart.md              # سناریوهای تست و راستی‌آزمایی P1-P5
├── checklists/
│   └── requirements.md        # چک‌لیست کیفیت مشخصات (16/16)
└── contracts/
    ├── api-contracts.md       # قراردادهای REST و SSE بک‌اند
    └── ui-contracts.md        # قراردادهای کامپوننت‌ها، دسترسی‌پذیری و UX فرانت‌اند
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── ai/
│   │   ├── graph.py                 # action_node RBAC guard -> ACCESS_RESTRICTED_CARD (FR-045)
│   │   └── registry.py              # حفظ تعریف ابزار مدیریتی + گارد RBAC دفاع در عمق هنگام اجرا (FR-045)
│   ├── api/
│   │   ├── activities.py            # پارامتر فیلتر lead_id/customer_id/deal_id (FR-006)
│   │   ├── auth.py                  # رفع 500 تایید pending، صفحه‌بندی کاربران، ساخت/حذف کاربر (FR-001, FR-004, FR-013, FR-035..038)
│   │   ├── automations.py           # اندپوینت تاریخچه اجرای قانون (FR-041)
│   │   ├── campaigns.py             # پیش‌نمایش کانال ایمیل، قفل ویرایش ارسال‌شده، پیام حذف (FR-009, FR-010, FR-040)
│   │   ├── customers.py             # حذف رویداد دستی تایم‌لاین (FR-043)
│   │   ├── leads.py                 # حذف نرم سرنخ + نام کارشناس در پاسخ و ایمپورت CSV (FR-008, FR-039)
│   │   └── trash.py                 # پشتیبانی campaign + برگرداندن counts تفکیکی کل (FR-011, FR-028, FR-040)
│   ├── schemas/
│   │   ├── auth.py                  # افزودن role اختیاری به UserApprovalRequest و اسکیمای ساخت/صفحه‌بندی کاربر
│   │   └── automation.py            # اسکیمای خروجی AutomationLog
│   └── services/
│       ├── activity_service.py      # فیلتر lead_id در list_activities (FR-006)
│       ├── automation_service.py    # ثبت AutomationLog در execute_event (FR-041)
│       ├── csv_import.py            # اصلاح نگاشت منبع CSV (FR-008)
│       ├── customer_service.py      # منطق RBAC و حذف رویداد دستی تایم‌لاین (FR-043)
│       ├── lead_service.py          # soft_delete_lead و فیلتر/گارد تبدیل‌شده (FR-039)
│       ├── reporting_service.py     # شمارش دقیق سرنخ‌های جدید status==NEW (FR-007)
│       ├── trash_service.py         # شمارش کل تب‌ها، روز باقی‌مانده، افزودن campaign (FR-011, FR-028, FR-040)
│       └── user_service.py          # صفحه‌بندی، ساخت توسط مدیر، بررسی وابستگی پیش از حذف (FR-036..038)
├── app/workers/tasks.py             # ثبت AutomationLog برای executed/failed (FR-041)
└── tests/                           # تست‌های جدید و رگرسیون برای کل گروه P1-P5

frontend/
├── src/
│   ├── app/
│   │   ├── (auth)/login/page.tsx                # پاک‌سازی خطا در ویرایش شماره، پیام pending، بازگشت به ?next (FR-004, FR-012, FR-013)
│   │   └── (dashboard)/
│   │       ├── layout.tsx                       # ارسال ?next هنگام هدایت به ورود (FR-004)
│   │       ├── dashboard/page.tsx               # اسکلتون بارگذاری، دکمه‌ی + سریع جدید کارشناس، لینک #quota (FR-015, FR-018, FR-023, FR-031)
│   │       ├── reporting/page.tsx               # کنترل استریم زنده، رفع هشدار Recharts تب‌های مخفی (FR-003, FR-024, FR-048)
│   │       ├── leads/page.tsx                   # تایید تماس/تایید، حذف سرنخ، select منبع+badge، مخفی‌سازی برای کارشناس، هشدار CSV (FR-025, FR-026, FR-039, FR-044, FR-046)
│   │       ├── customers/page.tsx               # جستجوی سرورساید شرکت‌ها، دیالوگ خطای حذف شرکت، هشدار CSV، مخفی‌سازی کارشناس (FR-026, FR-027, FR-042, FR-046)
│   │       ├── pipeline/page.tsx                # باز کردن خودکار شیت با ?dealId و بازخوانی فیلتر پس از بازگشایی (FR-014, FR-022)
│   │       ├── calendar/page.tsx                # ناوبری ماه قبل/بعد + امروز، متن فیلتر، انجام شد در گرید (FR-019, FR-020, FR-051)
│   │       ├── campaigns/page.tsx               # پیش‌نمایش کانال، حذف ارسال‌شده، متن راهنمای غیرفعال، پیام نرم‌حذف (FR-009, FR-010, FR-029, FR-040)
│   │       ├── automations/page.tsx             # aria-label دکمه‌های آیکونی (FR-030)
│   │       ├── trash/page.tsx                   # تب کمپین، شمارنده‌ی سرور، تاریخ حذف و روز باقی‌مانده (FR-011, FR-028, FR-040)
│   │       ├── admin/users/page.tsx             # پنل pending، افزودن کاربر، حذف کاربر، صفحه‌بندی (FR-001, FR-035..038)
│   │       └── admin/settings/page.tsx          # لنگر #quota و نمایش خطای ولیدیشن (FR-005, FR-018)
│   ├── components/
│   │   ├── analytics/edit-user-quota-dialog.tsx # اتصال به PUT /reporting/users/{id}/quota و نمایش خطا (FR-002, FR-005)
│   │   ├── assistant/ai-assistant-drawer.tsx    # aria-label، دید اولیه‌ی ویجت و عدم هم‌پوشانی موبایل (FR-021, FR-030)
│   │   ├── automations/                         # AutomationDetailSheet تاریخچه‌ی اجرا + AutomationFormDialog پاکسازی شرط (FR-041, FR-050)
│   │   ├── campaigns/campaign-log-sheet.tsx     # صفحه‌بندی ۵۰تایی لاگ کمپین (FR-049)
│   │   ├── charts/                              # ChartCard + getSvgElement یکپارچه برای PNG/SVG/Print در همه‌ی نمودارها + مشاهده همه (FR-003, FR-017, FR-024)
│   │   ├── customers/customer-profile-sheet.tsx # حذف رویداد دستی تایم‌لاین با تایید (FR-043)
│   │   ├── deals/deal-sheet.tsx                 # اسکرول عمودی کامل شیت معامله (FR-016)
│   │   ├── layout/shell.tsx & notification-bell.tsx # ماندگاری تم، AI+تم در کشوی موبایل، overscroll-contain (FR-032..034)
│   │   └── settings/company-settings-card.tsx   # رفع کد مرده‌ی ولیدیشن + anchor #quota (FR-005, FR-018)
│   ├── hooks/use-reporting-stream.ts            # وضعیت اتصال و کنترل pause/resume استریم زنده (FR-048)
│   └── lib/
│       ├── api.ts & auth-context.tsx            # رفرش توکن شفاف و حفظ ?next (FR-004)
│       └── chart-export.ts                      # خروجی دقیق PNG/SVG از گراف نمودار (FR-003)
└── tests / __tests__/                           # تست‌های Vitest به‌همراه typecheck و lint

demo-assets/*/README.md                          # افزودن ستون «وضعیت پس از رفع» پس از تایید (SC-002)
```

**Structure Decision**: ساختار دو پروژه‌ی موجود (`backend/` با FastAPI + SQLAlchemy Async و `frontend/` با Next.js App Router + shadcn/ui) بدون تغییر معماری پایه حفظ می‌شود؛ همه‌ی تغییرات در ماژول‌ها، سرویس‌ها و کامپوننت‌های فعلی به شکل حداقل تغییر انجام می‌گیرند.

## Execution Phases

- **فاز ۱ (P1 — رفع شکست‌های بحرانی و پایه):** اصلاح `UserApprovalRequest`/`approve` (`FR-001`)، اصلاح مسیر و خطایاب `EditUserQuotaDialog` (`FR-002`, `FR-005`)، بازبینی `ChartCard` و `chart-export.ts` برای خروجی واقعی PNG/SVG در همه‌ی نمودارها (`FR-003`)، و تکمیل جریان refresh + `?next=` (`FR-004`).
- **فاز ۲ (P2 — باگ‌های داده، شمارنده‌ها و منطق):** فیلتر `lead_id` در `activities` (`FR-006`)، شمارش دقیق `LeadStatus.NEW` (`FR-007`)، نگاشت منبع و نام کارشناس در CSV سرنخ (`FR-008`)، افزودن کمپین و `counts` کل به `TrashService` (`FR-009`, `FR-011`)، فیلتر کانال ایمیل در `preview-count` (`FR-010`)، اصلاح پیام‌های ثبت‌نام/شماره (`FR-012`, `FR-013`)، بازخوانی بورد معامله و تراز کلیک `+ سریع جدید` (`FR-014`, `FR-015`).
- **فاز ۳ (P3 — UX و همسانی):** اسکرول شیت معامله (`FR-016`)، دیالوگ «مشاهده همه» (`FR-017`)، لنگر `#quota` (`FR-018`)، ناوبری تقویم و برچسب فیلتر و انجام‌شده در گرید (`FR-019`, `FR-020`, `FR-051`)، دید اولیه‌ی ویجت AI و دیپ‌لینک معامله (`FR-021`, `FR-022`)، اسکلتون داشبورد و دکمه‌ی چاپ همسان (`FR-023`, `FR-024`)، تایید سرنخ و هشدار CSV بزرگ و دیالوگ خطای شرکت و تاریخچه سطل و راهنمای کمپین و لاگ ۵۰تایی و پاکسازی شرط اتومیشن (`FR-025`–`FR-029`, `FR-049`, `FR-050`).
- **فاز ۴ (P4 — دسترس‌پذیری و پوسته):** برچسب‌های فارسی دکمه‌ها (`FR-030`)، کیبوردپذیری `+ سریع جدید` (`FR-031`)، ماندگاری تم و کشوی موبایل و `overscroll-contain` اعلان‌ها (`FR-032`–`FR-034`).
- **فاز ۵ (P5 — تکمیل فیچرها و گیت نهایی):** پنل pending، ساخت/حذف/صفحه‌بندی کاربران (`FR-035`–`FR-038`)، نرم‌حذف سرنخ و حذف کمپین ارسال‌شده (`FR-039`, `FR-040`)، لاگ اجرای اتومیشن (`FR-041`)، جستجوی شرکت‌ها و حذف رویداد دستی تایم‌لاین (`FR-042`, `FR-043`)، فیلتر منبع سرنخ و مخفی‌سازی دکمه‌های کارشناس (`FR-044`, `FR-046`)، مسیر رندر ویجت عدم‌دسترسی AI (`FR-045`)، کنترل استریم زنده (`FR-048`)، و به‌روزرسانی ۱۶ فایل `demo-assets/*/README.md` (`SC-002`).

## Complexity Tracking

> هیچ نقض یا پیچیدگی اضافه‌ای نسبت به Constitution وجود ندارد؛ تمامی گیت‌ها PASS هستند.
