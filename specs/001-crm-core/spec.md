# Feature Specification: 001-crm-core (سامانه CRM پیوند | Peyvand CRM)

**Feature Branch**: `001-crm-core`  
**Created**: 2026-11-18  
**Status**: In Review / Spec-Approved  
**Input**: Bootcamp CRM Video Requirements + REA Didar CRM Analysis + AI Generative UI & LangGraph

---

## 1. Executive Summary & Gap Analysis

### 1.1 Didar Analysis vs. Bootcamp Requirements Gap Analysis
The reverse engineering analysis of Didar CRM (`docs/02-didar-analysis/didar-features.md`) provides an extensive, production-grade reference for deals, contacts, pipeline stages, custom fields, and automations. However, the instructor's video mandates specific features that either do not exist natively in Didar or require custom architecture:

1. **Lead Management (GAP 1 - Critical)**:
   - *Didar Status*: Lacks an independent "Lead" entity (conflates leads with deals/contacts).
   - *Bootcamp Requirement*: Explicit, dedicated module for Leads (source, priority, status, assignment, conversion to customer/deal).
   - *Resolution*: Dedicated `Lead` entity with full lifecycle: `New` → `Contacted` → `Qualified` → `Converted` (creates `Customer` + `Deal`) or `Lost`.

2. **Marketing Campaigns (GAP 2 - Critical)**:
   - *Didar Status*: Supports only transactional single/template SMS/email; lacks marketing campaign blasts.
   - *Bootcamp Requirement*: "Sales manager must be able to run SMS or Email campaigns".
   - *Resolution*: Dedicated `Campaign` entity with audience filters (leads or customers), message templates, scheduled/instant dispatch via async background Queue, and delivery tracking.

3. **Access Control & RBAC (GAP 3 - Precise Definition)**:
   - *Didar Status*: 17 complex organizational permissions.
   - *Bootcamp Requirement*: Exactly 3 explicit roles:
     - `admin`: Full system access and configuration.
     - `sales_manager`: Company-wide visibility, agent management & performance, lead/customer assignment, campaign creation, automation setup.
     - `sales_agent`: Strictly limited to own assigned records; no visibility into company-wide financial totals or manager-only metrics.
   - *Resolution*: Enforced via FastAPI Dependency Injection (`require_role`) and row-level ownership checks (`check_record_access`).

4. **Technical Constraints & Background Queue (GAP 4)**:
   - *Bootcamp Requirement*: Mandatory Queue for background jobs; OTP login backed by Redis; JWT authentication.
   - *Resolution*: Redis-backed async task queue (ARQ / Celery) for SMS, Email, and Automations. Redis for OTP storage (120s TTL) with rate-limiting.

5. **AI Assistant with Generative UI (GAP 5 - High Value Bonus)**:
   - *Bootcamp Requirement*: LLM integration for message generation, automation assistance, smart CRM queries.
   - *User Specification*: LangChain + LangGraph orchestrating agentic workflows, coupled with **Generative UI** in the Next.js frontend (streaming interactive shadcn/ui cards, charts, and action buttons directly in chat).

---

## Clarifications

### Session 2026-11-18
- Q: در محیط توسعه و تست، ارسال پیامک و ایمیل برای کمپین‌ها و اتوماسیون‌ها چگونه مدیریت شود؟ → A: درگاه دوگانه (Dual-mode): در محیط توسعه و تست، یک آداپتور آزمایشی (Mock Sandbox) پیام‌ها را در Redis و لاگ‌ها ثبت می‌کند و در صورت تنظیم کلید API در فایل `.env`، مستقیماً به کاوه‌نگار/SMS.ir و پاکت متصل می‌شود.
- Q: ارائه‌دهنده پیش‌فرض هوش مصنوعی (LLM Provider) برای موتور LangGraph و Generative UI کدام سرویس باشد؟ → A: معماری چندارائه‌دهنده‌ای (Multi-Provider): پشتیبانی پیش‌فرض از Gemini API و OpenAI بر اساس تنظیمات `.env` به همراه شبیه‌ساز محلی (Mock Agent Fallback) برای اجرای تست‌ها و ویجت‌های Generative UI بدون وابستگی به کلید خارجی.
- Q: هنگام تبدیل یک سرنخ (Lead) به مشتری، ایجاد یک معامله جدید (Deal) در کاریز فروش چگونه باشد؟ → A: اختیاری در فرم تبدیل: ایجاد رکورد Customer قطعی است و ایجاد Deal با تیک اختیاری کاربر به همراه مشخص کردن عنوان، مبلغ و مرحله کاریز انجام می‌شود تا پایپ‌لاین با داده‌های صوری یا صفرتومانی پر نشود.
- Q: استراتژی ذخیره‌سازی و نمایش تاریخ‌ها در تقویم، موعد سررسید معاملات و گزارش‌ها چگونه پیاده‌سازی شود؟ → A: استاندارد جهانی UTC در سرور + فرانت‌اند بومی شمسی: تمامی فیلدهای زمانی در PostgreSQL به صورت TIMESTAMPTZ (UTC) ذخیره می‌شوند و در فرانت‌اند Next.js با Date-Picker شمسی و تقویم سازگار با shadcn به صورت تماماً جلالی رندر می‌شوند.
- Q: در نمای کاریز / کانبان معاملات (Pipeline Kanban)، سطح دسترسی کارشناس فروش (sales_agent) به کارت‌ها و مبالغ سایر کارشناسان چگونه باشد؟ → A: تفکیک کامل: کارشناس فروش در پایپ‌لاین کانبان منحصراً معاملات تخصیص‌یافته به خودش را مشاهده و مدیریت می‌کند و مبالغ ستون‌ها بر اساس پورتفوی او جمع زده می‌شود؛ مدیر فروش و ادمین به تمام معاملات با فیلتر تفکیکی هر کارشناس دسترسی دارند.
- Q: در فرآیند احراز هویت با OTP، چنانچه شماره موبایل واردشده از قبل در سیستم ثبت نشده باشد، رفتار سامانه چگونه باشد؟ → A: پیش‌ثبت‌نام و صف تأیید: شماره‌های جدید پس از تأیید OTP می‌توانند مشخصات اولیه خود را ثبت کنند، اما وضعیت حساب آن‌ها در حالت غیرفعال (is_active = False / در انتظار تأیید) قرار می‌گیرد و تا زمان بررسی، فعال‌سازی و تخصیص نقش توسط ادمین، اجازه دسترسی به منابع CRM را نخواهند داشت.
- Q: سیاست سامانه در مواجهه با ثبت شماره تماس تکراری برای سرنخ‌ها (Leads) یا مشتریان (Customers) جدید چگونه باشد؟ → A: جلوگیری قطعی و ارجاع (Option A): شماره تماس در موجودیت‌های لید و مشتری یکتا (Unique) است؛ در صورت تلاش برای ثبت شماره تکراری، سیستم از ایجاد رکورد ممانعت به عمل آورده و نام کارشناس مالک فعلی را جهت هماهنگی نمایش می‌دهد.
- Q: سیاست سامانه در حذف مشتریان، لیدها و معاملات (Soft Delete در برابر Hard Delete) چگونه باشد؟ → A: حذف نرم با سطل زباله (Option A): رکوردها هرگز بلافاصله حذف فیزیکی نمی‌شوند؛ ستون deleted_at مقداردهی شده و از لیست‌های اصلی پنهان می‌گردند و تنها ادمین یا مدیر فروش می‌توانند رکوردهای سطل زباله را بازیابی یا تخلیه دائمی کنند.
- Q: استراتژی مواجهه با خطاهای ارسال پیامک/ایمیل در کمپین‌های گروهی در صف پس‌زمینه (Queue Worker) چگونه باشد؟ → A: بازتلاش هوشمند ۳ مرحله‌ای (Option A): تسک‌های صف در صورت خطای شبکه تا ۳ بار با Exponential Backoff بازتلاش می‌شوند؛ در صورت شکست نهایی، وضعیت به FAILED همراه با متن خطای اپراتور در campaign_logs ثبت می‌شود و قابلیت ارسال مجدد دستی برای رکوردهای ناموفق فعال خواهد بود.
- Q: هنگام انتقال یک معامله در کاریز فروش به وضعیت «باخته» (LOST)، ثبت چه اطلاعاتی الزامی باشد؟ → A: دیالوگ سریع با دلایل استاندارد (Option A): ثبت علت باخت (از میان گزینه‌های استاندارد: قیمت، رقیب، عدم نیاز، عدم پاسخگویی + توضیح اختیاری) جهت تغذیه داشبورد تحلیلی ریزش مدیر فروش الزامی است.
- Q: واحد پولی رسمی و استراتژی ذخیره‌سازی مبالغ مالی معاملات در دیتابیس و نمایش در فرانت‌اند چگونه باشد؟ → A: پشتیبانی چندارزی (Multi-Currency - Option C): مبالغ مالی معاملات همراه با ستون واحد ارز (currency enum شامل TOMAN, USD, EUR) و نوع داده عددی دقیق NUMERIC(15, 2) ذخیره می‌شوند؛ واحد پیش‌فرض تومان است و در کانبان و داشبوردها تفکیک ارزی یا معادل‌سازی نمایش داده می‌شود.
- Q: سیستم یادآوری و اعلان سررسید کارها و جلسات (Task Reminders) چگونه به کارشناسان فروش اطلاع‌رسانی شود؟ → A: اعلان درون‌برنامه‌ای چندلایه (Option A): زنگوله اعلان با بج شمارنده در هدر پنل به همراه Toast فوری در لحظه سررسید، به علاوه قابلیت اختیاری فعال‌سازی ارسال پیامک یادآوری از طریق صف ARQ برای تسک‌های حساس.
- Q: سطح خودمختاری و رفتار ایجنت هوش مصنوعی (LangGraph) در اجرای عملیات‌های تغییردهنده‌ی داده چگونه باشد؟ → A: انسان در مدار (Human-in-the-Loop - Option A): کوئری‌های خواندنی بلافاصله ویجت‌های تعاملی را رندر می‌کنند؛ اما عملیات‌های تغییری و حساس (ارسال پیامک، تغییر استیج معامله، ثبت تسک) نیازمند تأیید صریح کاربر از طریق کلیک روی دکمه اکشن در ویجت Generative UI هستند.
- Q: تایم‌لاین و تاریخچه‌ی تعاملات (Activity Timeline) برای هر مشتری، لید یا معامله شامل چه مواردی باشد و چه رویدادهایی خودکار ثبت شوند؟ → A: تایم‌لاین جامع خودکار + دستی (Option A): لاگ سیستمی خودکار و تغییرناپذیر برای رویدادهای کلیدی (تغییر مرحله کاریز، انتساب مالک، تبدیل لید، ارسال پیامک) به همراه ثبت دستی یادداشت‌ها، تماس‌ها و جلسات توسط کارشناسان همراه با زمان دقیق شمسی و مشخصات کاربر.
- Q: چه تدابیر ایمنی برای جلوگیری از ایجاد حلقه‌های بی‌نهایت (Infinite Automation Loops) در موتور اتوماسیون باید اعمال شود؟ → A: سقف عمق ۳ مرحله + محدودیت نرخ (Option A): موتور اجرای اتوماسیون زنجیره‌سازی رویدادها را حداکثر تا ۳ سطح متوالی مجاز دانسته و نرخ اجرای اتوماسیون روی هر موجودیت را به ۵ بار در دقیقه محدود می‌کند تا از قفل شدن سرور یا اسپم ناخواسته پیامک جلوگیری شود.
- Q: مکانیزم تخصیص سرنخ‌های جدید (Lead Assignment) به کارشناسان فروش چگونه باشد؟ → A: تخصیص دوگانه (Option A): امکان انتخاب دستی کارشناس توسط مدیر/ادمین در فرم‌ها، به علاوه قابلیت فعال‌سازی الگوریتم چرخشی عادلانه (Round-Robin) جهت توزیع خودکار و مساوی لیدهای جدید بین کارشناسان فعال.
- Q: سیاست سامانه در شناسایی و برجسته‌سازی «معاملات راکد و معطل‌مانده» (Rotten / Stale Deals) در کاریز فروش چگونه باشد؟ → A: نشانگر بصری راکد بودن (Option A): تعریف فیلد روزهای مجاز توقف (rotten_days) برای هر مرحله کاریز؛ در صورت سپری شدن این مدت بدون ثبت فعالیت جدید، کارت با برچسب هشدار «راکد» علامت‌گذاری شده و در فیلتر مدیر برجسته می‌گردد.
- Q: فیلترها و معیارهای بخش‌بندی مخاطبان (Audience Segmentation) در ساخت کمپین‌های پیامکی/ایمیلی شامل چه مواردی باشد و پیش‌نمایش آن چگونه کار کند؟ → A: بخش‌بندی چندمعیاره با شمارنده زنده (Option A): امکان هدف‌گیری بر اساس نوع مخاطب (لید یا مشتری)، منبع ورود، تگ‌ها، وضعیت و کارشناس مسئول به همراه محاسبه و نمایش زنده تعداد گیرندگان مشمول قبل از پرتاب کمپین.
- Q: شاخص‌های کلیدی ارزیابی عملکرد و کارنامه‌ی کارشناسان فروش (Agent Performance Leaderboard) در پنل مدیر چگونه محاسبه و رتبه‌بندی شوند؟ → A: ماتریس ۴ شاخصه متوازن (Option A): ارزیابی کارشناسان در پنل مدیر بر مبنای ۴ ستون کلیدی: ارزش کل معاملات برنده، تعداد معاملات موفق، درصد نرخ تبدیل (Win Rate %) و تعداد کارهای تکمیل‌شده با قابلیت فیلتر زمانی و مرتب‌سازی.
- Q: سیاست امنیتی و دسترسی در قابلیت ورود و خروجی داده‌ها (Excel / CSV Import & Export) چگونه تنظیم شود؟ → A: اکسپورت مدیریتی + ایمپورت با الگو (Option A): خروجی گرفتن اکسل/CSV از مشتریان، لیدها و معاملات منحصراً برای ادمین و مدیر فروش مجاز است تا از نشت دیتابیس جلوگیری شود؛ ورود اطلاعات نیز با فایل الگوی استاندارد و اعتبارسنجی خودکار تکراری‌ها انجام می‌شود.

### Session 2026-11-19
- Q: آیا رنگ اکسنت اصلی (Brand Accent) در رابط کاربری پیوند دقیقاً منطبق بر رنگ سبز لیمویی موجود در تمپلیت (`hsl(82 72% 52%)`) تثبیت شود یا به یک پالت سازمانی دیگر تغییر یابد؟ → A: تثبیت کامل رنگ سبز لیمویی تمپلیت (`hsl(82 72% 52%)` / Electric Lime) به عنوان رنگ امضای برند پیوند در دو حالت روشن و تاریک (Option A).
- Q: آیا ساختار ناوبری برای اشخاص و شرکت‌ها به صورت یکپارچه و تب‌بندی‌شده در یک مسیر واحد (`/customers`) مطابق تمپلیت باشد یا به صورت دو منوی جداگانه در سایدبار قرار گیرد؟ → A: ساختار یکپارچه و تب‌بندی‌شده در روت واحد `/customers` با دو تب «اشخاص حقیقی» و «شرکت‌ها و سازمان‌ها» مطابق تمپلیت پیوند (Option A).
- Q: دستیار هوش مصنوعی و ویجت‌های Generative UI از نظر جایگاه بصری در رابط کاربری به چه صورت قرار گیرند؟ → A: کشوی جانبی اسلایدی شناور (Sheet Drawer) فعال‌شونده صرفاً با دکمه شناور گوشه صفحه (بدون نیاز به میانبر کیبورد) مطابق ساختار تمپلیت پیوند.
- Q: اگر در فرم ثبت سرنخ (Lead)، شماره‌ای وارد شود که از قبل در پایگاه داده به عنوان یک «مشتری» ثبت شده است، سامانه چه واکنشی نشان دهد؟ → A: جلوگیری از ثبت به عنوان لید تکراری + نمایش پیام راهنما با دکمه ایجاد مستقیم «معامله جدید (Deal)» برای آن مشتری در کاریز مربوطه (Option A).
- Q: در نسخه موبایل پایپ‌لاین کانبان، جابه‌جایی معاملات میان ستون‌ها/مراحل کاریز با چه مکانیزم لمسی انجام شود؟ → A: تعامل دوگانه لمسی (Dual Mode): پشتیبانی از لمس طولانی (Long-press) برای درگ کردن کارت میان ستون‌ها به همراه دکمه‌ها و منوی لمسی روی کارت برای انتقال سریع به مرحله بعد/قبل، ثبت برد و ثبت باخت (Option A).
- Q: مکانیزم دریافت اعلان‌های بلادرنگ درون‌برنامه‌ای (مانند سررسید تسک‌ها، هشدارهای راکد بودن معامله و اعلان‌های زنگوله) در فرانت‌اند چگونه پیاده‌سازی شود؟ → A: استعلام دوره‌ای (Short Polling) از طریق TanStack Query در فرانت‌اند با فواصل ۳۰ تا ۴۵ ثانیه جهت سادگی زیرساخت و عدم نیاز به اتصالات دائمی وب‌سوکت (Option A).
- Q: آیا بارگذاری و پیوست مستقیم فایل‌ها و اسناد (مانند فایل قراردادها، پیش‌فاکتورها، مدارک و پیوست‌های یادداشت) به مشتریان و معاملات در محدوده فاز اولیه (MVP) پیوند قرار دارد؟ → A: ذخیره‌سازی روی دیسک لوکال (Option B): پشتیبانی از بارگذاری فایل با جدول مجزای Attachments، ذخیره در مسیر سرور (`backend/uploads/`)، محدودیت حجم حداکثر ۱۰ مگابایت، و اعتبارسنجی پسوندهای مجاز (PDF، تصویر، اکسل/ورد).
- Q: استراتژی صفحه‌بندی (Pagination) و بارگذاری داده‌ها در جداول و لیست‌های اصلی سامانه (سرنخ‌ها، مشتریان، معاملات و تسک‌ها) چگونه باشد؟ → A: صفحه‌بندی سنتی شماره‌دار (Offset-based Pagination - Option A): اندازه پیش‌فرض ۲۰ آیتم در هر صفحه، نوار شماره صفحات با قابلیت انتخاب اندازه صفحه (۱۰، ۲۰، ۵۰)، و برگرداندن متادیتای استاندارد شامل شماره صفحه جاری، تعداد کل صفحات و شمارنده کل رکوردها.
- Q: در صورت ویرایش همزمان یک معامله، لید یا پروفایل مشتری توسط دو کاربر (یا تداخل ویرایش کاربر با اجرای اتوماسیون)، سیاست سامانه در مدیریت تعارض داده‌ها (Concurrency Control) چگونه باشد؟ → A: ادغام در سطح فیلد (Field-level Patch - Option C): اندپوینت‌های به‌روزرسانی از متد HTTP PATCH با اعتبارسنجی فیلدهای جزئی (Partial Models) استفاده می‌کنند تا تغییرات در فیلدهای مستقل با یکدیگر هم‌پوشانی نداشته و ویرایش‌های یکدیگر را بازنویسی نکنند.
- Q: رکوردهای حذف‌شده (Soft-Deleted در سطل زباله) تا چه مدتی نگهداری شوند و فرآیند پاکسازی دائمی (Permanent Purge) آن‌ها چگونه انجام گیرد؟ → A: نگهداری نامحدود تا تخلیه دستی (Manual Purge Only - Option A): رکوردهای حذف‌شده به صورت نامحدود در سطل زباله نگهداری می‌شوند و هیچ حذف فیزیکی خودکاری در پس‌زمینه انجام نمی‌شود؛ پاکسازی دائمی یا بازیابی رکوردها منحصراً با اقدام صریح ادمین یا مدیر فروش صورت می‌پذیرد.

---

## 2. User Scenarios & Testing

### User Story 1 - Secure OTP Login & Role-Based Entry (Priority: P1)
As a CRM user (Admin, Sales Manager, or Sales Agent), I want to log in using my mobile phone number and a secure one-time password (OTP) stored in Redis, so that I receive a JWT token and access my tailored dashboard according to my role permissions.

**Independent Test**:
Can be fully tested by requesting an OTP, verifying the code stored in Redis, receiving JWT access/refresh tokens, and confirming that endpoints correctly allow or deny access based on the user's role.

**Acceptance Scenarios**:
1. **Given** a registered mobile number, **When** the user requests an OTP, **Then** a 5-digit code is generated and stored in Redis with 120s TTL, and an SMS is enqueued.
2. **Given** a valid mobile number and correct OTP, **When** submitting verification, **Then** the system returns a JWT access token containing `user_id`, `role`, and expiration, and clears the OTP from Redis.
3. **Given** a `sales_agent` role, **When** requesting `GET /api/v1/reporting/company-summary`, **Then** the system responds with `403 Forbidden`.

---

### User Story 2 - Customer & Organization Management (Priority: P1)
As a sales agent or manager, I want to create, view, update, and categorize customers (Contacts and Companies), track their acquisition source, and log interaction history.

**Independent Test**:
Can be tested by creating a customer, assigning an owner, updating contact details, and viewing the customer profile with associated notes and timeline events.

**Acceptance Scenarios**:
1. **Given** a customer creation form, **When** valid name, phone, email, and acquisition source (e.g., "Website", "Instagram", "Referral") are submitted, **Then** a new Customer record is created.
2. **Given** a sales manager, **When** viewing any customer, **Then** the manager can reassign the customer's `owner_id` to any active sales agent.
3. **Given** a sales agent, **When** querying the customer list, **Then** only customers assigned to that agent are returned.

---

### User Story 3 - Lead Management & Conversion (Priority: P1)
As a sales user, I want to manage potential leads with priority, status, and source tracking, and convert qualified leads into actual Customers and Deals with a single click.

**Independent Test**:
Can be tested by ingesting a lead, updating its priority and qualification status, and executing the conversion endpoint to verify that a Customer and initial Deal are created.

**Acceptance Scenarios**:
1. **Given** a new lead, **When** submitted with source, initial status (`New`), and priority (`High`), **Then** it appears in the Lead table and can be assigned to an agent.
2. **Given** a qualified lead, **When** the user clicks "Convert Lead", **Then** the system displays a conversion modal where creating a Deal is optional; upon confirmation, it marks the lead as `Converted`, creates the `Customer`, and conditionally creates a `Deal` in the chosen pipeline stage if toggled.

---

### User Story 4 - Visual Sales Pipeline / Kanban (Priority: P1)
As a sales agent or manager, I want an interactive Kanban board showing deals organized by pipeline stages, allowing drag-and-drop transitions, monetary value aggregation, and stage tracking.

**Independent Test**:
Can be tested by viewing the pipeline board, dragging a deal card from "Initial Contact" to "Proposal Sent", and verifying stage update and column total recalculation.

**Acceptance Scenarios**:
1. **Given** multiple deals across stages, **When** rendering the Kanban view, **Then** each column displays its name, total deal count, and aggregated monetary value using global CSS styling tokens.
2. **Given** a deal card dragged to a new stage, **When** dropped, **Then** an optimistic UI update occurs, and a `PATCH /api/v1/deals/{id}/stage` request persists the update and creates an audit timeline entry.
3. **Given** a sales agent viewing the Kanban board, **When** loading the stages, **Then** only deals owned by that agent are displayed and column monetary totals aggregate only their own deals; sales managers see all deals with an optional agent filter dropdown.

---

### User Story 5 - Tasks, Activities & Calendar (Priority: P2)
As a sales agent, I want to schedule tasks, calls, meetings, and follow-ups on a calendar, and receive notifications for upcoming or overdue tasks. As a sales manager, I want to assign tasks directly to my team members.

**Independent Test**:
Can be tested by scheduling a task for a deal/customer, verifying it appears in the calendar and task list, and filtering by due date and assigned agent.

**Acceptance Scenarios**:
1. **Given** a deal or customer profile, **When** creating a task with a title, due date, type (`Call`, `Meeting`, `Task`, `Follow-up`), and assignee, **Then** the task appears in both the entity timeline and the agent's calendar.
2. **Given** a sales manager, **When** creating a task, **Then** any sales agent can be selected as the assignee.

---

### User Story 6 - Sales Manager Analytics & Team Performance Dashboard (Priority: P2)
As a sales manager, I want a centralized dashboard showing company-wide KPIs (new leads, won deals, revenue this week/month, conversion rates) and individual agent performance leaderboards.

**Independent Test**:
Can be tested by querying manager metrics endpoints with a manager token and verifying aggregated metrics and agent performance summaries.

**Acceptance Scenarios**:
1. **Given** an authenticated sales manager, **When** loading the dashboard, **Then** KPI widgets show total leads, won revenue, win rate, and active pipeline value for the selected date range.
2. **Given** the agent leaderboard widget, **When** viewing the team tab, **Then** each agent's performance is ranked by 4 balanced metrics: Won Revenue, Won Deals Count, Conversion Rate (Win Rate %), and Completed Activities, with column sorting.

---

### User Story 7 - Messaging, Email & SMS Campaigns via Background Queue (Priority: P2)
As a sales manager, I want to create SMS or Email campaigns targeting filtered segments of leads or customers, and have the messages dispatched asynchronously without blocking the web server.

**Independent Test**:
Can be tested by creating a campaign with a message template and target filter, triggering execution, and verifying background queue jobs are created and status updates to `Completed`.

**Acceptance Scenarios**:
1. **Given** a drafted campaign targeting audience filters (e.g. leads from Instagram with status = Contacted), **When** the manager adjusts filters, **Then** the UI displays a live count of targeted recipients, and clicking "Launch Campaign" enqueues background dispatch tasks to Redis with immediate status `Queued`.
2. **Given** the background worker running, **When** processing messages, **Then** each dispatch updates the delivery log and increments the campaign's sent count.

---

### User Story 8 - Automation Builder (Priority: P3 - Bonus)
As an admin or manager, I want to define automation rules (Trigger → Conditions → Actions) so that repetitive tasks (e.g., sending an introductory SMS when a lead is created) happen automatically.

**Independent Test**:
Can be tested by creating an automation rule `On Lead Created -> Condition: Source == Website -> Action: Send SMS`, creating a matching lead, and verifying the action executes via the queue.

**Acceptance Scenarios**:
1. **Given** an automation rule configured with a trigger and action, **When** the trigger event fires in the backend, **Then** an async worker evaluates conditions and executes the action.

---

### User Story 9 - Agentic AI Assistant with Generative UI (Priority: P3 - High Impact)
As a CRM user, I want an AI assistant powered by LangChain and LangGraph that understands natural language CRM commands and responds with interactive Generative UI components (cards, charts, pipeline snippets, confirmation actions) rather than plain text.

**Independent Test**:
Can be tested by asking the AI "Show me high-priority leads from Instagram this week", verifying LangGraph executes the search tool, and the chat renders an interactive shadcn Lead Card widget with quick-action buttons.

**Acceptance Scenarios**:
1. **Given** the chat assistant interface, **When** the user enters a natural language query, **Then** LangGraph routes the query, executes appropriate CRM tools, and returns structured component descriptors.
2. **Given** structured tool responses, **When** received by the Next.js client, **Then** the client renders Generative UI components (e.g., `<DealPipelineCard>`, `<MetricChartWidget>`, `<DraftMessageComposer>`) using global CSS theme tokens.
3. **Given** an AI action recommendation (e.g., "Send SMS to Lead"), **When** the user clicks "Approve & Send" on the Generative UI widget, **Then** the client invokes the CRM action endpoint directly.

---

## 3. Requirements

### Functional Requirements

- **FR-001 [Auth & OTP Onboarding]**: The system MUST authenticate users via mobile phone OTP stored in Redis (TTL: 120s, max 3 attempts) and issue JWT tokens with role claims. For new unregistered mobile numbers, the system MUST require initial name/profile registration while placing the account in an inactive pending approval state (`is_active = False`) until an admin explicitly activates and assigns their role.
- **FR-002 [RBAC]**: The system MUST enforce 3 distinct roles: `admin`, `sales_manager`, and `sales_agent`. All endpoints MUST validate roles using dependency injection.
- **FR-003 [Record Ownership & Kanban Isolation]**: For `sales_agent`, the system MUST restrict read/write access to records (Leads, Customers, Deals, Activities) where `assigned_to / owner_id == current_user.id`. In the Kanban pipeline, agents MUST only see their own deal cards and personal column totals.
- **FR-004 [Lead Lifecycle, Dedup & Round-Robin]**: The system MUST maintain independent Lead records with attributes: `name`, `phone` (UNIQUE across leads), `email`, `company`, `source`, `status` (`NEW`, `CONTACTED`, `QUALIFIED`, `UNQUALIFIED`, `CONVERTED`), `priority` (`LOW`, `MEDIUM`, `HIGH`, `URGENT`), and `assigned_to`. Duplicate phone numbers MUST be strictly blocked with an error citing the current owner. Furthermore, if a lead submission uses a phone number belonging to an existing active Customer, lead creation MUST be prevented, presenting an intelligent notification with a direct action button to create a new Deal for that Customer. Assignment MUST support both direct manual assignment and configurable automated Round-Robin distribution across active sales agents.
- **FR-005 [Lead Conversion]**: The system MUST provide an atomic conversion operation that always creates a `Customer` and optionally creates a `Deal` (when selected by user), transitioning the lead status to `CONVERTED` and associating the generated IDs.
- **FR-006 [Customer CRUD, Dedup & Timeline]**: The system MUST manage Customers (individuals and organizations) with full contact details, unique phone numbers, tags, source, and complete interaction history. The system MUST maintain a chronological timeline merging manual entries (notes, call logs, meetings) and immutable automated system audit events (stage transitions, owner reassignments, SMS/Email broadcasts).
- **FR-007 [Pipeline Stages, Multi-Currency, Stale Deals & Lost Reasons]**: The system MUST support customizable Pipeline stages with automatic deal sorting, stage value aggregation, and drag-and-drop reordering. Stages MUST support a configurable `rotten_days` threshold, visually tagging stale deals exceeding this limit. Deals MUST support multi-currency values (`TOMAN`, `USD`, `EUR`) using exact `NUMERIC(15, 2)` types, with Toman as system default. Transitioning a deal to `LOST` status MUST require selecting a categorized lost reason (e.g., Price, Competitor, Not Needed, No Response) with optional notes to feed manager loss analytics. On mobile and touch screens, deal transitions MUST support dual-mode interaction: long-press dragging between columns to prevent accidental scrolling triggers, combined with card-level quick-action buttons and contextual menus for direct stage progression, win, or loss recording.
- **FR-008 [Tasks, Calendar & Multi-Layer Reminders]**: The system MUST support task creation with types (`Call`, `Meeting`, `Task`, `Note`), due dates, reminders, and calendar views (Month, Week, Day). Timestamps MUST be persisted as UTC `TIMESTAMPTZ` in PostgreSQL and rendered in the frontend via localized Shamsi/Jalali calendar. The system MUST trigger in-app bell notifications and toast alerts on task due times (polled periodically every 30-45 seconds via TanStack Query), with an optional background SMS dispatch toggle for critical tasks.
- **FR-009 [Manager Analytics & 4-Metric Leaderboard]**: The system MUST provide manager-only metrics: Total Leads, Won Deals, Total Revenue, Conversion Rate, and an Agent Performance Leaderboard computing 4 balanced indicators (Won Revenue, Won Deals, Win Rate %, Completed Tasks/Calls) across configurable time windows (week, month, quarter).
- **FR-010 [Campaign Engine, Live Segmentation & Retry Queue]**: The system MUST allow managers to create SMS and Email campaigns with multi-criteria audience segmentation (audience type, source, tags, status, owner) and live recipient count calculations before launch. Dispatch worker MUST implement 3-stage exponential backoff retry for network/gateway faults, logging failure causes per recipient and exposing a "Retry Failed" action.
- **FR-011 [Async Queue & Dual-Mode Gateways]**: All external communications (SMS/Email) and heavy computations MUST be executed via a Redis-backed background worker queue. Communication dispatch MUST support dual-mode operation: a fast mock sandbox during development/testing (logging to Redis/console) and live API dispatch (Kavenegar/SMS.ir/Pakat) when environment keys are supplied.
- **FR-012 [Automation Rules & Loop Prevention]**: The system MUST support event-driven automations with trigger events (`LEAD_CREATED`, `DEAL_STAGE_CHANGED`), conditions, and actions (`SEND_SMS`, `CREATE_TASK`, `ASSIGN_USER`). The execution engine MUST strictly enforce a maximum recursion depth of 3 cascading levels and a rate-limit of 5 executions per minute per entity to prevent infinite loops.
- **FR-013 [AI LangGraph & Multi-Provider]**: The backend MUST expose a LangChain/LangGraph agent workflow capable of multi-step CRM tool execution and conversation memory. The engine MUST support multi-provider LLM backends (Gemini API / OpenAI configurable via `.env`) with an automated local mock fallback when external credentials are absent.
- **FR-014 [Generative UI & Human-in-the-Loop]**: The frontend chat interface MUST render structured tool outputs as interactive shadcn/ui components (cards, metrics, action buttons) rather than raw JSON or plain markdown. Any mutating action (SMS dispatch, stage modification, task creation) MUST require explicit user interaction (e.g. clicking an "Approve & Execute" button on the widget) before invoking backend mutations.
- **FR-015 [Design System & Visual Blueprint]**: ALL frontend components MUST use shadcn/ui primitives, strictly avoiding duplication and hardcoded styles. The visual aesthetics, design tokens, geometry, and color schemes MUST be modeled directly after the reference implementation in `template/peyvand_crm.tsx`:
  - **Color Palette & Semantic Tokens**:
    - *Light Mode*: `--background: 210 20% 97%` (soft slate grey), `--foreground: 222 25% 10%`, `--card: 0 0% 100%`, `--primary: 222 25% 10%`, `--secondary: 210 16% 93%`, `--muted: 210 18% 95%`, `--muted-foreground: 215 14% 45%`, `--accent: 82 72% 52%` (electric lime accent), `--border: 214 20% 90%`, `--input: 214 20% 88%`.
    - *Dark Mode*: `--background: 222 28% 7%` (deep obsidian), `--foreground: 210 20% 96%`, `--card: 222 25% 11%`, `--secondary: 220 20% 16%`, `--muted: 220 20% 15%`, `--accent: 82 72% 52%`, `--border: 220 20% 18%`.
  - **Component Geometry & Visual Language**:
    - Generous corner radii (`rounded-2xl` for cards, inputs, and dialogs; `rounded-3xl` for major panels; `rounded-full` for action pills, status tags, and avatar badges).
    - Subtle borders (`border border-border`) with light elevations (`shadow-sm` on cards, `shadow-lg` on modals).
  - **Persian Typography & Localization**:
    - Strictly **Vazirmatn** (`font-vazirmatn`) across all headings, body texts, badges, charts, tooltips, dialogs, and AI widgets.
    - Standard Persian numeral conversions (`toPersianDigits`) and currency formatters (`formatMoney` in Toman with optional USD exchange display).
- **FR-016 [Soft Deletion & Trash Bin]**: Deletions on core entities (`leads`, `customers`, `deals`) MUST be non-destructive soft deletes (persisting a `deleted_at` timestamp). Soft-deleted records are automatically filtered from standard views and remain indefinitely in the Trash Bin without automated background purging; they are restorable or permanently purgable strictly via manual action by `admin` or `sales_manager`.
- **FR-017 [Data Import/Export Security]**: Bulk data export (Excel/CSV) of leads, customers, and deals MUST be restricted exclusively to `admin` and `sales_manager` roles. Bulk data import MUST validate against a standard CSV/Excel template, enforcing deduplication and phone format rules before insertion.
- **FR-018 [Universal Multi-Device Usability (Desktop & Mobile)]**: The system MUST be fully functional and optimized for BOTH desktop workstations (providing high data density, multi-column layouts, full Kanban pipelines, and persistent sidebar navigation) AND mobile devices (providing responsive drawer navigation, touch-accessible controls, and adaptive card views). All CRM features and Generative UI widgets MUST maintain 100% feature parity across desktop and mobile without feature degradation.
- **FR-019 [Frontend Visual Parity with Reference Blueprint]**: All frontend views (Auth, Shell, Dashboard, Leads, Customers, Kanban, Calendar, Campaigns, AI Chat) MUST adhere to the visual styling, component patterns, and micro-interactions demonstrated in `template/peyvand_crm.tsx`, while strictly implementing the full, correct underlying business models and endpoints defined in this specification (rather than mock prototype state).
- **FR-020 [File Attachments & Local Storage]**: The system MUST support uploading and attaching files/documents (contracts, proposals, images, spreadsheets) to Customers, Deals, and Activities. Uploaded files MUST be stored securely on the local server disk (`backend/uploads/`) with strict validation (MIME type verification, maximum size limit of 10 MB per file, and unique hashed filenames). The system MUST maintain an `Attachment` entity tracking `file_name`, `file_path`, `file_size`, `mime_type`, `entity_type`, `entity_id`, and `uploaded_by_id`, with file download authorization enforcing the same RBAC record-ownership rules.
- **FR-021 [Standardized Pagination & List Queries]**: All list and table endpoints (Leads, Customers, Deals, Activities, Audit Logs) MUST use standardized offset-based pagination (`page`, `page_size`, defaulting to 20, max 100). API responses MUST return a generic paginated wrapper `PaginatedResponse[T]` containing `items: List[T]`, `total: int`, `page: int`, `page_size: int`, and `total_pages: int`. Frontend tables MUST render a dedicated pagination bar with page numbers, previous/next controls, and page-size selector.
- **FR-022 [Field-Level Atomic Mutations & Conflict Avoidance]**: All entity update endpoints (Leads, Customers, Deals, Activities, Settings) MUST support granular HTTP PATCH operations with Pydantic partial schemas (using `model_dump(exclude_unset=True)`). Updates MUST only modify fields explicitly present in the request body, preserving concurrently updated values in independent fields. High-frequency state transitions (e.g. stage change, assignment change) MUST execute atomic single-field updates and record an entry in the activity audit timeline.

### Key Entities

- **User**: `id`, `mobile`, `name`, `role` (`admin`, `sales_manager`, `sales_agent`), `is_active`, `created_at`.
- **Lead**: `id`, `full_name`, `phone`, `email`, `company_name`, `source`, `status`, `priority`, `assigned_to_id`, `deleted_at`, `created_at`.
- **Customer**: `id`, `name`, `phone`, `email`, `company_id`, `source`, `owner_id`, `tags`, `custom_fields`, `deleted_at`, `created_at`.
- **Company**: `id`, `name`, `industry`, `phone`, `website`, `owner_id`, `created_at`.
- **Deal**: `id`, `title`, `value`, `currency` (`TOMAN`, `USD`, `EUR`), `stage_id`, `pipeline_id`, `customer_id`, `owner_id`, `status` (`OPEN`, `WON`, `LOST`), `expected_close_date`, `lost_reason_category`, `lost_reason_notes`, `deleted_at`.
- **Pipeline & Stage**: `id`, `title`, `order`, `color`, `win_probability`, `rotten_days`.
- **Task/Activity**: `id`, `title`, `type` (`CALL`, `MEETING`, `TASK`, `NOTE`), `due_date`, `is_done`, `assigned_to_id`, `lead_id`, `deal_id`, `customer_id`.
- **Campaign**: `id`, `title`, `channel` (`SMS`, `EMAIL`), `template_content`, `target_segment`, `status` (`DRAFT`, `QUEUED`, `PROCESSING`, `COMPLETED`), `created_by`.
- **AutomationRule**: `id`, `name`, `event_type`, `conditions` (JSON), `actions` (JSON), `is_active`.
- **QueueJob**: `id`, `task_type`, `payload` (JSON), `status` (`PENDING`, `SUCCESS`, `FAILED`), `attempts`.
- **Attachment**: `id`, `file_name`, `file_path`, `file_size`, `mime_type`, `entity_type` (`CUSTOMER`, `DEAL`, `ACTIVITY`), `entity_id`, `uploaded_by_id`, `created_at`.

---

## 4. Success Criteria

### Measurable Outcomes
- **SC-001**: 100% of bootcamp mandatory functional requirements (Customers, Leads, Pipeline, Tasks, Manager Panel, RBAC, SMS/Email, Queue, OTP, Redis) implemented and verified.
- **SC-002**: OTP authentication flow executes end-to-end in < 1 second with Redis TTL enforced.
- **SC-003**: Zero hardcoded color classes or duplicate components in frontend; 100% adherence to shadcn/ui and `globals.css` design tokens with full visual parity to the design blueprint in `template/peyvand_crm.tsx`.
- **SC-004**: All API endpoints pass strict RBAC permission tests (e.g., sales agent receives 403 on manager analytics).
- **SC-005**: Asynchronous background queue dispatches mock/live SMS and Email without blocking HTTP request threads.
- **SC-006**: AI Assistant executes LangGraph multi-step workflows and renders at least 3 distinct Generative UI widgets (Lead Card, Metric Visualizer, Quick Action Button) seamlessly in the Next.js client.
- **SC-007**: 100% of CRM features operate seamlessly with complete parity on both Desktop (tested on 1920x1080 and 1440x900 with rich multi-column layouts) and Mobile (tested down to 360px with responsive drawer navigation and touch-accessible interaction targets).
