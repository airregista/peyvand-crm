# پروژه CRM — پیاده‌سازی کامل دیدار + الزامات بوتکمپ + فیچرهای پیشنهادی

> **هدف نهایی:** ساخت CRM کامل با Next.js + FastAPI + TypeScript + Tailwind + PostgreSQL + Redis + صف (queue) + ورود OTP با Redis + قابلیت‌های AI.
>
> **استراتژی:** تمام کارها (تحلیل دیدار، طراحی، پیاده‌سازی) **مستند-محور (docs-first)** انجام می‌شود. مستندات = حافظه‌ی مشترک همه‌ی ایجنتهای. هیچ ایجنتی نباید به حافظه‌ی سشن قبلی وابسته باشد.
>
> **تاریخ ثبت:** 2026-11-17 | **وضعیت:** ✅ فازهای A-C کامل شده‌اند؛ سه فیچر spec-kit تحویل شده (001/002/003) و ۲۱ پلن بهبود از `plans/README.md` فرود آمده. کار جاری: فیچر 004 (رفع یافته‌های ارزیابی) — وضعیت اجرا: `plans/README.md`

---

## ۰) اصول حاکم بر کل پروژه

### ۰.۱ — ساختار مستندات به‌عنوان حافظه‌ی مشترک (الزامی)

هر ایجنتی (چه انسانی چه AI) قبل از شروع کار باید بتواند از روی فایل‌ها وضعیت پروژه را کامل بفهمد. ساختار پوشه‌ها:

```
E:\AI bootcamp\PR\6\
├── PLAN.md                          # همین فایل — مرجع اصلی
├── AGENTS.md                        # راهنمای استفاده از REA برای ایجنتهای
├── docs\
│   ├── 00-STATE.md                  # وضعیت جاری + قدم بعدی + تصمیمات باز (اول بخوان!)
│   ├── 01-requirements\
│   │   ├── bootcamp-requirements.md # الزامات بوتکمپ (از متن ویدیو، نهایی)
│   │   └── proposed-features.md     # فیچرهای پیشنهادی/امتیازی
│   ├── 02-didar-analysis\           # خروجی تحلیل REA از دیدار
│   │   ├── didar-features.md        # ماتریس کامل فیچرها (فارسی+انگلیسی)
│   │   ├── didar-data-model.md      # موجودیت‌ها، فیلدها، enumها، روابط
│   │   ├── didar-api-inventory.md   # endpointهای مشاهده‌شده + ساختار payload
│   │   └── didar-notes\             # یادداشت‌های خرد هر ماژول (اگر بزرگ شد)
│   ├── 03-design\
│   │   ├── database-schema.md       # طرح نهایی PostgreSQL (DDL)
│   │   ├── api-design.md            # طراحی REST FastAPI (resource-based)
│   │   ├── frontend-architecture.md # ساختار صفحات/کامپوننتهای Next.js
│   │   ├── auth-rbac.md             # OTP + JWT + سه نقش (admin/sales_manager/sales_agent)
│   │   ├── queue-jobs.md            # طراحی صف (sms/email/automation) + کارگرها
│   │   └── ai-features.md           # قابلیت‌های LLM (متن پیامک، خلاصه، امتیاز لید)
│   ├── 04-implementation-log\
│   │   └── YYYY-MM-DD-*.md          # گزارش هر سشن کاری: چه شد، چه ماند، خطاها
│   └── 05-deployment\
│       └── env-setup.md             # متغیرهای محیطی، سرویس‌های خارجی (کاوه‌نگار/پاکت/LLM)
├── backend\                         # FastAPI (Python)
├── frontend\                        # Next.js + TypeScript + Tailwind
└── docker-compose.yml               # PostgreSQL + Redis + سرویس‌ها
```

### ۰.۲ — پروتکل هماهنگی بین ایجنتهای (الزامی)

هر ایجنتی که کار می‌کند باید:
1. **قبل از شروع:** `docs/00-STATE.md` و آخرین فایل `04-implementation-log/` را بخواند.
2. **در طول کار:** هر تصمیم مهم را در `00-STATE.md` (بخش تصمیمات) ثبت کند.
3. **در پایان سشن:** یک فایل گزارش در `04-implementation-log/` بنویسد: انجام‌شده‌ها، ناتمام‌ها، خطاها و راه‌حل‌ها، قدم بعدی پیشنهادی.
4. **قانون single-writer:** در هر لحظه فقط یک ایجنتی روی یک فایل تغییر بگذارد؛ قبل از ویرایش، فایل را re-read کند.
5. **انتقال context:** اگر context window رو به پرشدن است، ایجنتی باید فوراً گزارش سشن بنویسد و کار را قطع کند — ادامه با ایجنتی بعدی از روی مستندات.

### ۰.۳ — قواعد ثابت پروژه
- زبان مستندات: **دوزبانه** (شرح فارسی + اصطلاح/نام انگلیسی)
- استک: Next.js (فرانت) + FastAPI/Python (بک) + TypeScript + Tailwind + PostgreSQL + Redis + صف
- ورود: OTP با نگهداری در Redis (الزام بوتکمپ)
- سرویس پیامک: کاوه‌نگار یا SMS.ir | ایمیل: پاکت (Poost) | هر دو پشت صف
- سه نقش: `admin`، `sales_manager`، `sales_agent` (سطح دسترسی)
- **اخلاق:** از تحلیل دیدار فقط «فیچر/فیلد/جریان/ساختار» الهام گرفته می‌شود؛ کد، برند، asset و محتوای اختصاصی دیدار کپی نمی‌شود. داده‌ی شخصی مشتریان واقعی اکانت، در مستندات ذخیره نمی‌شود (فقط ساختار).

---

## ۱) فاز A — تحلیل دیدار با REA (مستندسازی فیچرها)

**عمق:** کامل — UI + ترافیک شبکه + باندل JS. اکانت واقعی کاربر (شماره + OTP در چت).
**راهنمای کامل ابزارها:** `AGENTS.md`

### A.0 — آماده‌سازی
- [ ] `rea doctor` / بررسی موتور وب (Chrome) و ضبط شبکه
- [ ] ساخت `docs/00-STATE.md` و اسکلت پوشه‌های مستندات
- [ ] ثبت الزامات بوتکمپ در `01-requirements/bootcamp-requirements.md` (متن ویدیو → ساختاریافته)

### A.1 — ورود
- [ ] باز کردن `didar.io` در Chrome کنترل‌شده REA
- [ ] دریافت شماره موبایل از کاربر → تایپ در فرم ورود
- [ ] دریافت OTP از کاربر → تکمیل ورود (کپچا/مرحله اضافه: هماهنگ با کاربر)

### A.2 — پیمایش UI ماژول‌به‌ماژول (با ضبط شبکه فعال)
| # | ماژول | استخراج |
|---|---|---|
| 1 | داشبورد | ویجت‌ها، KPIها، شورتکات‌ها |
| 2 | سرنخ‌ها (Leads) | فیلدها، منابع، اولویت، وضعیت، تخصیص، تبدیل به مشتری |
| 3 | مخاطبین (Contacts) | فیلدهای کامل، برچسب، ادغام/تجمیع، تاریخچه تعامل |
| 4 | شرکت‌ها (Companies) | ساختار B2B، ارتباط با مخاطبین |
| 5 | فرصت‌ها/پایپ‌لاین (Deals) | استیج‌های کانبان، مبالغ، درگ‌اند‌دراپ، مسیر فروش |
| 6 | کارها (Tasks) | انواع، سررسید، تخصیص، وضعیت، تکرار |
| 7 | تقویم (Calendar) | نمای روز/هفته/ماه، رویدادها، اتصال تقویم |
| 8 | پیامک/ایمیل | قالب‌ها، ارسال تکی/گروهی، تاریخچه، شخصی‌سازی متن |
| 9 | کمپین‌ها | ایمیلی/پیامکی، مخاطبان، زمان‌بندی، نتایج |
| 10 | اتوماسیون | تریگرها، اکشن‌ها، شرط‌ها، اتوماسیون‌های آماده، builder |
| 11 | گزارش‌ها | انواع گزارش، فیلترها، نمودارها |
| 12 | تنظیمات/کاربران | نقش‌ها، تیم‌ها، فیلدهای سفارشی، pipelines |
| 13 | یکپارچه‌ها (Integrations) | تلگرام/واتس‌اپ/وب‌هوک/فرم‌ها — اگر فعال |

خروجی هر ماژول → مستقیم در `02-didar-analysis/didar-features.md` (بخش ماژول) نوشته می‌شود، همزمان با پیشرفت (نه در پایان).

### A.3 — تحلیل ترافیک شبکه (از ضبط CDP)
> ⛔ ابزارهای pcap روی ویندوز `unsupported_host` هستند (یافته‌ی A.0).
- [ ] استخراج endpointها از داده‌ی شبکه‌ی CDP ضبط‌شده در سناریوهای A.2 (XHR/fetch در Evidence)
- [ ] استخراج endpointها (method + path + ساختار payload — بدون داده شخصی)
- [ ] ثبت در `didar-api-inventory.md`

### A.4 — تحلیل باندل JS
- [ ] `export_web_scripts` از captureهای سناریوها
- [ ] `analyze_web_bundle` + `analyze_javascript_application` روی خروجی
- [ ] استخراج: routeهای کامل، enumهای فیلدها، رشته‌های فارسی UI، feature flagها
- [ ] تکمیل `didar-features.md` و `didar-data-model.md`

### A.5 — تدوین نهایی فاز A
- [ ] مرور و کامل بودن `didar-features.md` / `didar-data-model.md` / `didar-api-inventory.md`
- [ ] نگاشت هر فیچر: 🔴 الزامی بوتکمپ / 🟡 مطلوب (قلب دیدار) / 🟢 امتیازی (دیدار + پیشنهادی)
- [ ] گزارش سشن در `04-implementation-log/`
- [ ] به‌روزرسانی `00-STATE.md`

---

## ۲) فاز B — طراحی (Design)

- [ ] `database-schema.md`: موجودیت‌ها از `didar-data-model.md` + الزامات بوتکمپ → DDL کامل PostgreSQL (users, otp_codes در Redis، leads, contacts, companies, deals, pipelines/stages, tasks, calendar_events, sms/email messages+templates, campaigns, automations+triggers+actions, roles/permissions, tags, custom fields, activity_log)
- [ ] `api-design.md`: REST resource-based؛ احراز OTP دومرحله‌ای (request-otp → verify → JWT)؛ RBAC روی هر endpoint
- [ ] `auth-rbac.md`: جریان OTP با Redis (TTL + rate-limit + تلاش ناموفق)، نقش‌ها و ماتریس دسترسی
- [ ] `queue-jobs.md`: صف ارسال پیامک/ایمیل، کارگر کمپین، موتور اجرای اتوماسیون (event → trigger → action chain)، retry و dead-letter
- [ ] `frontend-architecture.md`: صفحات (Auth, Dashboard, Leads, Contacts, Companies, Pipeline/Kanban, Tasks, Calendar, Messages, Campaigns, Automations, Reports, Settings/Admin)، سوییچ نقش‌محور UI
- [ ] `ai-features.md`: تولید متن پیامک/ایمیل با LLM، خلاصه تعامل مشتری، امتیازدهی لید (lead scoring)
- [ ] گزارش سشن + به‌روزرسانی `00-STATE.md`

---

## ۳) فاز C — پیاده‌سازی (Implementation)

### C.1 — زیرساخت
- [ ] `docker-compose.yml` (PostgreSQL + Redis) + `.env`
- [ ] اسکلت `backend/` (FastAPI + SQLAlchemy/Alembic) و `frontend/` (Next.js + TS + Tailwind)

### C.2 — بک‌اند (FastAPI) — ترتیب پیشنهادی
1. [ ] احراز OTP (Redis) + JWT + RBAC سه‌نقشی
2. [ ] CRUD: leads, contacts, companies (+ تخصیص، برچسب، تبدیل لید→مشتری)
3. [ ] Pipelines + stages + deals (کانبان)
4. [ ] Tasks + calendar events
5. [ ] صف + کارگر ارسال (کاوه‌نگار/SMS.ir + Poost) + قالب‌ها
6. [ ] Campaigns (گروهی پشت صف + گزارش نتایج)
7. [ ] Automation engine (event-based triggers → actions)
8. [ ] Reports endpoints (KPI داشبورد مدیر)
9. [ ] Admin endpoints (کاربران/تیم‌ها/تنظیمات)

### C.3 — فرانت (Next.js + TS + Tailwind) — ترتیب پیشنهادی
1. [ ] Auth (ورود OTP) + layout + navigation نقش‌محور
2. [ ] داشبورد (ویجت KPI — نسخه مدیر/کارشناس)
3. [ ] لیست‌ها: Leads, Contacts, Companies (جدول + فیلتر + CRUD)
4. [ ] Pipeline کانبان با درگ‌اند‌دراپ
5. [ ] Tasks + Calendar
6. [ ] پیامک/ایمیل (تکی/گروهی + قالب‌ها + تاریخچه)
7. [ ] Campaigns + Automations (builder ساده)
8. [ ] Reports + Settings/Admin

### C.4 — قابلیت AI (امتیازی)
- [ ] تولید متن پیامک/ایمیل، خلاصه مشتری، lead scoring با LLM

### C.5 — تست و تحویل
- [ ] تست‌های حداقلی مسیرهای اصلی (auth, lead→customer, deal move, otp)
- [ ] seed داده نمونه + راهنمای اجرا در `05-deployment/`
- [ ] گزارش نهایی

---

## ۴) نقاط تصمیم باز (با کاربر)
1. اسم و برند CRM خودمان؟
2. فرمت صف: Redis Queue (RQ) / Celery / arq؟ (پیشنهاد: ساده = RQ یا arq روی Redis)
3. ORM پایتون: SQLAlchemy 2 + Alembic (پیشنهاد) یا SQLModel؟
4. سرویس پیامک: کاوه‌نگار یا SMS.ir؟ (نیاز به API key در فاز C)
5. LLM کدام؟ (OpenAI / z.ai / ...) — برای فیچرهای AI
6. RTL فارسی کامل برای UI؟ (فرض: بله)

---

## ۵) محل همه‌ی فایل‌ها (تصمیم کاربر)

**همه‌چیز — از جمله خود این پلن — داخل پوشه‌ی پروژه `E:\AI bootcamp\PR\6` نوشته می‌شود.** هیچ سند مهمی بیرون از پروژه ذخیره نمی‌شود:

- `PLAN.md` (همین فایل) در ریشه‌ی پروژه = مرجع اصلی؛ هر تغییر اسکوپ/تصمیم باید همزمان در آن و `00-STATE.md` ثبت شود.
- ✅ انتقال از حالت Plan انجام شد (2026-11-17).

## ۶) شروع و پیشرفت
1. ~~انتقال پلن به `PLAN.md`~~ ✅ انجام شد
2. ~~فایل `AGENTS.md` برای راهنمای REA~~ ✅ انجام شد
3. ~~سکلت `docs/` + `00-STATE.md` + الزامات بوتکمپ~~ ✅ انجام شد
4. ~~A.0 آماده‌سازی (بررسی REA — یافته: pcap/recover_sources روی ویندوز نیست → تصمیم D4)~~ ✅ انجام شد
5. ~~A.1 ورود به دیدار~~ ✅ انجام شد (ورود دستی کاربر — D6)
6. ~~A.2+A.3 پیمایش ۱۳ ماژول + API~~ ✅ انجام شد (didar-features.md کامل؛ API اولیه)
7. ~~A.5 — تکمیل `didar-data-model.md`~~ ✅ انجام شد (موجودیت‌ها/enumها/روابط کامل)
8. ~~فاز B — طراحی~~ ✅ انجام شد — به‌صورت spec-kit تحویل شد (`specs/001-crm-core` + `specs/002-system-hardening-and-completion`)
9. ~~فاز C — پیاده‌سازی~~ ✅ انجام شد — تحویل اولیه (spec 001) + تکمیل و سخت‌سازی (specs 002/003)؛ گیت‌ها: pytest 120 / typecheck+lint+build+vitest سبز

> **کار جاری:** بهبودها و رفع یافته‌های ارزیابی در `plans/README.md` پیگیری می‌شود (فیچر 004 — همه‌ی پلن‌ها به‌جز 022 فرود آمده‌اند). این فایل (PLAN.md) منشور پروژه باقی می‌ماند.
