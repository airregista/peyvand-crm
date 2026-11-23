# Implementation Plan: Role-Based Analytics & Interactive Visual Charts

**Branch**: `013-role-analytics-charts` | **Date**: 2026-11-23 | **Spec**: [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/013-role-analytics-charts/spec.md)

**Input**: Feature specification from `/specs/013-role-analytics-charts/spec.md`

---

## Summary

پیاده‌سازی مجموعه جامع نمودارها و اشکال تحلیلی بصری تعاملی (شامل قیف فروش، سلامت و فرسودگی کاریز، دونات دلایل باخت، میله‌ای مقایسه‌ای عملکرد تیم، و گیج پیشرفت تارگت شخصی) متناسب با موقعیت‌های ۳گانه سازمانی (مدیر فروش، کارشناس فروش، و مدیر سیستم) در داشبورد اصلی، مرکز گزارشات و نوارهای خلاصه درون‌صفحه‌ای. این سیستم از کامپوننت‌های وکتوری بومی SVG (بدون وابستگی سنگین خارجی، منطبق بر فلسفه Ponytail و React 19)، جریان زنده رویدادمحور SSE بر بستر Redis Pub/Sub، و جداسازی کامل امنیتی RBAC بهره می‌برد.

---

## Technical Context

**Language/Version**: Python 3.11+ (FastAPI), TypeScript 5.4+ (Next.js 16 / React 19)

**Primary Dependencies**:
- Backend: FastAPI, SQLAlchemy 2.0 Async, Pydantic v2, Alembic, Redis (aioredis).
- Frontend: Next.js 16 (App Router), React 19, Tailwind CSS, shadcn/ui, TanStack Query, Lucide React.

**Storage**:
- PostgreSQL (جداول `users`, `deals`, `leads`, `activities`, `pipeline_stages`, `system_settings`).
- Redis (کش ۶۰ ثانیه‌ای گزارشات با کلیدهای `reporting:*`، کش تنظیمات با `system_settings:*` و کانال Pub/Sub رویداد زنده `reporting:events`).

**Testing**:
- Backend: Pytest (`backend/tests/test_reporting_analytics.py`, `backend/tests/test_system_settings.py`).
- Frontend: Vitest + React Testing Library (`frontend/src/components/charts/__tests__/`).

**Target Platform**: مرورگرهای مدرن دسکتاپ و موبایل (واکنش‌گرایی کامل از ۳۶۰px تا ۴K)، سرور لینوکس/داکر.

**Project Type**: سامانه جامع وب CRM سازمانی (Web Application: Frontend + Backend).

**Performance Goals**:
- سطح ۱ (محاسبات وکتوری): محاسبه هندسی و ریاضی مسیرهای SVG در کلاینت در کمتر از ۱۰ میلی‌ثانیه.
- سطح ۲ (رندر DOM فرانت‌اند): رندر اولیه کامپوننت فرانت‌اند در DOM در کمتر از ۲۰۰ میلی‌ثانیه بدون Layout Shift (شاخص CLS = 0) با انیمیشن‌های CSS حداکثر ۲۵۰ میلی‌ثانیه (`duration-250`).
- سطح ۳ (پاسخ شبکه و کش): پاسخ‌دهی اندپوینت‌های تحلیلی با کش Redis در کمتر از ۵۰ میلی‌ثانیه و کل چرخه واکشی تا نمایش نهایی زیر ۵۰۰ میلی‌ثانیه.
- تأخیر انتشار رویداد زنده SSE زیر ۲۰۰ میلی‌ثانیه.

**Constraints**:
- اصل ۲ قانون اساسی: ممنوعیت مطلق تگ‌های خام HTML؛ استفاده انحصاری از مؤلفه‌های shadcn/ui در ساختار کارت‌ها، تب‌ها و جداول.
- اصل ۳ قانون اساسی: کنترل دسترسی سه‌سطحی (RBAC) بدون افشای اطلاعات محرمانه مالی شرکت به کارشناسان فروش.
- اصل ۶ قانون اساسی: رویکرد مینیمال و کمینه کد (Ponytail)؛ کامپوننت‌های SVG بومی و سبک به جای پکیج‌های حجیم چارتینگ شخص ثالث.
- تایپوگرافی یکپارچه فونت وزیرمتن و اعداد فارسی (`ss01`) در تمامی برچسب‌ها، محورها و Tooltipها.

**Scale/Scope**:
- ۳ موقعیت سازمانی (Admin, Sales Manager, Sales Agent).
- ۵ شکل اصلی نمودار بصری (Funnel, Donut, Area Trend, Bar, Radial Gauge).
- ۸ اندپوینت تحلیلی جدید (شامل قیف، فرسودگی کاریز، عملکرد تیم، تارگت شخصی، تفکیک فعالیت‌ها، دلایل باخت، منابع سرنخ، داشبورد کلان ادمین)، ۱ اندپوینت اختصاصی بروزرسانی سهمیه کاربر، ۱ اندپوینت استریم زنده SSE و ۲ اندپوینت تنظیمات سیستمی (مجموعاً ۱۲ اندپوینت).
- ۱ مایگریشن دیتابیس جامع برای فیلد سهمیه ماهانه و جدول `system_settings`.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| اصل قانون اساسی | وضعیت | انطباق و استدلال معماری |
|---|---|---|
| **I. Spec-Driven & Docs-First** | ✅ PASS | سند مشخصات (`spec.md`)، تحقیق فنی (`research.md`)، مدل داده (`data-model.md`)، قراردادها (`contracts/`) و راهنما (`quickstart.md`) تدوین شده است. |
| **II. Frontend Purity & Zero Raw HTML** | ✅ PASS | کلیه کارت‌های نمودار، نوارها، تب‌ها و صفحات منحصراً از کامپوننت‌های shadcn/ui (`Card`, `Badge`, `Button`, `Tabs`, `Table`, `Select`) و توکن‌های متغیر CSS استفاده می‌کنند؛ تگ خام HTML وجود ندارد. |
| **III. Strict 3-Tier RBAC** | ✅ PASS | اندپوینت‌های قیف، لیدربورد و دلایل باخت منحصراً با وابستگی `require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])` محافظت می‌شوند؛ کارشناس فروش تنها به سهمیه و رکوردهای تخصیص‌یافته به خود دسترسی دارد. |
| **IV. Mandatory Asynchronous Queueing** | ✅ PASS | انتشار رویداد زنده نمودارها از طریق کانال بدون مسدودسازی Redis Pub/Sub انجام می‌شود و هیچ بار پردازشی سنگینی به رشته اصلی وب تحمیل نمی‌کند. |
| **V. Agentic AI & Generative UI** | ✅ PASS | کامپوننت‌های نموداری توسعه‌یافته قابلیت میزبانی در ویجت‌های Generative UI چت‌بات CRM را به صورت مستقیم و بدون تگ خام دارا هستند. |
| **VI. Ponytail Philosophy** | ✅ PASS | پرهیز کامل از اضافه کردن پکیج‌های چارتینگ حجیم؛ پیاده‌سازی از طریق وکتورهای تمیز و بهینه SVG استاندارد پلتفرم وب با بالاترین سرعت و کمترین حجم کد. |

---

## Project Structure

### Documentation (this feature)

```text
specs/013-role-analytics-charts/
├── spec.md              # مشخصات و نیازمندی‌های شفاف‌شده ویژگی
├── plan.md              # برنامه اجرایی و معماری فنی
├── research.md          # فاز ۰: تصمیمات تکنولوژی و استراتژی رندرینگ
├── data-model.md        # فاز ۱: مدل‌های داده و اسکیمای پایگاه‌داده
├── quickstart.md        # فاز ۱: راهنمای آزمون و اعتبارسنجی مستقل
├── contracts/           # فاز ۱: قرارداد اندپوینت‌های تحلیلی و رویدادها
│   └── reporting-api.md
└── checklists/
    └── requirements.md  # چک‌لیست کیفیت و اعتبارسنجی مشخصات
```

### Source Code (repository root)

```text
backend/
├── alembic/versions/
│   └── 0005_user_monthly_quota_and_system_settings.py  # مایگریشن افزودن monthly_quota و جدول system_settings
├── app/
│   ├── models/
│   │   ├── user.py                                     # افزودن فیلد monthly_quota
│   │   └── system_setting.py                           # مدل جدول تنظیمات سراسری سیستم (system_settings)
│   ├── schemas/
│   │   ├── reporting.py                                # اسکیمای Funnel, Rotting, LostReasons, PersonalTarget, AdminExecutive, TeamPerformance, UserQuota
│   │   ├── auth.py                                     # اسکیمای عمومی کاربر (ویرایش مشخصات توسط ادمین)
│   │   └── system_setting.py                           # اسکیمای SystemSettingResponse و SystemSettingUpdateRequest
│   ├── services/
│   │   ├── reporting_service.py                        # منطق محاسبات تحلیلی، قیف، سلامت کاریز، عملکرد تیم، ابطال کش و خواندن سهمیه پایه
│   │   ├── system_setting_service.py                   # سرویس مدیریت و کشینگ تنظیمات سراسری سیستم در Redis و انتشار به reporting:events
│   │   ├── deal_service.py                             # انتشار رویداد reporting_updated به Redis Pub/Sub
│   │   ├── activity_service.py                         # انتشار رویداد reporting_updated هنگام ثبت فعالیت
│   │   └── lead_service.py                             # انتشار رویداد reporting_updated هنگام تغییرات سرنخ‌ها
│   └── api/
│       ├── reporting.py                                # اندپوینت‌های تحلیلی جدید + جریان زنده SSE + روت اختصاصی سهمیه کاربر
│       ├── system_settings.py                          # اندپوینت‌های GET/PUT تنظیمات سیستم (/api/v1/admin/settings)
│       └── auth.py                                     # اندپوینت به‌روزرسانی مشخصات کاربر (منحصراً ادمین)
└── tests/
    ├── test_reporting_analytics.py                     # تست‌های تحلیلی بک‌اند و آزمون اعتبارسنجی RBAC
    └── test_system_settings.py                         # تست‌های سرویس و اندپوینت تنظیمات سیستمی

frontend/
├── src/
│   ├── components/
│   │   ├── charts/                                     # مؤلفه‌های بصری ماژولار و بومی SVG
│   │   │   ├── funnel-chart.tsx                        # نمودار قیف فروش کاریز با محاسبه درصد گذر/ریزش
│   │   │   ├── donut-chart.tsx                         # نمودار دونات برای سهم منابع، دلایل باخت و سبد کارشناس
│   │   │   ├── trend-area-chart.tsx                    # نمودار خطی و سطحی روند فروش با Tooltip فارسی
│   │   │   ├── bar-chart.tsx                           # نمودار میله‌ای مقایسه‌ای و انباشته عملکرد کارشناسان
│   │   │   ├── gauge-chart.tsx                         # گیج دایره‌ای پیشرفت هدف فروش ماهانه فردی
│   │   │   ├── edit-user-quota-modal.tsx               # دیالوگ/مدال اشتراکی ویرایش سهمیه کارشناس (برای مدیر فروش در گزارشات/داشبورد و ادمین)
│   │   │   └── chart-card.tsx                          # کارت نگه‌دارنده shadcn با هدر، فیلتر و دکمه دانلود تصویر
│   │   └── settings/                                   # فرم تنظیمات سراسری سیستم
│   │       └── company-settings-card.tsx               # ویجت تنظیم سهمیه پیش‌فرض فروش شرکت
│   ├── lib/
│   │   └── chart-export.ts                             # یوتیلیتی ذخیره و دانلود فایل SVG/PNG از المان‌های نمودار (با تعبیه اینلاین فونت وزیرمتن در خروجی SVG)
│   ├── hooks/
│   │   └── use-reporting-stream.ts                     # هوک اتصال به جریان SSE و بازخوانی نرم کوئری‌ها
│   └── app/
│       └── (dashboard)/
│           ├── dashboard/
│           │   └── page.tsx                            # داشبورد نقش‌محور با ویجت‌های قیف، گیج هدف، و روند (با قابلیت فراخوانی ویرایش سهمیه برای مدیر فروش)
│           ├── reporting/
│           │   └── page.tsx                            # مرکز گزارشات با تب‌های کاریز، عملکرد تیم و منابع (شامل ویرایش سهمیه کارشناسان در جدول عملکرد تیم توسط مدیر)
│           ├── pipeline/
│           │   └── components/
│           │       └── pipeline-metrics-bar.tsx        # نوار تحلیلی فشرده بالای کانبان (مصرف داده از Props صفحه و کش کاریز جهت جلوگیری از ۴۰۳ کارشناس)
│           ├── leads/
│           │   └── components/
│           │       └── leads-metrics-bar.tsx           # نوار آماری فشرده بالای جدول سرنخ‌ها (محاسبه از کش صفحه و داده‌های لودشده)
│           └── admin/
│               ├── users/
│               │   └── page.tsx                        # تنظیم سهمیه ماهانه اختصاصی هر کارشناس در ویرایش کاربر توسط مدیر سیستم
│               └── settings/
│                   └── page.tsx                        # صفحه تنظیمات عمومی سیستم (تنظیم سهمیه پیش‌فرض شرکت)
```

**Structure Decision**: انتخاب معماری اپلیکیشن وب دوپروژه‌ای موجود (`frontend` و `backend`). کلیه کامپوننت‌های فرانت‌اند در ساختار پوشه‌ای استاندارد سازگار با Next.js 16 و مؤلفه‌های بک‌اند بر پایه ساختار تمیز سرویس‌ها و روت‌های FastAPI پیاده‌سازی می‌شوند.

---

## Complexity Tracking

*هیچ تخطی یا پیچیدگی توجیه‌نشده‌ای در انطباق با قانون اساسی و اصول سیستم وجود ندارد.*

| مورد | ضرورت | گزینه ساده‌تر رد شده به دلیل |
|---|---|---|
| کامپوننت‌های اختصاصی SVG | رندر سریع، انطباق با React 19، فونت وزیرمتن و تم‌های CSS | کتابخانه‌های چارتینگ شخص ثالث به دلیل ریسک تداخل نسخه با React 19 و حجم بالای باندل رد شدند. |
| جریان زنده رویدادمحور SSE | به‌روزرسانی آنی نمودارها طبق درخواست صریح کاربر (تصمیم ۴) | پولینگ دوره‌ای مداوم به دلیل تحمیل ترافیک شبکه غیرضروری رد شد. |
| جدول تنظیمات سراسری (`system_settings`) | ذخیره‌سازی پایدار سهمیه پیش‌فرض شرکتی و تنظیمات عمومی آینده | مقادیر هاردکدشده استاتیک به دلیل عدم امکان تغییر توسط مدیر ارشد طبق درخواست کاربر جایگزین شدند. |
| تابع کمینه ماه‌های شمسی | تفکیک ماه‌های شمسی در روند درآمدی سالانه بدون پکیج خارجی | نصب کتابخانه‌های سنگین شخص ثالث مانند jdatetime به دلیل فلسفه Ponytail و کفایت یک تابع ریاضی استاندارد ۲۰ خطی رد شد (با درج کامنت `# shortcut: approximates Jalali month boundaries from UTC timestamps, upgrade if cross-decade reporting needed`). |
