# API Contracts: رفع کامل ایرادهای محصول

**Feature**: `020-product-defect-remediation` | **Base Prefix**: `/api/v1`

همه‌ی پیام‌های خطای کاربر-محور فارسی و درون `{ "detail": "..." }` برگردانده می‌شوند و کنترل دسترسی بر اساس `require_role` یا مالکیت در Dependency/Service اعمال می‌شود.

---

## ۱. احراز هویت و مدیریت کاربران (`/api/v1/auth` & `/api/v1/reporting`)

### `PATCH /api/v1/auth/users/{user_id}/approve` (`FR-001`, `FR-035`)
- **Auth:** `admin` only.
- **Request:**
  ```json
  {
    "is_active": true,
    "role": "sales_agent"
  }
  ```
  - `role` اختیاری است (`admin` | `sales_manager` | `sales_agent`)؛ اگر ارسال شود و `is_active=true` باشد نقش کاربر به‌روزرسانی می‌شود.
  - برای غیرفعال‌کردن کاربر فعالِ دارای سابقه از `is_active=false` استفاده می‌شود؛ برای **رد درخواست کاربر pending** (که از ابتدا `is_active=false` است و هیچ رکورد وابسته‌ای ندارد) رابط کاربری پس از تاییدیه، `DELETE /api/v1/auth/users/{user_id}` را فراخوانی می‌کند تا از فهرست انتظار حذف و شماره‌اش آزاد شود.
- **Responses:** `200 OK` (`UserResponse`) | `404` («کاربر یافت نشد») | `422` (خطای اعتبارسنجی نقش).

### `GET /api/v1/auth/users` (`FR-038`)
- **Auth:** `admin` only.
- **Query Params:** `page: int = 1`, `page_size: int = 20`, `search: str | None`, `role: UserRole | None`, `is_active: bool | None`.
- **Response (`200 OK`):**
  ```json
  {
    "items": [ { "id": "...", "phone": "...", "full_name": "...", "role": "sales_agent", "is_active": true, "monthly_quota": 50000000 } ],
    "total": 76,
    "page": 1,
    "page_size": 20,
    "total_pages": 4,
    "counts": { "active": 68, "pending": 8 }
  }
  ```

### `POST /api/v1/auth/users` (`FR-037`)
- **Auth:** `admin` only.
- **Request:** `{ "phone": "09123456789", "full_name": "نام کاربر", "role": "sales_agent", "email": null, "monthly_quota": null }`
- **Responses:** `201 Created` (`UserResponse`, `is_active: true`) | `409` («این شماره موبایل قبلاً ثبت شده است») | `422` (اعتبارسنجی شماره موبایل).

### `DELETE /api/v1/auth/users/{user_id}` (`FR-036`)
- **Auth:** `admin` only.
- **Rules:**
  - خود ادمین جاری قابل حذف نیست (`400`: «امکان حذف حساب کاربری خودتان وجود ندارد»).
  - بررسی وجود رکوردهای وابسته (`leads`, `customers`, `companies`, `deals`, `activities`, `automation_rules`, `campaigns`). در صورت > 0: `409 Conflict` با جزئیات فارسی دقیق:
    `"حذف کاربر ممکن نیست: این کاربر دارای X سرنخ، Y مشتری، Z معامله است. ابتدا مالکیت را واگذار یا کاربر را غیرفعال کنید."`
  - در صورت نبود وابستگی: `200 OK` با `{ "message": "کاربر با موفقیت حذف شد" }`.

### `PUT /api/v1/reporting/users/{user_id}/quota` (`FR-002`)
- **Auth:** `admin`, `sales_manager` (مدیر فروش فقط برای `sales_agent`).
- **Request:** `{ "monthly_quota": 150000000 }` (`>= 0`).
- **Response:** `200 OK` (`UserQuotaResponse`) | `403` | `404` | `422`.
- **Frontend Sync:** `edit-user-quota-dialog.tsx` باید دقیقاً همین مسیر را فراخوانی کند (به‌جای `/analytics/quotas/{userId}` ناموجود).

### `POST /api/v1/auth/otp/verify` & `POST /api/v1/auth/refresh` (`FR-004`, `FR-013`)
- `POST /auth/otp/verify`: برای کاربرِ از پیش ثبت‌شده و `is_active == false`، کد `403` با پیام ثابت و شفاف `"حساب کاربری شما در انتظار تایید مدیر سیستم است."` برمی‌گرداند؛ برای ثبت‌نام اولین‌بار پیام `"درخواست ثبت‌نام ثبت شد و در انتظار تایید مدیر سیستم است."`؛ و در تایید موفق هر دو کوکی `peyvand_access` و `peyvand_refresh` را تنظیم می‌کند.
- `POST /auth/refresh`: بدون تغییر مخرب مسیر کوکی؛ در شکست، کد `401` می‌دهد تا کلاینت به `/login?next=...` هدایت شود.

---

## ۲. سرنخ‌ها و فعالیت‌ها (`/api/v1/leads` & `/api/v1/activities`)

### `GET /api/v1/activities` (`FR-006`)
- **Query Params (توسعه):** افزودن `lead_id: UUID | None`, `customer_id: UUID | None`, `deal_id: UUID | None`.
- **Behavior:** در صورت ارسال `lead_id` فقط فعالیت‌های متصل به همان `lead_id` برگردانده می‌شوند.

### `DELETE /api/v1/leads/{lead_id}` (`FR-039`)
- **Auth:** `admin`, `sales_manager` (همه‌ی سرنخ‌ها)؛ `sales_agent` (فقط `lead.assigned_to_id == current_user.id`).
- **Rules:** اگر `lead.status == "converted"` -> `409 Conflict` («امکان حذف سرنخ تبدیل‌شده به مشتری وجود ندارد»).
- **Behavior:** نرم‌حذف (`deleted_at = utcnow()`) و ابطال کش داشبورد/گزارشات.
- **Response:** `200 OK` `{ "message": "سرنخ به سطل بازیافت منتقل شد" }`.

### `POST /api/v1/leads/import` & `GET /api/v1/leads` (`FR-008`)
- `source` در ردیف CSV دقیقاً با مقدار متنی ستون منبع ثبت شود (بدون تبدیل اشتباه به کانال دیگر).
- هر آیتم در `LeadResponse` نام کامل کارشناس تخصیص‌یافته (`assigned_to_name`) را داشته باشد و UI آن را نمایش دهد (هرگز UUID یا هشت‌حرف اول هش نمایش داده نشود).

---

## ۳. مشتریان و تایم‌لاین (`/api/v1/customers`)

### `GET /api/v1/customers/companies/all` (`FR-042`)
- **Existing Endpoint (Verified):** پارامتر `search` در بک‌اند پشتیبانی می‌شود؛ فرانت‌اند موظف است مقدار ورودی جستجو را در query string پاس دهد.

### `DELETE /api/v1/customers/{customer_id}/timeline/{timeline_id}` (`FR-043`)
- **Auth:** `admin`, `sales_manager`, `sales_agent` (در مشتریان مجاز).
- **Rules:**
  - اگر `timeline.type` جزو رویدادهای سیستمی (`stage`, `system`, `audit`, `conversion`) باشد -> `400 Bad Request` («رویدادهای سیستمی قابل حذف نیستند»).
  - اگر کاربر `sales_agent` باشد و `timeline.author_id != current_user.id` -> `403 Forbidden` («شما فقط مجاز به حذف رویدادهای ثبت‌شده توسط خودتان هستید»).
- **Response:** `200 OK` `{ "message": "رویداد تایم‌لاین حذف شد" }`.

---

## ۴. کمپین‌ها و سطل بازیافت (`/api/v1/campaigns` & `/api/v1/trash`)

### `GET /api/v1/campaigns/preview-count` (`FR-010`)
- **Query Params:** `target_type: "customers" | "leads"`, `channel: "sms" | "email" = "sms"`.
- **Response (`200 OK`):**
  ```json
  {
    "total_target": 14538,
    "eligible_count": 312,
    "channel": "email",
    "target_type": "customers"
  }
  ```
  - در حالت `sms`: شمارش رکوردهای فعال با شماره‌ی غیرخالی؛ در حالت `email`: شمارش رکوردهای فعال با `email IS NOT NULL AND email != ''`.

### `DELETE /api/v1/campaigns/{campaign_id}` & `PATCH /api/v1/campaigns/{campaign_id}` (`FR-009`, `FR-040`)
- `PATCH`: برای کمپین‌های `completed` یا `failed` یا `sending` با `409 Conflict` («کمپین ارسال‌شده قابل ویرایش نیست») مسدود می‌شود.
- `DELETE`: برای همه‌ی وضعیت‌ها به‌جز `sending`/`queued`، نرم‌حذف (`deleted_at`) انجام و پیام فارسی صریح انتقال به سطل بازیافت برمی‌گرداند: `{ "message": "کمپین به سطل بازیافت منتقل شد و از بخش سطل بازیافت قابل بازیابی است." }`.

### `GET /api/v1/trash` (`FR-011`, `FR-028`)
- **Query Params:** `page: int = 1`, `page_size: int = 50`, `entity_type: "deal" | "customer" | "lead" | "company" | "campaign" | None`.
- **Response (`200 OK`):**
  ```json
  {
    "items": [
      {
        "id": "...",
        "entity_type": "campaign",
        "title": "کمپین نوروز",
        "detail": "کانال: پیامک | وضعیت: تکمیل‌شده",
        "deleted_at": "2026-11-20T10:00:00+00:00",
        "days_remaining": 24
      }
    ],
    "total": 42,
    "page": 1,
    "page_size": 50,
    "total_pages": 1,
    "counts": {
      "all": 42,
      "deal": 10,
      "customer": 12,
      "lead": 8,
      "company": 7,
      "campaign": 5
    }
  }
  ```
- `POST /api/v1/trash/{entity_type}/{item_id}/restore` و `DELETE /api/v1/trash/{entity_type}/{item_id}/purge`: پشتیبانی از `entity_type = "campaign"` اضافه می‌شود.

---

## ۵. اتومیشن، گزارشات و هوش مصنوعی (`/api/v1/automations`, `/api/v1/reporting`, `/api/v1/ai`)

### `GET /api/v1/automations/{rule_id}/logs` (`FR-041`)
- **Auth:** `admin`, `sales_manager`.
- **Query Params:** `page: int = 1`, `page_size: int = 20`, `status: "executed" | "cancelled" | "failed" | None`.
- **Response (`200 OK`):**
  ```json
  {
    "items": [
      {
        "id": "...",
        "rule_id": "...",
        "entity_id": "...",
        "action_type": "send_sms",
        "status": "executed",
        "reason": null,
        "created_at": "2026-11-26T18:00:00+00:00"
      }
    ],
    "total": 5,
    "page": 1,
    "page_size": 20,
    "total_pages": 1
  }
  ```

### `GET /api/v1/reporting/kpi` (`FR-007`)
- فیلد `active_leads_count` و `new_leads_count` شمارش `Lead.status == "new"` (بدون حذف‌شده‌ها) را برمی‌گردانند تا با برچسب «سرنخ جدید» همخوان باشد؛ در `/dashboard` نیز کارت «سرنخ‌های جدید» با کوئری `/leads?status=new` شمارش می‌شود.

### `POST /api/v1/ai/chat` (`FR-045`)
- **Tool Binding & Execution:** ابزارهای مدیریتی (`get_manager_kpis`, `get_unassigned_leads`) در فهرست ابزارهای قابل فراخوانی برای مدل تعریف می‌مانند تا اگر کاربرِ فاقد دسترسی (`sales_agent`) درخواست مدیریتی بدهد، هم در `action_node` (`graph.py`) و هم درون لایه‌ی ابزار (`registry.py`) کنترل سخت‌گیرانه‌ی RBAC پیش از کوئری اجرا شود و `widget = { "type": "ACCESS_RESTRICTED_CARD", "data": { ... } }` در پاسخ برگردد (با پیام فارسی واضح و بدون دسترسی به داده‌ی واقعی).
