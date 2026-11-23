# Feature Specification: Complete Visual Overhaul & Contrast Restoration for CRM Dashboard Charts

**Feature Branch**: `015-charts-visual-overhaul`

**Created**: 2026-11-23

**Status**: Draft

**Input**: User description: "نگاه کن هنوز ظاهر خوبی ندارند اصلا از speckit استفاده کن همه چیز قاطیه" همراه با اسکرین‌شات زنده از داشبورد مدیریتی سامانه پیوند شامل ۴ کارت نمودار (مشارکت کاربران، روند تجمعی درآمد سالانه، عملکرد مقایسه‌ای کارشناسان، و قیف فروش کاریز).

---

## Executive Summary & Visual Audit Findings

بازرسی دقیق تصویر ارسالی از نمای زنده داشبورد (`/dashboard`) نشان‌دهنده چند ایراد حاد بصری و رندرینگ است که تجربه کاربری را به شدت مخدوش کرده است:

1. **بریدگی شدید متون در نمودارهای میله‌ای مقایسه‌ای (`BarChart`)**:
   - در کارت «مشارکت و اقدامات کاربران» و کارت «عملکرد مقایسه‌ای کارشناسان فروش»، نام کاربران و عناوین به ۱ یا ۲ حرف بریده شده‌اند (مانند «ام»، «مد»، «کار»، «سا») و در انتهای سطر ارقام و برچسب‌ها به نشانه‌های نامفهوم نظیر `(=` تبدیل شده‌اند.
   - **علت ریشه‌ای**: استفاده از تگ‌های متنی `<text>` درون وکتور SVG در شرایط راست‌به‌چپ (RTL) به دلیل خطاهای محاسباتی bidi و عدم هماهنگی فونت و viewBox در مرورگرهای کرومیوم باعث بیرون افتادن و بریده‌شدن رشته‌های فارسی می‌شود.
   - **راهکار اصولی و قطعی**: بازنویسی کامپوننت `BarChart` به صورت المان‌های معنایی HTML/CSS نیتیو با کامپوننت‌های شادسن و ابزارهای استاندارد Tailwind (سربرگ فلکس شامل نام کامل و ارقام در ردیف بالا، نوار پیشرفت افقی تمام‌عرض در ردیف پایین). این ساختار ۱۰۰٪ ریسک بریدگی متن فارسی را از بین برده و نمایش روان در تمام اندازه‌های صفحه را تضمین می‌کند.

2. **کنتراست ضعیف، متون ناخوانا و نازیبا در قیف فروش کاریز (`FunnelChart`)**:
   - گرادیان پس‌زمینه ذوزنقه‌ها دارای طیف تیره زیتونی مایل به مشکی است که باعث شده متن عنوان مراحل («تماس و کشف نیاز»، «ارائه دموی محصول») با رنگ مشکی روی زمینه تیره عملاً ناخوانا شود.
   - ارقام ریالی زیر عنوان («۷۴۱,۰۴۵,۶۴۵ تومان») با رنگ خاکستری کم‌رنگ روی زمینه سبز روشن قرار گرفته و کنتراست لازم را از دست داده است.
   - متون تبدیل و ریزش در حدفاصل مراحل به صورت یک رشته متنی فشرده و بدقواره («تبدیل: ۶۲٪ ریزش: ۳۸٪») معلق مانده است.
   - **راهکار اصولی**: بازطراحی قیف فروش با کنتراست تضمین‌شده WCAG AA (متن‌های خوانا، کارت‌های تمیز، نشانگرهای اتصال کپسولی شکیل و تقارن هندسی چشم‌نواز).

3. **خوانایی ارقام محور در نمودار روند درآمد (`TrendAreaChart`)**:
   - ارقام محور عمودی بسیار کوچک بوده و در تراز صفر ریال با خط مبدا و نام نخستین ماه («فروردین») تداخل پیدا می‌کنند.
   - **راهکار اصولی**: اصلاح کامل حاشیه‌ها، شفافیت خطوط گرید و فاصله‌گذاری آزاد برای خوانایی مبالغ میلیونی و میلیاردی به تومان.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full Name Visibility & Anti-Truncation in Performance Bar Charts (Priority: P1) 🎯 MVP

به عنوان مدیر فروش یا مدیر سیستم، می‌خواهم در نمودارهای «عملکرد مقایسه‌ای کارشناسان» و «مشارکت کاربران»، نام کامل افراد (مثلاً «کارشناس تست یک»، «امیرحسین رضایی») و مبالغ تحقق‌یافته و تعداد اقدامات به طور کامل، واضح و بدون بریدگی حتی یک حرف نمایش داده شوند.

**Why this priority**: بریدگی نام‌ها به ۲ حرف و مقادیر به نشانه‌های گنگ، نمودار را کاملاً غیرقابل استفاده و مخدوش کرده است.

**Independent Test**: بارگذاری داشبورد با نام‌های طولانی فارسی و ارقام میلیونی؛ تأیید اینکه تمامی نام‌ها با فونت زیبای وزیرمتن در بالای میله قرار گرفته و نوار پیشرفت به صورت تمام‌عرض زیر آن با پرشدگی صحیح و خط سهمیه نمایش می‌یابد.

**Acceptance Scenarios**:

1. **Given** کارشناس دارای نام طولانی مانند «کارشناس تست یک (127376f)» است، **When** کارت عملکرد در داشبورد یا گزارشات بارگذاری می‌شود، **Then** نام به صورت کامل در سمت راست ردیف بالای نوار نمایش می‌یابد و هیچ حرفی بریده نمی‌شود.
2. **Given** کارشناس دارای مبلغ فروش و تعداد فعالیت است، **When** ردیف رندر می‌شود، **Then** مبلغ تومانی و تعداد فعالیت در سمت چپ بالای نوار پیشرفت با کنتراست واضح نمایش داده می‌شوند.
3. **Given** کاربر روی ردیف ماوس را حرکت می‌دهد، **Then** ردیف با پس‌زمینه ملایم برجسته شده و پنجره شناور (Tooltip) جزئیات کامل تارگت و درصد را نمایش می‌دهد.
4. **Given** تعداد افراد تیم بیش از ۱۰ نفر است، **Then** به صورت پیش‌فرض ۱۰ نفر برتر نمایش داده شده و کلید «مشاهده همه» کانتینر اسکرول روان را فعال می‌سازد.

---

### User Story 2 - High-Contrast & Elegant Sales Funnel Redesign (Priority: P1)

به عنوان مدیر فروش، می‌خواهم نمودار قیف فروش کاریز دارای رنگ‌بندی شفاف با کنتراست بالا، متون کاملاً خوانا، ارقام ریالی تفکیک‌شده و نشانگرهای کپسولی شکیل در حدفاصل مراحل باشد تا گلوگاه‌های فروش بلافاصله و با زیبایی بصری مشخص شوند.

**Why this priority**: قیف فروش هسته تصمیم‌گیری کاریز است و ناخوانا بودن متون تیره روی زمینه تیره یا ظاهر شلخته، تجربه بصری کاربر را تنزل داده است.

**Independent Test**: مشاهده قیف فروش در داشبورد؛ تمامی عناوین مراحل با کنتراست بالا و ارقام مالی با فونت واضح و نشانگرهای اتصال کپسولی شامل آیکون فلش رو به پایین و درصدهای رنگی مجزا نمایش می‌یابند.

**Acceptance Scenarios**:

1. **Given** کاریز فروش دارای چندین مرحله است، **When** قیف فروش رندر می‌شود، **Then** نام هر مرحله با متن تیره پررنگ روی زمینه ملایم و خوانا با نسبت کنتراست حداقل ۴.۵:۱ (WCAG AA) نمایش می‌یابد.
2. **Given** در حدفاصل هر دو مرحله متوالی، **When** نرخ تبدیل و ریزش محاسبه می‌شود، **Then** یک کپسول زیبا با حاشیه، پس‌زمینه روشن کارت، آیکون جهت‌نما و دو شاخص مجزا (سبز برای گذر، قرمز/خاکستری برای ریزش) در مرکز فاصله دو مرحله قرار می‌گیرد.
3. **Given** کاربر روی یکی از مراحل کلیک می‌کند، **Then** ناوبری به بورد کاریز با فیلتر مرحله متناظر به درستی انجام می‌پذیرد.

---

### User Story 3 - Clean Monetary Axes & Spacious Revenue Trend Chart (Priority: P2)

به عنوان مدیر ارشد سیستم، می‌خواهم در نمودار روند درآمد تجمعی سالانه، ارقام میلیونی و میلیاردی محور عمودی با فاصله استاندارد از خطوط و نقاط نمودار قرار گیرند و خط صفر مبدا روی نوشته‌های محور یا ماه‌ها نیفتد.

**Why this priority**: گزارش‌های مالی باید خوانایی بدون خطا و ظاهری استاندارد و متناسب با ابعاد کارت داشته باشند.

**Independent Test**: مشاهده نمودار روند درآمد در کارت داشبورد؛ ارقام محور عمودی در سمت چپ دارای حاشیه آزاد بوده و خطوط گرید افقی با شفافیت ملایم بدون تداخل با برچسب ماه‌ها رسم شده‌اند.

**Acceptance Scenarios**:

1. **Given** داده‌های درآمد ماهانه و تجمعی شرکت بارگذاری می‌شوند، **When** نمودار خطی و سطحی رسم می‌شود، **Then** حاشیه کافی در سمت چپ وجود دارد و ارقام فشرده تومانی هرگز با خط یا نقاط نمودار تداخل ندارند.
2. **Given** برچسب ماه‌های شمسی در محور افقی نمایش داده می‌شوند، **Then** نخستین ماه («فروردین») بدون تداخل با ستون ارقام عمودی و با فاصله‌گذاری متقارن رسم می‌شود.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST refactor `BarChart` from pure SVG text coordinates to accessible, responsive HTML/Tailwind row primitives with shadcn tokens to eliminate all Persian text truncation and bidi clipping bugs.
- **FR-002**: System MUST render each `BarChart` item in a two-tier stacked layout: upper tier with full title on the right and formatted value on the left; lower tier with a full-width progress track and filled gradient bar.
- **FR-003**: System MUST enforce a minimum row height of 52px in `BarChart` to guarantee comfortable spacing and prevent any vertical bar squishing.
- **FR-004**: System MUST provide an adaptive toggle in `BarChart` for datasets larger than 10 items, allowing users to toggle between Top 10 and Full View with smooth scrolling.
- **FR-005**: System MUST redesign `FunnelChart` with high-contrast, accessible stage styling where stage names and financial values meet WCAG 2.1 AA contrast requirements against their stage backgrounds.
- **FR-006**: System MUST render a styled, centered connector pill badge between each consecutive funnel stage displaying directional downward arrow, conversion rate in `text-success` and drop-off rate in `text-destructive`.
- **FR-007**: System MUST expand Y-axis padding in `TrendAreaChart` to at least 90px to completely isolate Persian compact currency labels from the plot baseline and anchor points.
- **FR-008**: System MUST update all unit tests in `chart-components.test.tsx` to validate the new HTML/SVG component architectures and guarantee 100% test pass.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Zero truncated labels: 100% of user names in comparative performance charts display their complete character length without clipping.
- **SC-002**: Text contrast ratio in all funnel stage titles and monetary values exceeds 4.5:1 (WCAG AA).
- **SC-003**: 0% overlap between chart paths, anchor points, and axis labels in the revenue trend chart.
- **SC-004**: 100% test pass across all frontend test suites in Vitest.
