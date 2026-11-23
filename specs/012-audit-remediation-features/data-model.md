# Data Model: رفع کامل یافته‌های ممیزی مرورگری و فیچرهای پیشنهادی (Audit Remediation & Features)

**Feature Branch**: `012-audit-remediation-features`  
**Date**: 2026-11-22  
**Status**: Completed (Phase 1)

---

## 1. نمودار ارتباط موجودیت‌ها (ER Diagram)

```mermaid
erDiagram
    USER ||--o{ LEAD : "assigned_to / owns"
    USER ||--o{ DEAL : "owns"
    USER ||--o{ ACTIVITY : "assigned_to"
    USER ||--o{ COMPANY : "owns"
    USER ||--o{ CAMPAIGN : "creates"
    
    COMPANY ||--o{ CUSTOMER : "has contacts"
    
    LEAD ||--o| CUSTOMER : "converts to"
    LEAD ||--o{ ACTIVITY : "related activities"
    
    CUSTOMER ||--o{ DEAL : "has deals"
    CUSTOMER ||--o{ ACTIVITY : "related activities"
    
    DEAL ||--o{ ACTIVITY : "related activities"
    
    CAMPAIGN ||--o{ CAMPAIGN_LOG : "generates logs"
```

---

## 2. مشخصات موجودیت‌ها (Entity Specifications)

### ۲.۱. معامله (Deal)

موجودیت نماینده فرصت فروش در کاریز (Pipeline).

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `title` | String(200) | Not Null, Index | عنوان فرصت فروش |
| `pipeline_id` | UUID | Foreign Key (`pipelines.id`), Nullable | شناسه کاریز |
| `stage_id` | UUID | Foreign Key (`pipeline_stages.id`), Nullable | شناسه مرحله جاری |
| `customer_id` | UUID | Foreign Key (`customers.id`, RESTRICT), Not Null | مشتری طرف معامله |
| `owner_id` | UUID | Foreign Key (`users.id`, RESTRICT), Not Null | کارشناس مسئول فروش |
| `value` | Numeric(15, 2) | Not Null, default `0.00` | ارزش ریالی/ارزی معامله |
| `currency` | Enum (`TOMAN`, `USD`, `EUR`) | Not Null, default `TOMAN` | نوع ارز |
| `status` | Enum (`open`, `won`, `lost`) | Not Null, default `open`, Index | وضعیت معامله |
| `expected_close_date` | DateTime(timezone=True) | Nullable | تاریخ تخمینی عقد قرارداد |
| `lost_reason_category` | String(100) | Nullable | دسته‌بندی علت باخت |
| `lost_reason_notes` | Text | Nullable | توضیحات تکمیلی علت باخت |
| `last_activity_at` | DateTime(timezone=True) | Not Null, default `now()` | زمان آخرین فعالیت/تغییر |
| `custom_fields` | JSONB | Not Null, default `{}` | فیلدهای سفارشی |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ ایجاد |
| `updated_at` | DateTime(timezone=True) | Not Null, auto-update | تاریخ آخرین تغییر |
| `deleted_at` | DateTime(timezone=True) | Nullable, Index | تاریخ حذف نرم (سطل بازیافت) |

#### قواعد اعتبارسنجی و گاردها (Validation Rules):
1. **قاعده حذف معامله (FR-003)**:
   - اگر معامله دارای فعالیت باز و تکمیل‌نشده باشد (`Activity.deal_id == deal.id and Activity.is_done == False and Activity.deleted_at.is_(None)`):
     - **رد حذف با خطای ۴۰۹ (Conflict)**: `حذف معامله ممکن نیست: این معامله دارای فعالیت‌های در جریان است. ابتدا فعالیت‌ها را تکمیل یا حذف نمایید.`
   - در صورت نبود فعالیت باز، تنظیم `deleted_at = now()` و انتقال به سطل بازیافت.
2. **قاعده تفکیک وضعیت در بورد (FR-002)**:
   - به طور پیش‌فرض فقط معاملات با `status == "open"` و `deleted_at is None` در ستون‌های کاریز بورد نمایش داده شده و جمع زده می‌شوند.
   - وضعیت `won` یا `lost` در ستون فعال شمرده نمی‌شود.
3. **قاعده انتقال مرحله (Drag & Drop)**:
   - تغییر مرحله برای معامله‌ای با وضعیت `lost` یا `won` بدون بازگشایی صریح وضعیت به `open` غیرمجاز است (خطای ۴۰۰ Bad Request). همچنین بازگشایی معامله نهایی‌شده صرفاً توسط `admin` یا `sales_manager` مجاز است (خطای ۴۰۳ Forbidden برای سایر نقش‌ها).
4. **شاخص پوسیدگی (Rotting)**:
   - محاسبه به صورت: `is_rotten = (now() - (last_activity_at or created_at)).days >= stage.rotten_days if stage.rotten_days else False`.

#### چرخه حیات و گذار وضعیت (State Transitions):

```mermaid
stateDiagram-v2
    [*] --> open : ایجاد معامله (Create)
    open --> open : جابجایی مرحله (Stage Transition)
    open --> won : ثبت موفقیت (با دیالوگ تایید)
    open --> lost : ثبت باخت (با انتخاب دلیل و یادداشت)
    won --> open : بازگشایی مجدد (Reopen)
    lost --> open : بازگشایی مجدد (Reopen)
    open --> deleted : حذف نرم (در صورت نبود فعالیت فعال)
    won --> deleted : حذف نرم (در صورت نبود فعالیت فعال)
    lost --> deleted : حذف نرم (در صورت نبود فعالیت فعال)
    deleted --> open : بازیابی از سطل بازیافت (Restore)
```

---

### ۲.۲. شرکت / سازمان (Company)

موجودیت نماینده اشخاص حقوقی و سازمان‌های طرف قرارداد.

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `name` | String(150) | Not Null, Index | نام شرکت / سازمان |
| `industry` | String(100) | Nullable | زمینه فعالیت / صنعت |
| `phone` | String(20) | Nullable | تلفن تماس رسمی شرکت |
| `website` | String(255) | Nullable | آدرس وب‌سایت |
| `address` | Text | Nullable | آدرس فیزیکی |
| `owner_id` | UUID | Foreign Key (`users.id`, RESTRICT), Not Null | کارشناس مسئول |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ ایجاد |
| `updated_at` | DateTime(timezone=True) | Not Null, auto-update | تاریخ ویرایش |
| `deleted_at` | DateTime(timezone=True) | Nullable, Index | تاریخ حذف نرم (سطل بازیافت) |

#### قواعد اعتبارسنجی و گاردها (Validation Rules):
1. **قاعده حذف شرکت (FR-004)**:
   - اگر شرکت دارای مخاطب/مشتری متصل باشد (`Customer.company_id == company.id and Customer.deleted_at.is_(None)`):
     - **رد حذف با خطای ۴۰۹ (Conflict)**: `حذف شرکت ممکن نیست: این شرکت دارای n مخاطب فعال است. ابتدا مخاطبین را منتقل یا حذف نمایید.`
   - در صورت نبود مخاطب فعال، تنظیم `deleted_at = now()` و ارسال به سطل بازیافت.
2. **ارتباط با مخاطبین**:
   - یک شرکت می‌تواند چندین مخاطب داشته باشد (`Company.customers`).
   - در فرم مخاطب (`CustomerDialog`)، انتخاب شرکت از بین شرکت‌های فعال با `company_id` الزامی اختیاری است.

---

### ۲.۳. کاربر (User) و کنترل دسترسی

موجودیت نماینده کاربران سامانه با نقش‌های ۳گانه دقیق.

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `phone` | String(20) | Not Null, Unique, Index | شماره همراه (شناسه ورود OTP) |
| `full_name` | String(100) | Not Null | نام و نام خانوادگی |
| `email` | String(255) | Nullable, Unique | آدرس ایمیل |
| `role` | Enum (`admin`, `sales_manager`, `sales_agent`) | Not Null, default `sales_agent` | نقش در سامانه |
| `is_active` | Boolean | Not Null, default `False` | وضعیت فعال بودن حساب |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ عضویت |
| `updated_at` | DateTime(timezone=True) | Not Null, auto-update | تاریخ ویرایش |
| `deleted_at` | DateTime(timezone=True) | Nullable | تاریخ حذف نرم |

#### قواعد اعتبارسنجی و گاردها (Validation Rules):
1. **ورود کاربران غیرفعال (FR-008)**:
   - اگر `is_active == False`، اندپوینت `verify_otp` و `refresh_token` با خطای ۴۰۳ مسدود می‌گردد: `حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است.`
2. **حفظ مالکیت داده در هنگام غیرفعال‌سازی (Clarifications)**:
   - غیرفعال‌سازی کاربر باعث تغییر `owner_id` یا `assigned_to_id` در سرنخ‌ها، مشتریان و معاملات او نمی‌شود. داده‌ها دست‌نخورده باقی می‌مانند.
3. **ماتریس مجوزهای UI**:
   - `sales_agent`: دسترسی به داشبورد، سرنخ‌ها، مشتریان، پایپ‌لاین، تقویم. عدم مشاهده منوهای کمپین، اتومیشن، گزارشات و سطل بازیافت.
   - `sales_manager`: دسترسی به تمام ماژول‌های CRM به جز مدیریت کاربران ادمین و purge قطعی سطل.
   - `admin`: دسترسی تام، شامل ماژول مدیریت کاربران (`/admin/users`) و پاکسازی دائمی سطل بازیافت.

---

### ۲.۴. سرنخ (Lead)

موجودیت نماینده فرصت‌های اولیه تماس و متقاضیان.

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `full_name` | String(150) | Not Null, Index | نام متقاضی |
| `phone` | String(20) | Not Null, Index | شماره تماس |
| `email` | String(255) | Nullable | ایمیل |
| `company_name` | String(150) | Nullable | نام شرکت |
| `source` | String(50) | Not Null, default `سایر` | منبع آشنایی |
| `status` | Enum (`new`, `contacted`, `qualified`, `converted`, `lost`) | Not Null, default `new`, Index | وضعیت پیگیری |
| `priority` | Enum (`low`, `medium`, `high`, `urgent`) | Not Null, default `medium` | اولویت |
| `assigned_to_id` | UUID | Foreign Key (`users.id`), Nullable | کارشناس مسئول |
| `lost_reason` | String(255) | Nullable | دلیل رد سرنخ |
| `notes` | Text | Nullable | یادداشت‌های تکمیلی |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ ایجاد |
| `updated_at` | DateTime(timezone=True) | Not Null, auto-update | تاریخ ویرایش |
| `deleted_at` | DateTime(timezone=True) | Nullable, Index | تاریخ حذف نرم |

#### قواعد تبدیل و رد (Validation Rules):
1. **گارد مالکیت تبدیل (FR-001)**:
   - اگر نقش `sales_agent` باشد و `lead.assigned_to_id != current_user.id`:
     - خطای ۴۰۳: `شما مجوز تبدیل این سرنخ را ندارید.`
2. **گارد سرنخ تبدیل‌شده**:
   - اگر `lead.status == "converted"`:
     - خطای ۴۰۰: `این سرنخ قبلاً به مشتری تبدیل شده است.`
3. **رد سرنخ با دلیل (FR-009)**:
   - تغییر وضعیت به `lost` نیازمند ارسال مقدار معتبر `lost_reason` است.

---

### ۲.۵. کمپین اطلاع‌رسانی (Campaign) و لاگ‌های ارسال

موجودیت نماینده کمپین‌های پیامکی یا ایمیلی گروهی.

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `title` | String(200) | Not Null | عنوان کمپین |
| `channel` | Enum (`sms`, `email`) | Not Null, default `sms` | کانال ارسال |
| `template_content` | Text | Not Null | متن پیام / الگو |
| `target_filter` | JSONB | Not Null, default `{}` | فیلتر مخاطبان |
| `status` | Enum (`draft`, `queued`, `sending`, `completed`, `failed`) | Not Null, default `draft`, Index | وضعیت کمپین |
| `total_recipients` | Integer | Not Null, default `0` | کل گیرندگان برآوردشده |
| `sent_count` | Integer | Not Null, default `0` | تعداد ارسال‌های موفق |
| `failed_count` | Integer | Not Null, default `0` | تعداد ارسال‌های ناموفق |
| `author_id` | UUID | Foreign Key (`users.id`), Not Null | سازنده کمپین |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ ایجاد |
| `updated_at` | DateTime(timezone=True) | Not Null, auto-update | تاریخ ویرایش |
| `deleted_at` | DateTime(timezone=True) | Nullable, Index | تاریخ حذف نرم |

#### قواعد کمپین (FR-006):
1. **گارد مخاطب صفر**:
   - اگر `total_recipients == 0` باشد، ارسال کمپین مسدود است (خطای ۴۰۰: `امکان ارسال کمپین بدون مخاطب وجود ندارد`).
2. **شفافیت خطاها (Partially-Failed)**:
   - اگر `failed_count > 0` باشد، وضعیت در UI با برچسب صریح «ارسال با خطا / ناموفق جزئی» نمایش داده می‌شود.
3. **به‌روزرسانی زنده (SSE)**:
   - هرگونه تغییر وضعیت یا افزایش شمارنده `sent_count` و `failed_count` از طریق رویداد SSE به کلاینت‌ها مخابره می‌شود.

---

### ۲.۶. فعالیت‌ها و تقویم (Activity)

| نام فیلد | نوع داده | محدودیت‌ها / پیش‌فرض | توضیحات |
|---|---|---|---|
| `id` | UUID | Primary Key, default `uuid4` | شناسه یکتا |
| `title` | String(200) | Not Null | عنوان وظیفه یا فعالیت |
| `type` | Enum (`call`, `meeting`, `task`, `note`) | Not Null, default `call` | نوع فعالیت |
| `due_date` | DateTime(timezone=True) | Not Null | تاریخ و ساعت سررسید |
| `is_done` | Boolean | Not Null, default `False` | وضعیت انجام |
| `assigned_to_id` | UUID | Foreign Key (`users.id`), Not Null | کارشناس پیگیری‌کننده |
| `customer_id` | UUID | Foreign Key (`customers.id`), Nullable | مشتری متصل |
| `deal_id` | UUID | Foreign Key (`deals.id`), Nullable | معامله متصل |
| `lead_id` | UUID | Foreign Key (`leads.id`), Nullable | سرنخ متصل |
| `note` | Text | Nullable | توضیحات تکمیلی |
| `created_at` | DateTime(timezone=True) | Not Null, default `now()` | تاریخ ایجاد |
| `deleted_at` | DateTime(timezone=True) | Nullable, Index | تاریخ حذف نرم |

---

### ۲.۷. مدل نمایش شاخص تطبیق‌پذیر داشبورد (Dashboard Role-Adaptive Metric View Model - FR-019)

| نقش کاربر (`user.role`) | فیلد منبع داده | عنوان نمایشی | آیکون | فرمت مقدار |
|---|---|---|---|---|
| `admin` | وضعیت کانتینر / صف Redis | امنیت و اتصال صف | `ShieldCheck` | برچسب متنی وضعیت (`Redis + ARQ متصل`) |
| `sales_manager` | `PipelineBoardResponse.total_pipeline_value` (از `GET /deals/board?status=won`) | فروش موفق کل تیم | `Trophy` | واحد پولی ریال/تومان (`formatMoney`) |
| `sales_agent` | `PipelineBoardResponse.total_pipeline_value` (اسکوپ‌شده به `Deal.owner_id == user.id`) | معاملات موفق من | `CheckCircle2` | واحد پولی ریال/تومان (`formatMoney`) |

---

### ۲.۸. نگاشت داده ارقام فارسی و استانداردسازی ورودی‌ها (Persian Digit Input Normalization - FR-020)

| مرحله چرخه حیات فیلد | مقدار در لایه نمایش UI | مقدار در متغیر وضعیت کامپوننت | مقدار ارسالی در Payload به API |
|---|---|---|---|
| فیلد شماره موبایل (`phone`) | `۰۹۱۲۳۴۵۶۷۸۹` (یونیکد فارسی) | `۰۹۱۲۳۴۵۶۷۸۹` | `09123456789` (نرمال‌شده با `normalizePhone`) |
| کد تایید ورود (`otp`) | `۱۲۳۴۵` (یونیکد فارسی) | `۱۲۳۴۵` | `12345` (نرمال‌شده با `parsePersianDigits`) |
| مبالغ مالی (`MoneyField`) | `۲۵,۰۰۰,۰۰۰` (با جداکننده هزارگان فارسی) | عدد عددی `25000000` | عدد خام `25000000` یا رشته عددی استاندارد |
| فیلدهای متنی آزاد | ارقام به صورت یونیکد فارسی `۰-۹` | متن یونیکد | متن یونیکد UTF-8 استاندارد |
