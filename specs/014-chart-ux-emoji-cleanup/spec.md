# Feature Specification: Comprehensive Chart UX Polish, Layout Fixes & Total Emoji Elimination

**Feature Branch**: `014-chart-ux-emoji-cleanup`

**Created**: 2026-11-23

**Status**: Draft

**Input**: User description: "مواردی که گفتم بگرد در کل پروژه پیدا کن و حل کن من فقط چند نمونه رو دادم" همراه با ۱۰ تصویر و یادداشت‌های تفصیلی پیرامون هم‌پوشانی اعداد در نمودار روند، تداخل متن و میله‌ها در نمودار عملکرد، لهیدگی شدید میله‌ها در رکوردهای متعدد، طراحی نامناسب برچسب ریزش در قیف فروش، و ممنوعیت مطلق کاربرد ایموجی در کل سامانه.

---

## Executive Summary & Problem Analysis

بررسی دقیق گزارش‌های کاربر و بازرسی کدبیس در صفحات داشبورد (`/dashboard`)، گزارشات تحلیلی (`/reporting`) و سایر بخش‌های سامانه دو دسته اشکال اساسی را در تجربه کاربری (UX) و انطباق با زبان طراحی نشان می‌دهد:

1. **ممنوعیت مطلق ایموجی و جایگزینی با آیکون‌های استاندارد shadcn/Lucide**:
   - در نشانگرهای وضعیت نمودار گیج (`gauge-chart.tsx`) از کاراکترهای ایموجی نظیر 🎯، ⏳ و 🚀 استفاده شده بود که ناقض استاندارد حرفه‌ای سامانه است.
   - در صفحات خودکارسازی (`automations/page.tsx`, `automation-flow-canvas.tsx`) و سرنخ‌ها (`leads/page.tsx`) از نمادهای متنی غیراستاندارد مانند ✓ و ✕ استفاده شده بود.
   - سیاست جدید سامانه: **حذف ۱۰۰٪ ایموجی‌ها در کل پروژه** و جایگزینی آن‌ها با آیکون‌های وکتوری همگون و دسترسی‌پذیر shadcn / Lucide (`Target`, `Clock`, `TrendingUp`, `Check`, `X`).

2. **رفع هم‌پوشانی، تداخل متون و فشرده‌سازی افراطی در نمودارهای تحلیلی**:
   - **نمودار روند خطی و سطحی درآمد (`TrendAreaChart`)**: مقادیر محور عمودی (Y-axis) نظیر «۰ ت» و مقادیر فشرده تومانی در سمت چپ به دلیل حاشیه ناکافی (`pad.left = 60`) زیر خط زمینه، منحنی یا نقاط پیوسته نمودار پنهان می‌شدند. حاشیه و فاصله‌گذاری باید ارتقا یابد تا اعداد کاملاً مجزا و خوانا باشند.
   - **نمودار میله‌ای مقایسه‌ای عملکرد (`BarChart`)**:
     - *تداخل متن و میله*: نام کارشناسان، مقادیر عددی فروش و برچسب‌های اقدام با نوار پیشرفت در یک خط افقی ۶۰۰ پیکسلی فشرده شده بودند که در نام‌های فارسی طولانی موجب تداخل متن تیره روی بخش تیره گرادیان میله می‌شد.
     - *فشردگی شدید عمودی (Microscopic Bars)*: در صورت وجود تعداد زیادی کاربر یا فعالیت (مثلاً ۲۰ الی ۵۰ سطر)، ارتفاع کل چند هزار پیکسلی درون یک کانتینر با حداکثر ارتفاع ۴۶۰ پیکسل فشرده می‌شد و میله‌ها به خطوط مویی ناخوانا تبدیل می‌شدند.
     - *راهکار اصولی*: جداسازی سربرگ سطر (نام و ارقام در ردیف بالا، میله تمام‌عرض در ردیف پایین)، اعمال ارتفاع ثابت و راحت برای هر سطر (حداقل ۴۴ پیکسل)، ارائه فیلتر پیش‌فرض «۱۰ کارشناس برتر» با امکان نمایش تمام موارد، و ایجاد کانتینر اسکرول روان برای داده‌های با حجم بالا.
   - **نمودار قیف فروش کاریز (`FunnelChart`)**:
     - برچسب‌های نرخ ریزش به صورت متون قرمز تک‌رنگ و معلق بدون پس‌زمینه و بدون آیکون در سمت راست رسم می‌شدند که از نظر بصری نازیبا و ناخوانا بود و با جابه‌جایی عرض ذوزنقه‌ها ظاهر نامتقارن پیدا می‌کرد.
     - *طراحی جدید*: تعبیه نشانگرهای متصل‌کننده شکیل (Connector Badges) در بین مراحل با پس‌زمینه محو و آیکون جهت‌نما (`ArrowDown` / `TrendingDown`) و نمایش شفاف نرخ گذر و نرخ ریزش.

---

## Clarifications

### Session 2026-11-23

- Q: آیا ممنوعیت ایموجی فقط مختص نمودارهاست یا باید تمام بخش‌های سامانه (صفحات، کامپوننت‌ها، تست‌ها) را پوشش دهد؟ → A: ممنوعیت سراسری و قطعی: کاربر صراحتاً دستور داد: «کلا از ایموجی در هیچ جا حق نداری استفاده کنی، از آیکون‌های shadcn استفاده کن». تمامی ایموجی‌ها و نمادهای متنی در کل پروژه با آیکون‌های متناظر Lucide/shadcn جایگزین می‌شوند.
- Q: طراحی جایگزین برای نمایش نرخ ریزش و گذر بین مراحل قیف فروش کاریز چگونه باشد تا هم بیشترین خوانایی را داشته باشد و هم ظاهر شکیل و حرفه‌ای‌تری ایجاد کند؟ (FR-008) → A: گزینه A (نشانگر کپسولی متصل‌کننده / Connecting Pill): در حدفاصل عمودی میان هر دو مرحله متوالی، یک نشانگر کپسولی با پس‌زمینه کارت/پاپ‌اور ملایم، آیکون فلش رو به پایین (`ArrowDown`) و ارقام شفاف درصد تبدیل و نرخ ریزش به صورت متقارن رسم می‌شود تا خوانایی کامل در تمامی عرض‌ها تضمین گردد.
- Q: در نمودار میله‌ای مقایسه‌ای وقتی تعداد اعضای تیم یا ردیف‌ها زیاد است (بیش از ۱۰ مورد)، چیدمان چگونه رفتار کند؟ → A: رویکرد دوگانه (Top-10 + اسکرول استاندارد): به صورت پیش‌فرض ۱۰ مورد برتر نمایش داده می‌شود همراه با کلید جابه‌جایی برای نمایش تمام اعضا («مشاهده همه»). در عین حال، هر ردیف حداقل ارتفاع مجاز (حداقل ۴۰-۴۸ پیکسل) را حفظ می‌کند و در صورت نمایش همه موارد، کانتینر دارای اسکرول داخلی روان و استاندارد بدون هیچ‌گونه لهیدگی و باریک‌شدن میله‌ها خواهد بود.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Total Emoji Elimination Across All UI Components (Priority: P1)

به عنوان کاربر و مدیر سامانه پیوند، می‌خواهم در هیچ صفحه‌ای از برنامه (از جمله داشبورد، سرنخ‌ها، اتوماسیون‌ها و ویجت‌های تحلیلی) هیچ‌گونه شکلک یا ایموجی یونیکد نبینم و تمام وضعیت‌ها و راهنماها با آیکون‌های وکتوری یکپارچه و استاندارد سامانه نمایش یابند تا رابط کاربری ظاهری کاملاً رسمی، شکیل و شرکتی داشته باشد.

**Why this priority**: رعایت استاندارد سازمانی و زبان طراحی پیوند. استفاده از ایموجی‌های عامیانه و ناهماهنگ در سامانه CRM شرکتی جلوه غیرحرفه‌ای ایجاد می‌کند و دستور مستقیم کاربر بر ممنوعیت کامل آن‌هاست.

**Independent Test**: جستجو و بازرسی خودکار کلیه فایل‌های پروژه نباید هیچ کاراکتر ایموجی در رابط کاربری بیابد؛ نشانگرهای گیج پیشرفت هدف (در مسیر هدف، هدف محقق شد، نیازمند شتاب) همگی آیکون‌های هماهنگ shadcn دارند.

**Acceptance Scenarios**:

1. **Given** کاربر در داشبورد کارت پیشرفت هدف فروش را مشاهده می‌کند، **When** وضعیت در حالت‌های «هدف محقق شد»، «نیازمند شتاب» یا «در مسیر هدف» قرار دارد، **Then** نشان وضعیت شامل آیکون Lucide متناظر (`Target`، `Clock`، `TrendingUp`) در کنار متن فارسی بدون هیچ ایموجی نمایش داده می‌شود.
2. **Given** کاربر به صفحه خودکارسازی‌ها (`/automations`) یا بورد جریان اتوماسیون مراجعه می‌کند، **When** برچسب وضعیت شرط‌ها نمایش داده می‌شود، **Then** به‌جای علامت متنی `✓`، از کامپوننت آیکون `Check` با استایل معنایی بهره گرفته می‌شود.
3. **Given** کاربر در صفحه سرنخ‌ها (`/leads`) فیلتر منبع را فعال کرده است، **When** دکمه حذف فیلتر ظاهر می‌شود، **Then** به‌جای علامت متنی `✕`، از کامپوننت آیکون `X` استاندارد استفاده می‌گردد.
4. **Given** کلیه آزمون‌های واحد فرانت‌اند (`vitest`) اجرا می‌شوند، **Then** تمامی آزمون‌ها با متون و آیکون‌های به‌روزرسانی‌شده با موفقیت ۱۰۰٪ پاس می‌شوند.

---

### User Story 2 - Performance Bar Chart Anti-Collision & Adaptive Responsive Rows (Priority: P1)

به عنوان مدیر فروش یا ادمین سیستم، می‌خواهم در نمودارهای مقایسه‌ای عملکرد کارشناسان و مشارکت کاربران در داشبورد و گزارشات، نام کامل افراد و مبالغ فروش یا تعداد اقدامات به وضوح و بدون تداخل با بدنه میله‌ها نمایش داده شوند و حتی اگر ۵۰ کارشناس در سامانه باشند، میله‌ها لهیده و ناخوانا نشوند.

**Why this priority**: هسته اصلی ارزیابی تیم فروش، وضوح داده‌های عملکردی است. هم‌پوشانی متن سیاه روی میله سبز تیره و لهیدگی نمودار در داده‌های واقعی، نمودار را غیرقابل استفاده می‌کند.

**Independent Test**: با بارگذاری تیمی با بیش از ۳۰ عضو در داشبورد یا گزارشات، هر ردیف ارتفاع استاندارد دارد، نام کارشناس در سربرگ ردیف قرار گرفته، میله تمام‌عرض با تفکیک واضح زیر آن رسم شده، و تداخلی میان متون و رنگ میله رخ نمی‌دهد.

**Acceptance Scenarios**:

1. **Given** کارشناس دارای نام طولانی فارسی است، **When** نمودار میله‌ای مقایسه‌ای رندر می‌شود، **Then** متن نام در بالای میله قرار گرفته و هیچ حرفی از نام با گرادیان میله هم‌پوشانی پیدا نمی‌کند.
2. **Given** تعداد اعضای تیم در سیستم بیش از ۸ نفر است، **When** کاربر برای نخستین بار نمودار را باز می‌کند، **Then** به صورت پیش‌فرض ۱۰ نفر برتر با رتبه‌بندی مرتب نمایش داده می‌شوند و کلید اقدام «نمایش همه (N نفر)» در دسترس است.
3. **Given** کاربر گزینه نمایش همه را انتخاب می‌کند، **When** فهرست طولانی رندر می‌شود، **Then** کانتینر نمودار دارای اسکرول داخلی عمودی روان (`overflow-y-auto`) با حفظ ارتفاع استاندارد هر سطر (حداقل ۴۴ پیکسل) خواهد بود و هیچ میله‌ای دچار جمع‌شدگی (Squishing) عمودی نخواهد شد.
4. **Given** کاربر ماوس را روی هر یک از سطرهای نمودار حرکت می‌دهد، **When** پنجره شناور (Tooltip) ظاهر می‌شود، **Then** موقعیت پنجره به درستی در محدوده کادر تنظیم شده و اطلاعات جزئی سهمیه و عملکرد را بدون مسدود کردن سطر جاری نشان می‌دهد.

---

### User Story 3 - Redesigned Sales Funnel Progression & Legible Drop-off Metrics (Priority: P1)

به عنوان مدیر فروش، می‌خواهم در نمودار قیف فروش کاریز، درصد تبدیل و میزان ریزش مشتریان بین مراحل متوالی در قالب یک نشانگر بصری شکیل، منسجم و خوانا نمایش یابد تا بلافاصله گلوگاه‌های کاریز را شناسایی کنم بدون اینکه متون قرمز تک‌افتاده و ناخوانا در لبه تصویر ببینم.

**Why this priority**: قیف فروش مهم‌ترین نمودار استراتژیک CRM است. برچسب ریزش فعلی به دلیل اندازه فونت ریز، رنگ قرمز تک‌رنگ بدون کادر و موقعیت معلق نامنظم، نارضایتی جدی کاربر را برانگیخته است.

**Independent Test**: کاربر قیف فروش را مشاهده می‌کند؛ بین هر دو مرحله، یک نشانگر اتصال کپسولی شکیل با آیکون جهت‌نما قرار دارد که درصد عبور و درصد ریزش را با فونت واضح وزیرمتن و کنتراست منطبق بر تم نمایش می‌دهد.

**Acceptance Scenarios**:

1. **Given** کاریز فروش دارای چندین مرحله فعال با فرصت‌های معاملاتی است، **When** نمودار قیف فروش رندر می‌شود، **Then** در حدفاصل عمودی بین مراحل متوالی، یک نشانگر متصل‌کننده (Connecting Step Indicator) با پس‌زمینه کارت/پاپ‌اور و حاشیه متناسب، شامل درصد گذر و درصد ریزش نمایش می‌یابد.
2. **Given** کاربر ماوس را روی یکی از مراحل قیف یا نشانگر ریزش می‌برد، **When** پنجره جزئیات باز می‌شود، **Then** کادر راهنما در مکانی هوشمند (بدون مسدودسازی مرحله مجاور) جزئیات تعداد فرصت، ارزش ریالی و نسبت تبدیل را ارائه می‌کند.
3. **Given** کاربر روی یکی از مراحل کلیک می‌کند، **Then** ناوبری بی‌درنگ به بورد کاریز با فیلتر مرحله متناظر انجام می‌پذیرد.

---

### User Story 4 - Revenue Trend Area Chart Axis Padding & Baseline Legibility (Priority: P2)

به عنوان مدیر ارشد سیستم، می‌خواهم در نمودار روند خطی و سطحی درآمد ماهانه، اعداد محور عمودی (به ویژه مبالغ فشرده و رقم صفر ریال) با فاصله مشخص از لبه و خطوط نمودار قرار داشته باشند و خط منحنی یا نقاط انتهایی روی ارقام محور نیفتند.

**Why this priority**: شفافیت گزارش‌های مالی مستلزم خوانایی بدون ابهام ارقام روی هر دو محور افقی و عمودی است.

**Independent Test**: در نمودار روند درآمد تجمعی و ماهانه، حاشیه سمت چپ نمودار به میزان کافی افزایش یافته و برچسب‌های تومانی از خط مبدا و نقاط داده فاصله دارند.

**Acceptance Scenarios**:

1. **Given** نمودار روند خطی درآمد با نقاط داده در طول سال نمایش داده می‌شود، **When** مقادیر محور عمودی (Y-axis) رسم می‌شوند، **Then** برچسب‌ها با حداقل ۱۵ پیکسل حاشیه آزاد از خط عمودی شروع رسم نمودار و بدون هرگونه تداخل با منحنی یا نقطه داده صفر رسم می‌شوند.
2. **Given** مقادیر محور افقی (ماه‌های سال) در پایین نمودار نمایش داده می‌شوند، **Then** برچسب نخستین ماه (فروردین) با برچسب تیک صفر تداخل پیدا نمی‌کند و فاصله‌گذاری دو محوره مستقل رعایت شده است.
3. **Given** صفحه در اندازه تلفن همراه یا تبلت مشاهده می‌شود، **Then** متن مقادیر محور عمودی بدون سرریز یا بریدگی در حاشیه چپ کادر باقی می‌مانند.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST remove all raw unicode emoji characters (including emoticons, supplemental pictographs, and dingbats) across the entire codebase.
- **FR-002**: System MUST replace all status indicators in `GaugeChart` with semantic Lucide icons (`Target` for achieved, `AlertTriangle` or `Clock` for behind, `TrendingUp` for on-track) combined with shadcn `Badge` components.
- **FR-003**: System MUST replace hardcoded symbol characters (`✓`, `✕`) in automation and lead views with standard Lucide icon components (`Check`, `X`).
- **FR-004**: System MUST refactor `BarChart` to render a stacked two-tier layout per row (Title and Metrics on the upper row, full-width progress bar track and filled bar on the lower row) to guarantee zero text-on-bar collision.
- **FR-005**: System MUST enforce a minimum readable row height of at least 44 pixels in `BarChart` regardless of the number of items.
- **FR-006**: System MUST provide an adaptive view mode in `BarChart` that defaults to showing the Top 10 items when data length exceeds 10, with an interactive toggle action to view all items.
- **FR-007**: System MUST wrap `BarChart` in an accessible, styled scrollable container (`overflow-y-auto`) when displaying expanded datasets, preventing vertical squishing or container overflow.
- **FR-008**: System MUST redesign the drop-off and conversion rate indicators in `FunnelChart` using a dedicated connector badge design with Lucide directional icons (`ArrowDown`) and balanced semantic styling.
- **FR-009**: System MUST position `FunnelChart` drop-off/pass-through indicators consistently in the vertical gap between stages with proper contrast and Persian digit formatting.
- **FR-010**: System MUST increase the left padding margin in `TrendAreaChart` (from 60 to at least 84 pixels) to provide adequate clearance for compact Persian monetary labels.
- **FR-011**: System MUST ensure that Y-axis tick labels and X-axis category labels in `TrendAreaChart` do not collide with plot anchor dots or baseline strokes.
- **FR-012**: System MUST update all existing unit tests in `frontend/src/components/charts/__tests__/chart-components.test.tsx` and related test files to verify the new icon-based and collision-free chart rendering.

### Key Entities

- **Chart Visual Config**: Layout geometry settings (padding, margins, minRowHeight, topCount, connectorTheme) governing responsive SVG rendering.
- **Chart Indicator State**: Semantic icon, label, and variant mapping for metric badges (Achieved, Behind, On-track) free of unicode emojis.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Static scan of frontend source code yields **zero** raw unicode emoji or pictograph matches.
- **SC-002**: Zero text-to-bar collision: 100% of labels and values in comparative performance charts remain fully legible across all viewport widths (360px to 4K).
- **SC-003**: In performance bar charts with 50+ items, individual row height remains ≥ 44px with zero vertical bar squishing.
- **SC-004**: In revenue trend charts, minimum spacing between Y-axis tick labels and plot data curves/dots is at least 12 pixels under all data configurations.
- **SC-005**: Funnel conversion and drop-off indicators achieve full WCAG 2.1 AA text contrast compliance with zero floating unstyled text.
- **SC-006**: 100% of frontend tests in Vitest suite pass without regressions.

---

## Assumptions

- The primary font remains Vazirmatn (`font-vazirmatn`) with Persian digit transformation via `toPersianDigits`.
- Leaderboard ranking in team performance charts is determined by won revenue descending.
- All chart icons are sourced from `lucide-react`, matching existing project dependencies.
- No new external charting libraries are added; improvements enhance the native SVG components in `src/components/charts/`.
