# Research & Architectural Decisions: Role-Based Analytics & Interactive Visual Charts

**Feature Branch**: `013-role-analytics-charts` | **Date**: 2026-11-23

---

## 1. Visualization Rendering Strategy: Native Accessible SVG Components vs External Libraries

### Context & Problem
سیستم نیاز به ۵ شکل نموداری اصلی دارد:
1. **قیف فروش تعاملی (Sales Funnel)**
2. **نمودار دونات / دایره‌ای (Donut Chart)**
3. **نمودار خطی/سطحی روند زمانی (Trend Line & Smooth Area)**
4. **نمودار میله‌ای مقایسه‌ای و انباشته (Grouped & Stacked Bar Chart)**
5. **گیج پیشرفت هدف فردی (Radial & Milestone Progress Gauge)**

پروژه از **React 19** و **Next.js 16** استفاده می‌کند و طبق اصل ششم قانون اساسی (**Ponytail Philosophy**)، اولویت با ویژگی‌های استاندارد پلتفرم، سادگی، حداقل کد ممکن، و پرهیز از افزودن کتابخانه‌های سنگین خارجی است. همچنین اصل دوم قانون اساسی بر سازگاری با سیستم طراحی توکن‌های معنایی Tailwind و جهت‌داری کامل RTL تأکید دارد.

### Decision
پیاده‌سازی کامپوننت‌های ماژولار و قابل استفاده مجدد مبتنی بر **Native Scalable Vector Graphics (SVG)** در مسیر `@/components/charts/`:
- `FunnelChart`: محاسبه عرض ذوزنقه‌ها، نسبت ریزش مرحله به مرحله، و رندر SVG با رنگ‌های معنایی.
- `DonutChart`: محاسبه زوایای کمان با ریاضیات مثلثاتی استاندارد SVG (`stroke-dasharray` / `path`) همراه با مرکز توخالی برای نمایش مجموع.
- `TrendAreaChart`: بسط الگوی موفق موجود در `reporting/page.tsx` با خطوط گرید، گرادیان پرشونده، و نقاط تعاملی Hover.
- `BarChart`: رندر ستون‌های مقایسه‌ای عمودی یا افقی با انیمیشن CSS روان و برچسب‌های فارسی.
- `GaugeChart`: نیم‌دایره یا حلقه پیشرفت سهمیه تومانی کارشناس با درصد تحقق.

### Rationale
- **سازگاری ۱۰۰٪ با React 19**: هیچ خطای ناسازگاری یا تداخل Peer Dependency با React 19 ندارد (برخلاف بسیاری از پکیج‌های شخص ثالث نظیر نسخه‌های قدیمی Recharts).
- **حجم صفر پکیج (Zero Bundle Overhead)**: نیازی به اضافه کردن حتی ۱ مگابایت کتابخانه به باندل فرانت‌اند نیست.
- **عملکرد رندرینگ آنی (<10ms)**: نمودارها بدون Layout Shift و بدون نیاز به کدهای سنگین محاسباتی کلاینت رندر می‌شوند.
- **سازگاری کامل با استایلینگ توکن‌های معنایی و تم تیره/روشن**: استفاده مستقیم از متغیرهای CSS و کلاس‌های Tailwind (`text-primary`, `bg-card`, `fill-current`, `text-success`).
- **جهت‌داری بومی RTL و فونت وزیرمتن**: متون و ارقام مستقیماً با کلاس‌های `font-vazirmatn` و اعداد فارسی `ss01` رندر می‌شوند.

### Alternatives Considered
- **Recharts / Chart.js**: کتابخانه‌های رایج، اما در محیط‌های با وابستگی بالا با React 19 چالش‌های نسخه دارند و نیازمند کدهای wrapper زیادی برای RTL و فونت فارسی هستند.
- **D3.js**: بسیار سنگین و پیچیده برای نیازهای فعلی (نقض اصل Ponytail).

---

## 2. Real-Time Analytics Streaming (SSE) & Caching Strategy

### Context & Problem
طبق تصمیم شماره ۴ در بخش شفاف‌سازی (Clarifications)، نمودارها و داشبوردها در زمان باز بودن صفحه باید تغییرات پایپ‌لاین، معاملات و فعالیت‌ها را به صورت خودکار و بدون نیاز به رفرش دستی دریافت کنند. در عین حال، کوئری‌های تحلیلی سنگین نباید پایگاه داده را دچار افت کارایی کنند.

### Decision
1. **کانال رویداد زنده (Server-Sent Events)**:
   - افزودن اندپوینت `GET /api/v1/reporting/stream` مبتنی بر FastAPI `StreamingResponse`.
   - استفاده از **Redis Pub/Sub** با کانال `reporting:events`.
   - به محض ثبت یا به‌روزرسانی معامله (`deal_service.py`) یا تغییر وضعیت فعالیت (`activity_service.py`)، یک رویداد سبک `{ "type": "reporting_updated", "timestamp": ... }` در کانال منتشر می‌شود.
2. **کشینگ دو لایه در بک‌اند و فرانت‌اند**:
   - در بک‌اند: کش ۶۰ ثانیه‌ای خروجی گزارشات در Redis با کلیدهای `reporting:*` و ابطال هوشمند به محض تغییر داده‌ها.
   - در فرانت‌اند: هوک `useReportingStream()` به رویداد گوش می‌دهد و کلیدهای کوئری مربوطه در TanStack Query را با `queryClient.invalidateQueries({ queryKey: ["reporting-...", "pipeline-board"] })` بازخوانی نرم (Refetch در پس‌زمینه) می‌کند.

### Rationale
- هماهنگی کامل با معماری صف و رویدادهای موجود (که پیش‌تر در ماژول کمپین‌ها پیاده‌سازی شده بود).
- کمترین بار شبکه (فقط یک پیام چند بایتی در لحظه تغییر ارسال می‌شود، نه بار محاسباتی دائمی).

---

## 3. Dual-Action Interaction Flow (Hover Tooltip & Click-to-Filter)

### Context & Problem
طبق تصمیم شماره ۱ شفاف‌سازی، کاربران نباید صرفاً بیننده نمودارها باشند، بلکه نمودار باید ابزار ناوبری و اقدام سریع باشد.

### Decision
- **رویداد Hover**: رندر کامپوننت شناور Tooltip متصل به مختصات ماوس/لمس شامل برچسب فارسی، مبلغ تومانی، تعداد و درصد.
- **رویداد Click**: فراخوانی متد `onClick` که با `router.push(...)` کاربر را به مقصد هدایت می‌کند:
  - کلیک روی مرحله قیف فروش: هدایت به `/pipeline` با فیلتر مرحله انتخابی یا `/deals?stage_id=...`
  - کلیک روی نمودار دونات دلایل باخت: هدایت به `/pipeline?status=lost`
  - کلیک روی ستون کارشناس در لیدربورد: هدایت به کارتابل یا معاملات مرتبط با همان کارشناس (برای مدیران).

---

## 4. Sales Target / Quota Data Model & Management

### Context & Problem
طبق تصمیم شماره ۲ شفاف‌سازی، مدیر فروش باید بتواند برای هر کارشناس سهمیه فروش ماهانه تومانی تعیین کند و در صورت خالی بودن، یک مقدار پیش‌فرض شرکتی ملاک قرار گیرد.

### Decision
1. افزودن ستون اختیاری `monthly_quota` از نوع عددی (`Numeric(15, 2)`، پیش‌فرض `None`) به جدول `users`.
2. ایجاد مایگریشن Alembic ترتیبی `0005_user_monthly_quota_and_system_settings.py` با `upgrade()` و `downgrade()`.
3. گسترش اسکیمای کاربری (`UserResponse`, `UserUpdateRequest`) در پایدنتیک و افزودن کنترل سهمیه در تب مدیریت کاربران برای نقش‌های `admin` و `sales_manager`.
4. مقدار پیش‌فرض شرکتی در تنظیمات (مثلاً ۵۰,۰۰۰,۰۰۰ تومان به عنوان پیش‌فرض) در صورت خالی بودن مقدار کاربر اعمال می‌شود.

---

## 5. Chart Image Export (PNG/SVG)

### Context & Problem
طبق تصمیم شماره ۵ شفاف‌سازی، مدیران نیاز دارند با یک کلیک تصویر هر نمودار را با کیفیت بالا به صورت فایل مجزا (PNG یا SVG) ذخیره کنند.

### Decision
پیاده‌سازی هلپر سبک کلاینت در `@/lib/chart-export.ts`:
- **خروجی SVG**: سریال‌سازی عنصر SVG با `new XMLSerializer().serializeToString(svgElement)` و دانلود آنی به صورت فایل `.svg`.
- **خروجی PNG**: رندر کردن بایت‌های SVG روی یک `<canvas>` مخفی درون مرورگر و استخراج تصویر با `canvas.toDataURL("image/png")` بدون نیاز به کتابخانه‌های سنگین خارجی (نظیر html2canvas).
- تعبیه دکمه در هدر کارت‌های نمودار با آیکون دانلود و منوی ساده انتخاب فرمت (SVG / PNG).
