# Data Model & State Transitions: رفع کامل ایرادهای محصول

**Feature**: `020-product-defect-remediation` | **Date**: 2026-11-26 | **Spec**: [spec.md](./spec.md)

> **نکته‌ی معماری:** همه‌ی جداول و ستون‌های اصلی موردنیاز (`users.monthly_quota`, `users.deleted_at`, `leads.deleted_at`, `campaigns.deleted_at`, `automation_logs`, `customer_timelines`) هم‌اکنون در دیتابیس و مدل‌های SQLAlchemy وجود دارند؛ این فاز به **هیچ مایگریشن جدید Alembic** نیاز ندارد و تمرکز آن بر قوانین اعتبارسنجی، فیلترهای کوئری، و انتقال وضعیت است.

---

## ۱. کاربر (`User` — `backend/app/models/user.py`)

- **فیلدهای کلیدی:** `id: UUID`, `phone: str(20)` (یکتا), `full_name: str(100)`, `email: str|None`, `role: UserRole` (`admin` | `sales_manager` | `sales_agent`), `is_active: bool`, `monthly_quota: Decimal(15,2)|None`, `deleted_at: datetime|None`.
- **تغییرات اعتباری و رفتاری:**
  - **ساخت کاربر توسط مدیر (`FR-037`):** مدیر با وارد کردن `phone` (فرمت معتبر ایران `09xxxxxxxxx`)، `full_name` و `role` کاربر را مستقیماً با `is_active=True` ایجاد می‌کند؛ شماره‌ی تکراری خطای `409` فارسی می‌دهد.
  - **تایید یا رد کاربر در انتظار (`FR-001`, `FR-035`):** کاربر در انتظار (`is_active == False`, `deleted_at IS NULL`) توسط مدیر با تعیین `is_active: true` و `role` روی `PATCH /approve` تایید می‌شود؛ برای **رد درخواست در انتظار** (از آنجا که کاربر pending از پیش `is_active == False` است و وابستگی ندارد)، حذف قطعی از طریق `DELETE /api/v1/auth/users/{id}` انجام می‌شود تا از فهرست انتظار خارج و شماره موبایل آزاد گردد. تایید کاربر حذف‌شده یا ناموجود خطای `404` فارسی برمی‌گرداند.
  - **حذف کاربر (`FR-036`):**
    - پیش از حذف، وجود هرگونه رکورد وابسته در جداول `leads` (`assigned_to_id`), `customers` (`owner_id`), `companies` (`owner_id`), `deals` (`owner_id`), `activities` (`assigned_to_id`), `automation_rules` (`author_id`), `campaigns` (`author_id`) بررسی می‌شود (`CustomerTimeline.author_id` دارای `ondelete="SET NULL"` است و مانع حذف نمی‌شود).
    - در صورت وجود هرگونه وابستگی: حذف **مسدود** شده و خطای `409 Conflict` با پیام فارسی شمارش نوع وابستگی‌ها برگردانده می‌شود.
    - در صورت نبود وابستگی (مثلاً کاربر آزمایشی/در انتظار/غیرفعال تازه): حذف کامل (`db.delete`) انجام می‌شود تا شماره موبایل نیز آزاد گردد (مگر کاربر جاری ادمین خودش را هدف بگیرد که با `400` مسدود است).
  - **سهمیه (`FR-002`):** ذخیره از طریق `PUT /api/v1/reporting/users/{user_id}/quota` با `monthly_quota >= 0` (اجباری و معتبرسازی در Pydantic) و ابطال کش گزارشات.

---

## ۲. سرنخ (`Lead` — `backend/app/models/lead.py`) و فعالیت (`Activity` — `backend/app/models/activity.py`)

- **فیلدهای کلیدی سرنخ:** `id`, `full_name`, `phone`, `email`, `source`, `status` (`new` | `contacted` | `qualified` | `converted` | `lost`), `assigned_to_id` (`User.id`), `deleted_at`.
- **روابط و قوانین:**
  - **تایم‌لاین سرنخ (`FR-006`):** رابطه‌ی `Activity.lead_id -> Lead.id` باید در کوئری `GET /api/v1/activities` با فیلتر اجباری هنگام ارسال `lead_id` اعمال شود؛ سرنخ تازه بدون فعالیت همواره فهرست خالی برمی‌گرداند.
  - **شمارش سرنخ‌های جدید (`FR-007`):** کارت «سرنخ‌های جدید» در داشبورد منحصراً شرط `Lead.deleted_at.is_(None) & (Lead.status == LeadStatus.NEW)` را شمارش می‌کند (در محدوده‌ی RBAC نقش کاربر).
  - **ورود گروهی CSV (`FR-008`):** فیلد `source` عیناً از مقدار ستون CSV (پس از `strip`) ذخیره می‌شود؛ نمایش مالک سرنخ همیشه نام کامل کاربر (`assigned_to_name`) را از رابطه‌ی `User` می‌خواند، نه UUID کوتاه‌شده.
  - **حذف سرنخ (`FR-039`):**
    - نرم‌حذف (`deleted_at = datetime.now(timezone.utc)`) و انتقال به سطل بازیافت.
    - **RBAC:** `admin` و `sales_manager` مجاز به حذف هر سرنخ؛ `sales_agent` فقط سرنخ‌هایی که `assigned_to_id == current_user.id`.
    - **گارد تبدیل:** اگر `lead.status == LeadStatus.CONVERTED`، حذف با `409 Conflict` و پیام فارسی («سرنخ تبدیل‌شده به مشتری قابل حذف نیست») مسدود می‌شود.

---

## ۳. تایم‌لاین مشتری (`CustomerTimeline` — `backend/app/models/customer.py`)

- **فیلدهای کلیدی:** `id: UUID`, `customer_id: UUID`, `type: str(50)`, `title: str(200)`, `detail: Text`, `author_id: UUID|None`, `created_at`.
- **دسته‌بندی رویدادها و قوانین حذف (`FR-043`):**
  - **رویدادهای دستی مجاز به حذف:** `type` در مجموعه‌ی `{ "note", "call", "sms", "meeting", "email", "task" }` (یا هر نوع غیر از رویدادهای سیستمی).
  - **رویدادهای سیستمی غیرقابل حذف:** `type` در `{ "stage", "system", "audit", "conversion" }` — درخواست حذف با `400/403` فارسی مسدود می‌شود و در UI دکمه‌ی حذف ندارند.
  - **RBAC حذف:** `admin` و `sales_manager` مجاز به حذف همه‌ی رویدادهای دستی؛ `sales_agent` فقط در مشتریان تحت مالکیت خود و صرفاً برای رویدادهایی که `author_id == current_user.id` است.

---

## ۴. کمپین (`Campaign` — `backend/app/models/campaign.py`)

- **فیلدهای کلیدی:** `id`, `title`, `channel` (`sms` | `email`), `target_type` (`customers` | `leads`), `status` (`draft` | `queued` | `sending` | `completed` | `failed`), `total_recipients`, `deleted_at`.
- **قوانین و انتقال وضعیت (`FR-009`, `FR-010`, `FR-040`):**
  - **پیش‌نمایش و محاسبه‌ی گیرنده (`FR-010`):**
    - `channel == "sms"`: شمارش رکوردهای فعال (`deleted_at IS NULL`) با شماره‌ی تماس معتبر.
    - `channel == "email"`: شمارش رکوردهای فعال (`deleted_at IS NULL`) با `email IS NOT NULL` و `email != ""`؛ برگرداندن شماره‌ی کل و شماره‌ی واجدان ایمیل برای نمایش برچسب دقیق در UI.
  - **ویرایش و حذف (`FR-009`, `FR-040`):**
    - کمپین در وضعیت `sending` یا `queued`: غیرقابل حذف و غیرقابل ویرایش (`409`).
    - کمپین در وضعیت `completed` یا `failed`: **غیرقابل ویرایش** (`409` در `PATCH`)، ولی **قابل نرم‌حذف** با `DELETE /api/v1/campaigns/{id}` و انتقال به سطل بازیافت.
    - کمپین در وضعیت `draft`: قابل ویرایش و قابل نرم‌حذف.

---

## ۵. سطل بازیافت (`TrashItem` — `backend/app/services/trash_service.py`)

- **انواع موجودیت پشتیبانی‌شده:** `deal` | `customer` | `lead` | `company` | `campaign`.
- **فیلدهای خروجی هر کارت (`FR-028`):** `id`, `entity_type`, `title`, `detail`, `deleted_at` (ISO UTC), `days_remaining: int` (`max(0, 30 - (now_utc - ensure_utc(deleted_at)).days)`).
- **شمارش تب‌ها (`FR-011`):** خروجی `GET /api/v1/trash` همواره `counts` کل دیتابیس را به تفکیک `all`, `deal`, `customer`, `lead`, `company`, `campaign` محاسبه و ارسال می‌کند (مستقل از `page` و `page_size`).
- **گارد پاکسازی قطعی (Edge Case):** حذف قطعی (`purge`) رکوردهای دارای وابستگی محافظت‌شده (مثل شرکت با مخاطب یا رکورد با کلید خارجی `RESTRICT`) در صورت خطای `IntegrityError` با `409 Conflict` و پیام توضیحی فارسی مهار می‌شود؛ سرنخ و کمپین با `cascade` امن پاکسازی می‌شوند.

---

## ۶. تاریخچه‌ی قانون اتومیشن (`AutomationLog` — `backend/app/models/automation.py`)

- **فیلدهای موجود:** `id: UUID`, `rule_id: UUID|None`, `entity_id: UUID|None`, `action_type: str(50)`, `status: str(20)` (`executed` | `cancelled` | `failed`), `reason: str(255)|None`, `created_at: datetime`.
- **جریان ثبت (`FR-041`):**
  - در اجرای فوری (`AutomationEngine.execute_event`): برای هر اکشن اجراشده یک ردیف `AutomationLog` با `status="executed"` (و در خطا با `status="failed"` و شرح کوتاه خطا در `reason`) ثبت می‌شود.
  - در اجرای تاخیری (`execute_delayed_action_task`): علاوه بر `"cancelled"` فعلی، برای اجراهای موفق (`"executed"`) و خطادار (`"failed"`) نیز ردیف `AutomationLog` ثبت می‌شود.

---

## ۷. ترجیح تم و نشست کلاینت (Client-Side State)

- **تم (`Theme Preference` — `FR-032`):** کلید `localStorage` استاندارد (مثلاً `peyvand_theme`: `"light"` | `"dark"`؛ پیش‌فرض اولیه `"light"`). همگام‌سازی کلاس `dark` روی `document.documentElement` در mount اولیه و هنگام تغییر در دسکتاپ/موبایل.
- **مسیر بازگشت نشست (`FR-004`):** هنگام شکست بازیابی توکن و هدایت به `/login`، مسیر مقصد فعلی (`pathname + search`) در پارامتر `?next=...` حفظ و پس از ورود موفق (پس از اعتبارسنجی مسیر داخلی امن شروع‌شده با `/`) به همان صفحه هدایت می‌شود.
