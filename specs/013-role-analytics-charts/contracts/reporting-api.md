# API Contract: Reporting & Analytics Endpoints

**Base Path**: `/api/v1/reporting` | **Version**: 1.0.0

---

## ۰. قرارداد عمومی خطاهای سیستم (Standard Error Responses)

کلیه پاسخ‌های خطا طبق اصول معماری کدبیس و اصل قانون اساسی، پیام‌های کاربر-محور فارسی با ساختار شیء JSON حاوی کلید `detail` دارند:

```json
{
  "detail": "پیام خطای فارسی قابل فهم برای کاربر"
}
```

- **400 Bad Request**: فرمت درخواست یا پارامترهای ورودی نامعتبر است (`{"detail": "فرمت شناسه یا پارامترهای ارسالی نامعتبر است"}`).
- **401 Unauthorized**: کاربر احرازهویت نشده یا توکن JWT منقضی است (`{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`).
- **403 Forbidden**: عدم داشتن نقش یا سطح دسترسی مجاز برای منبع درخواستی (`{"detail": "شما مجوز دسترسی به این بخش را ندارید"}`).
- **404 Not Found**: منبع یا شناسه درخواستی در پایگاه داده وجود ندارد (`{"detail": "منبع مورد نظر یافت نشد"}`).
- **422 Unprocessable Entity**: شکست اعتبارسنجی مقادیر اسکیمای پایدنتیک (`{"detail": "مقادیر ارسالی معتبر نیستند"}`).

---

## 1. `GET /api/v1/reporting/funnel`
دریافت آمار قیف فروش کاریز شامل مراحل، ارزش، تعداد و نرخ گذر/ریزش.

- **Access**: `admin`, `sales_manager`
- **Query Parameters**:
  - `pipeline_id` (UUID, optional): شناسه کاریز (در صورت خالی بودن، اولین کاریز پیش‌فرض)
  - `from_date` (ISO-8601 datetime, optional)
  - `to_date` (ISO-8601 datetime, optional)
- **Response 200 OK**:
  ```json
  {
    "pipeline_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "pipeline_name": "کاریز فروش مستقیم",
    "total_deals": 42,
    "total_pipeline_value": 3850000000.0,
    "overall_conversion_rate": 28.5,
    "stages": [
      {
        "stage_id": "c1a2b3c4-1111-4444-8888-000000000001",
        "stage_name": "سرنخ ورودی",
        "order": 1,
        "deals_count": 20,
        "total_value": 1500000000.0,
        "pass_through_rate": 70.0,
        "drop_off_rate": 30.0
      },
      {
        "stage_id": "d1a2b3c4-2222-4444-8888-000000000002",
        "stage_name": "جلسه و مذاکره",
        "order": 2,
        "deals_count": 14,
        "total_value": 1400000000.0,
        "pass_through_rate": 60.0,
        "drop_off_rate": 40.0
      },
      {
        "stage_id": "e1a2b3c4-3333-4444-8888-000000000003",
        "stage_name": "ارسال پیش‌فاکتور",
        "order": 3,
        "deals_count": 8,
        "total_value": 950000000.0,
        "pass_through_rate": 75.0,
        "drop_off_rate": 25.0
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش `sales_agent`)
  - `404 Not Found`: `{"detail": "کاریز مورد نظر یافت نشد"}` (در صورت ارسال `pipeline_id` نامعتبر)

---

## 2. `GET /api/v1/reporting/pipeline-health`
دریافت شاخص سلامت کاریز و وضعیت فرسودگی (Rotting) به تفکیک مراحل.

- **Access**: `admin`, `sales_manager`
- **Query Parameters**:
  - `pipeline_id` (UUID, optional)
- **Response 200 OK**:
  ```json
  {
    "total_open_deals": 42,
    "total_rotten_deals": 7,
    "total_rotten_value": 520000000.0,
    "stages": [
      {
        "stage_id": "c1a2b3c4-1111-4444-8888-000000000001",
        "stage_name": "سرنخ ورودی",
        "rotten_days_threshold": 3,
        "total_deals": 20,
        "rotten_deals_count": 4,
        "rotten_deals_value": 220000000.0,
        "healthy_deals_count": 16,
        "healthy_deals_value": 1280000000.0,
        "rotting_percentage": 20.0
      }
    ]
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش `sales_agent`)
  - `404 Not Found`: `{"detail": "کاریز مورد نظر یافت نشد"}`

---

## 3. `GET /api/v1/reporting/lost-reasons`
تحلیل و تفکیک علل شکست و باخت معاملات.

- **Access**: `admin`, `sales_manager`
- **Query Parameters**:
  - `from_date` (ISO-8601, optional)
  - `to_date` (ISO-8601, optional)
- **Response 200 OK**:
  ```json
  [
    {
      "reason": "قیمت بالا",
      "count": 12,
      "total_lost_value": 850000000.0,
      "percentage": 42.8
    },
    {
      "reason": "خرید از رقیب",
      "count": 8,
      "total_lost_value": 600000000.0,
      "percentage": 28.5
    },
    {
      "reason": "انصراف مشتری از پروژه",
      "count": 5,
      "total_lost_value": 320000000.0,
      "percentage": 17.8
    },
    {
      "reason": "عدم پاسخگویی در پیگیری",
      "count": 3,
      "total_lost_value": 150000000.0,
      "percentage": 10.9
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش `sales_agent`)

---

## 4. `GET /api/v1/reporting/lead-sources`
سهم منابع ورودی سرنخ‌ها و نرخ تبدیل آنها به مشتری.

- **Access**: `admin`, `sales_manager`
- **Query Parameters**:
  - `from_date` (ISO-8601 datetime, optional): ابتدای بازه زمانی فیلتر
  - `to_date` (ISO-8601 datetime, optional): انتهای بازه زمانی فیلتر
- **Response 200 OK**:
  ```json
  [
    {
      "source": "وب‌سایت",
      "total_leads": 45,
      "converted_leads": 18,
      "conversion_rate_percentage": 40.0
    },
    {
      "source": "معرف / ارجاع",
      "total_leads": 20,
      "converted_leads": 12,
      "conversion_rate_percentage": 60.0
    },
    {
      "source": "نمایشگاه",
      "total_leads": 35,
      "converted_leads": 7,
      "conversion_rate_percentage": 20.0
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش `sales_agent`)

---

## 5. `GET /api/v1/reporting/personal-target`
شاخص سهمیه فروش ماهانه فردی برای کارشناس یا کاربر جاری.

- **Access**: `sales_agent`, `sales_manager`, `admin` (کارشناس فقط داده‌های خود را می‌بیند)
- **Query Parameters**:
  - `user_id` (UUID, optional): شناسه کاربر هدف (صرفاً برای `admin` و `sales_manager` جهت مشاهده هدف کارشناس مشخص؛ در صورت فراخوانی توسط `sales_agent` نادیده گرفته شده و صرفاً تارگت کارشناس جاری بازگردانده می‌شود).
- **Response 200 OK**:
  ```json
  {
    "user_id": "a8e91234-5678-4abc-9def-0123456789ab",
    "full_name": "سارا محمدی",
    "monthly_quota": 80000000.0,
    "is_custom_quota": true,
    "won_revenue": 56000000.0,
    "won_deals_count": 4,
    "target_progress_percentage": 70.0,
    "days_remaining": 9,
    "status": "on_track"
  }
  ```
- **محاسبه وضعیت پیشرفت (`status`)**:
  - `achieved`: در صورتی که `won_revenue >= monthly_quota` باشد.
  - `on_track`: در صورتی که `target_progress_percentage >= (days_passed / days_in_month) * 100` باشد (سرعت تحقق فروش متناسب یا جلوتر از زمان تقویمی ماه؛ با اندیس ۱-پایه تقویم شمسی به عنوان مثال روز اول ماه = ۱).
  - `behind`: در غیر این صورت.
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`

---

## 6. `GET /api/v1/reporting/stream`
جریان زنده SSE برای دریافت رویدادهای تغییر داده‌های تحلیلی.

- **Access**: کلیه کاربران احرازهویت‌شده
- **Protocol**: Server-Sent Events (`text/event-stream`)
- **Event format**:
  ```text
  event: reporting_updated
  data: {"type": "reporting_updated", "scope": "deals", "timestamp": "2026-11-23T12:00:00Z"}
  ```
- **Scopes**: `"deals" | "activities" | "leads" | "settings"`
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`

---

## 7. `PUT /api/v1/reporting/users/{user_id}/quota`
تنظیم یا ویرایش سهمیه ماهانه فروش (به تومان) برای یک کاربر خاص توسط مدیر یا مدیر فروش.

> **نکته امنیتی و انطباق با اصل ۳ قانون اساسی (D1)**: اندپوینت عمومی `PATCH /api/v1/auth/users/{user_id}` به دلیل دارا بودن فیلدهای تغییر نقش (`role`) و وضعیت کاربر (`is_active`) انحصاراً در اختیار `admin` باقی می‌ماند تا از آسیب‌پذیری ارتقای دسترسی (Privilege Escalation) توسط مدیر فروش جلوگیری شود. این روت اختصاصی منحصراً فیلد `monthly_quota` را دریافت و به‌روزرسانی می‌کند.
> 
> **قانون کنترل دسترسی مدیر فروش**: نقش `sales_manager` منحصراً مجاز به تعیین یا تغییر سهمیه کاربرانی است که نقش آنها `sales_agent` باشد. تلاش مدیر فروش برای تغییر سهمیه کاربر Admin یا مدیر فروش دیگر با خطای `403 Forbidden` مسدود می‌گردد. کاربر Admin مجاز به ویرایش سهمیه کلیه کاربران است.

- **Access**: `admin`, `sales_manager` (تنها برای کاربران با نقش `sales_agent`)
- **Request Body (`UserQuotaUpdateRequest`)**:
  ```json
  {
    "monthly_quota": 90000000.0
  }
  ```
- **Response 200 OK (`UserQuotaResponse`)**:
  ```json
  {
    "user_id": "a8e91234-5678-4abc-9def-0123456789ab",
    "full_name": "سارا محمدی",
    "monthly_quota": 90000000.0,
    "updated_at": "2026-11-23T12:00:00Z"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "مدیر فروش تنها مجاز به تغییر سهمیه کارشناسان فروش است"}` (در صورت تلاش مدیر فروش برای تغییر سهمیه کاربران غیر کارشناس، یا دسترسی توسط کارشناس فروش)
  - `404 Not Found`: `{"detail": "کاربر مورد نظر یافت نشد"}`
  - `422 Unprocessable Entity`: `{"detail": "مبلغ سهمیه باید بزرگتر از صفر باشد"}` (در صورت ارسال مقدار صفر یا منفی)

---

## 8. `GET /api/v1/reporting/admin-executive`
شاخص‌های کلان داشبورد مدیر ارشد شامل رشد درآمد تجمعی و مشارکت کاربران در پلتفرم.

- **Access**: `admin`
- **Query Parameters**: هیچ (تحلیل سال جاری و ۷ روز گذشته)
- **Response 200 OK**:
  ```json
  {
    "total_won_revenue_ytd": 4850000000.0,
    "total_open_pipeline_value": 7200000000.0,
    "active_users_7d_count": 8,
    "system_health_status": "healthy",
    "monthly_trends": [
      {
        "month_name": "فروردین",
        "year_month": "1403-01",
        "revenue": 350000000.0,
        "cumulative_revenue": 350000000.0,
        "deals_count": 6
      },
      {
        "month_name": "اردیبهشت",
        "year_month": "1403-02",
        "revenue": 520000000.0,
        "cumulative_revenue": 870000000.0,
        "deals_count": 9
      }
    ],
    "user_adoption": [
      {
        "user_id": "a8e91234-5678-4abc-9def-0123456789ab",
        "full_name": "سارا محمدی",
        "role": "sales_agent",
        "actions_count_7d": 45,
        "last_active_at": "2026-11-23T11:40:00Z"
      }
    ]
  }
  ```
- **فرمول و آستانه‌های تعیین شاخص سلامت سیستم (`system_health_status`)**:
  - نسبت فرصت‌های راکد = `(تعداد فرصت‌های راکد باز / کل فرصت‌های باز) * 100`
  - `healthy`: نسبت فرصت‌های راکد کمتر از ۱۵٪ و تعداد کاربران فعال ۷ روز اخیر (`active_users_7d_count`) بزرگتر از ۰.
  - `warning`: نسبت فرصت‌های راکد بین ۱۵٪ تا ۳۰٪.
  - `critical`: نسبت فرصت‌های راکد بزرگتر از ۳۰٪ یا عدم فعالیت هیچ کاربر در ۷ روز اخیر (`active_users_7d_count == 0`).
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش‌های غیر Admin)

---

## 9. `System Settings API` (`/api/v1/admin/settings`)
مدیریت تنظیمات سراسری سیستم از جمله سهمیه پیش‌فرض فروش ماهانه شرکت.

### 9.1. `GET /api/v1/admin/settings`
دریافت لیست کلیه تنظیمات سراسری سیستم.

- **Access**: `admin`
- **Response 200 OK**:
  ```json
  [
    {
      "key": "default_monthly_quota",
      "value": {
        "amount": 50000000.0,
        "currency": "toman"
      },
      "description": "سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان",
      "updated_at": "2026-11-23T10:00:00Z"
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای کاربران غیر Admin)

### 9.2. `PUT /api/v1/admin/settings/{key}`
به‌روزرسانی یک تنظیم سیستمی (مانند تغییر سهمیه پیش‌فرض فروش).

- **Access**: `admin`
- **Request Body**:
  ```json
  {
    "value": {
      "amount": 60000000.0,
      "currency": "toman"
    },
    "description": "سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان"
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "key": "default_monthly_quota",
    "value": {
      "amount": 60000000.0,
      "currency": "toman"
    },
    "description": "سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان",
    "updated_at": "2026-11-23T12:30:00Z"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای کاربران غیر Admin)
  - `404 Not Found`: `{"detail": "تنظیم سیستمی مورد نظر یافت نشد"}`
  - `422 Unprocessable Entity`: `{"detail": "مقادیر ارسالی معتبر نیستند"}`

---

## 10. `GET /api/v1/reporting/team-performance`
دریافت آمار مقایسه‌ای عملکرد کارشناسان فروش (درآمد محقق‌شده، تعداد معاملات بسته‌شده، تعداد فعالیت‌ها و درصد تحقق تارگت).

- **Access**: `admin`, `sales_manager`
- **Query Parameters**:
  - `from_date` (ISO-8601 datetime, optional): ابتدای بازه زمانی فیلتر
  - `to_date` (ISO-8601 datetime, optional): انتهای بازه زمانی فیلتر
- **Response 200 OK**:
  ```json
  [
    {
      "user_id": "a8e91234-5678-4abc-9def-0123456789ab",
      "full_name": "سارا محمدی",
      "won_revenue": 56000000.0,
      "won_deals_count": 4,
      "activities_count": 32,
      "monthly_quota": 80000000.0,
      "target_progress_percentage": 70.0
    },
    {
      "user_id": "b9f01234-5678-4abc-9def-0123456789cd",
      "full_name": "علی رضایی",
      "won_revenue": 45000000.0,
      "won_deals_count": 3,
      "activities_count": 28,
      "monthly_quota": 50000000.0,
      "target_progress_percentage": 90.0
    }
  ]
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`
  - `403 Forbidden`: `{"detail": "شما مجوز دسترسی به این بخش را ندارید"}` (برای نقش `sales_agent`)

---

## 11. `GET /api/v1/reporting/my-activity-breakdown`
تفکیک فعالیت‌های کارشناس جاری بر اساس نوع (تماس، جلسه، وظیفه، یادداشت) و وضعیت انجام/معوق.

- **Access**: `sales_agent`, `sales_manager`, `admin` (کارشناس فروش منحصراً به فعالیت‌های اختصاص‌یافته به خود دسترسی دارد)
- **Query Parameters**:
  - `from_date` (ISO-8601 datetime, optional): ابتدای بازه زمانی (پیش‌فرض: ابتدای ماه جاری شمسی)
  - `to_date` (ISO-8601 datetime, optional): انتهای بازه زمانی
- **Response 200 OK**:
  ```json
  {
    "user_id": "a8e91234-5678-4abc-9def-0123456789ab",
    "full_name": "سارا محمدی",
    "calls_count": 14,
    "meetings_count": 8,
    "tasks_count": 6,
    "notes_count": 4,
    "total_completed": 22,
    "total_overdue": 6
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: `{"detail": "اعتبارسنجی ناموفق بود؛ لطفاً مجدداً وارد شوید"}`

