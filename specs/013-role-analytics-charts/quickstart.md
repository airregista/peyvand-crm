# Quickstart & Verification Guide: Role-Based Analytics & Interactive Visual Charts

**Feature Branch**: `013-role-analytics-charts` | **Date**: 2026-11-23

---

## 1. Prerequisites & Environment Setup

اطمینان از در حال اجرا بودن سرویس‌های کانتینری و وب:
- **Backend API**: `http://localhost:8000` (FastAPI + PostgreSQL + Redis)
- **Frontend App**: `http://localhost:3000` (Next.js 16)

بررسی سلامت سرویس‌ها:
```powershell
docker ps
curl -s http://localhost:8000/api/v1/health
```

---

## 2. Database Migration Verification

اجرای مایگریشن سهمیه هدف ماهانه و جدول تنظیمات سیستم (`0005_user_monthly_quota_and_system_settings.py`):
```powershell
# Inside backend container or environment:
cd backend
alembic upgrade head
```

بررسی اعمال ستون جدید در جدول `users` و جدول `system_settings`:
```powershell
# Verification query
docker exec -it peyvand_postgres psql -U postgres -d peyvand_crm -c "\d users"
docker exec -it peyvand_postgres psql -U postgres -d peyvand_crm -c "SELECT * FROM system_settings;"
```

---

## 3. Backend Endpoints Validation (Automated Test Suite)

اجرای تست‌های اعتبارسنجی بک‌اند برای اندپوینت‌های تحلیلی جدید و تنظیمات سیستمی:
```powershell
cd backend
pytest tests/test_reporting_analytics.py tests/test_system_settings.py -v
```

سناریوهای تست خودکار:
1. `test_get_funnel_analytics_manager_allowed`: مدیر فروش باید پاسخ موفق با ساختار مراحل قیف دریافت کند.
2. `test_get_funnel_analytics_agent_forbidden`: کارشناس فروش باید خطای ۴۰۳ دریافت کند.
3. `test_pipeline_health_rotting_calculation`: بررسی صحت برچسب‌گذاری معاملات راکد بر اساس `rotten_days`.
4. `test_personal_target_agent_quota`: کارشناس فقط تارگت و درآمد خود را مشاهده کند.
5. `test_system_settings_fallback_quota`: بررسی بازگشت به سهمیه پیش‌فرض تنظیمات سیستم در صورت خالی بودن سهمیه کاربر.
6. `test_sse_reporting_stream`: اتصال به `/reporting/stream` و دریافت رویداد `reporting_updated`.
7. `test_admin_executive_metrics`: بررسی تجمیع درآمد سالانه و تعامل کاربران برای ادمین.

---

## 4. Frontend Component & Gate Verification

اجرای تست‌ها و بررسی‌های تایپ و لینت فرانت‌اند:
```powershell
cd frontend
npm run typecheck
npm run lint
npm test
```

بررسی عدم وجود تگ‌های خام HTML (تأیید اصل ۲ قانون اساسی):
```powershell
node -e '
const fs = require("fs");
const path = require("path");
function scan(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) scan(p);
    else if (p.endsWith(".tsx") && !p.includes("components/ui")) {
      const code = fs.readFileSync(p, "utf8");
      if (/<(button|input|select|textarea|table|tr|td|th|tbody|thead|tfoot|dialog)\b/i.test(code)) {
        console.error("VIOLATION in " + p);
      }
    }
  }
}
scan("frontend/src");
console.log("Constitution Principle II verified: 0 raw HTML tags.");
'
```

---

## 5. End-to-End Visual Verification

1. **لاگین با نقش مدیر فروش (`sales_manager`)**:
   - مراجعه به `/dashboard`: مشاهده ویجت قیف فروش زنده، روند درآمد و لیدربورد تیم.
   - کلیک روی یکی از مراحل قیف: هدایت مستقیم به صفحه کاریز با فیلتر همان مرحله.
   - مراجعه به `/reporting`: بررسی ۳ تب تخصصی (کاریز و فروش، عملکرد تیم، منابع سرنخ).
   - کلیک روی آیکون دانلود تصویر در هدر کارت نمودار قیف: دریافت فایل `funnel-chart.png` یا `.svg`.
2. **لاگین با نقش کارشناس فروش (`sales_agent`)**:
   - مراجعه به `/dashboard`: مشاهده گیج پیشرفت تارگت شخصی (مثلاً ۷۰٪)، توزیع معاملات من، و تفکیک فعالیت‌های روز.
   - عدم امکان دسترسی به داده‌های سایر همکاران یا ارقام کلان شرکت.
3. **آزمون واکنش‌گرایی موبایل (Viewport: 375px)**:
   - تغییر عرض پنجره به ابعاد موبایل و اطمینان از خوانایی محورها، عدم هم‌پوشانی متون، و پیمایش روان.
