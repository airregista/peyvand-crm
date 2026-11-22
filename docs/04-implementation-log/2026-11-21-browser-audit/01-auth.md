# بازبینی مرورگری جریان ورود (Auth) — بیلد جدید فرانتاند
**تاریخ:** 2026-11-21 | **نوع:** Browser QA Audit (rebuild verification)
**هدف:** Peyvand CRM login flow — NEW build (brand logos, UI consistency, RTL fixes)
**Stack:** Next.js 16 frontend (localhost:3000) + FastAPI backend (localhost:8000), RTL Persian UI
**روش:** Playwright CLI (Chromium)، بدون تغییر کد؛ اسکرین‌شات‌ها در همین پوشه.
**نتایج قبلی (بیلد قدیمی):** 12/12 PASS + 3 باگ جزئی → هر ۳ مورد در این اجرا مجدد بررسی شدند.

**خلاصه: A = 10/10 PASS (با ۱ باگ جزئی باقی‌مانده) | B = ۵ نکته UI/UX جزئی | C = ۶ پیشنهاد محصولی | Blocker: ندارد**

---

## Section A — Functional

| # | سناریو | نتیجه | شواهد |
|---|---|---|---|
| A1 | باز کردن `/` → redirect | **PASS** | `http://localhost:3000` → URL نهایی `/login` (کاربر لاگین‌نشده به login هدایت می‌شود) |
| A2 | ورود admin (09121234567 / OTP 12345) | **PASS** | landing روی `/dashboard`؛ هویت در sidebar: «مدیر ارشد پیوند / مدیر سیستم»؛ کارت‌های داشبورد با اعداد فارسی رندر شد |
| A3 | Logout → `/login` + محافظت صفحات | **PASS** | `POST /api/v1/auth/logout → 200` و برگشت به `/login`؛ گOTO مستقیم `/dashboard`، `/customers`، `/pipeline` در حالت لاگین‌نمودن هر سه → redirect به `/login` |
| A4 | ورود sales_manager سپس sales_agent | **PASS** | 09129876543 → `/dashboard` با هویت «مدیر فروش»؛ logout؛ 09121111111 → هویت «کارشناس فروش». هر دو ورود و خروج موفق |
| A5a | OTP اشتباه (99999) | **PASS** | `POST /auth/otp/verify → 400`؛ خطای فارسی «کد تایید وارد شده نادرست است.» در بنر قرمز؛ بدون crash، فرم قابل تلاش مجدد |
| A5b | شماره نامعتبر «123» | **PASS** | خطای فارسی inline: «شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود» — بنر قرمز با آیکون هشدار (`login-error-invalid.png`) |
| A5c | شماره خالی | **PASS با باگ جزئی** | فیلد `required` است و فرم `noValidate` ندارد → native bubble انگلیسی «Please fill out this field.» به‌جای خطای فارسی inline (`empty-phone-native.png`). خطای فارسی «شماره تلفن الزامی است» فقط وقتی handler اجرا شود نمایش داده می‌شود. → **Bug B1** |
| A6 | Persist سشن بعد از reload | **PASS** | بعد از ورود، `reload` → همان `/dashboard`؛ `GET /auth/me → 200`؛ توکن در cookie httpOnly (localStorage خالی — الگوی امن) |
| A7 | OTP درست → ورود موفق | **PASS** | `POST /auth/otp/verify → 200` → `/dashboard` در هر سه نقش |
| A8 | دکمه verify با فرم خالی | **PASS** | دکمه تا پر شدن ۵ رقم `disabled` است (`opacity: 0.5`) |

**سیالیت OTP step:** نمایش «ارسال شده به: ۰۹۱۲۱۲۳۴۵۶۷» + دکمه «ویرایش شماره» + تایمر شمارش معکوس فارسی (۱:۵۹ → ۰) — همه درست کار می‌کنند.

---

## Section B — UI/UX Review (پیکي دیزاینر)

**نکات مثبت (در بیلد جدید درست شده/خوب است):**
- ✅ **لوگوی برند:** SVG 40×40 (نماد پروانه‌ای پیوند) بالای عنوان، وسط‌چین، alt فارسی «لوگوی نرم‌افزار مدیریت ارتباط با مشتری پیوند» — (`login-desktop.png`)
- ✅ **RTL صحیح:** `dir=rtl lang=fa`؛ لیبل‌ها راست‌چین؛ input شماره تلفن `dir=ltr` + وسط‌چین (رفتار درست برای شماره)؛ input نام RTL؛ جایگاه آیکون تلفن درست (سمت چپ input)
- ✅ **Focus states:** ring واضح ۴px با رنگ برند روی input و button (tab-accessible) — `focus-visible` صحیح
- ✅ **Placeholderها فارسی:** «مثال: علی احمدی»؛ placeholder تلفن `09xx xxx xxx` (لاتین — الگوی شماره، قابل قبول)
- ✅ **بدون emoji:** همه آیکون‌ها SVG واقعی (تلفن، سپر HS256، مثلث هشدار خطا)
- ✅ **Loading states:** حین request و verify، متن دکمه با **spinner SVG** جایگزین و دکمه disabled می‌شود — با تاخیر مصنوعی 2s تأیید شد (`loading-state.png`, `verify-loading.png`)؛ فرم «frozen» به نظر نمی‌رسد
- ✅ **Error styling:** بنر قرمز یکدست با tint ملایم + آیکون هشدار — نه alert خام مرورگر
- ✅ **موبایل 390×844:** بدون horizontal scroll؛ همه input/button دقیقاً 48px ارتفاع (tap target استاندارد)؛ فرم کاملاً جا می‌شود (`login-mobile.png`)
- ✅ **کنتراست:** h1 → 17.9:1، subtitle/hint → 5.03:1 (عالی)

**Issues (B-count = 5):**

| # | شدت | شرح |
|---|---|---|
| UI1 | minor | **خطای فرم برای screen reader اعلان نمی‌شود:** بنر خطای «شماره تلفن الزامی است / باید ۱۱ رقم...» بدون `role="alert"` یا `aria-live` است (verify: `role:null, ariaLive:null`). کاربر SR تغییر خطا را نمی‌شنود |
| UI2 | minor | **کنتراست متن footer مرزی:** «نسخه ۲.۰ «پیوند»» → 4.48:1 (زیر آستانه WCAG AA 4.5:1 برای متن normal). بسیار جزئی ولی قابل اصلاح با یک تُن تیره‌تر |
| UI3 | nit | **hover دکمه اصلی تقریباً نامحسوس:** `hover:opacity-95` روی دکمه تیره (19,23,32→~24,28,37) عملاً با چشم دیده نمی‌شود؛ `active:scale-[0.98]` هست. یک تغییر رنگ (مثلاً primary-600→700) بهتر است |
| UI4 | nit | **ناسازگاری اعداد:** placeholder تلفن با ارقام لاتین (`09xx`) در حالی که helper text و بقیه UI ارقام فارسی دارند (۵ رقمی، ۰۹۱۲...) — یکدستی اعداد فارسی در placeholder هم خواناتر است |
| UI5 | nit | **OTP به‌صورت یک input واحد** (نه ۵ خانه جدا) — با maxLength=5 و dir=ltr کار می‌کند و قابل قبول است، ولی الگوی ۵ باکس جدا (auto-advance) تجربه مرسوم‌تر SaaS فارسی است |

---

## Section C — Feature Review (محصول)

**ویژگی‌های موجود در صفحه ورود:**
- فلو دو مرحله‌ای phone → OTP با ویرایش شماره در مرحله دوم ✅
- فیلد اختیاری «نام و نام خانوادگی» برای اولین ورود (onboarding سبک) ✅
- تایمر انقضای کد با label «زمان اعتبار کد» ✅
- Footer اعتماد: نشان «رمزنگاری امن داده‌ها (HS256)» + «نسخه ۲.۰ «پیوند»» ✅
- Hint زیر فیلد: «کد ورود ۵ رقمی به این شماره پیامک خواهد شد.» ✅
- نمایش شماره mask شده در مرحله OTP ✅
- Theme toggle داخل اپ (نه در login) — قابل قبول

**Feature suggestions (اولویت‌بندی شده):**

| # | پیشنهاد | اولویت | توضیح |
|---|---|---|---|
| F1 | **دکمه «ارسال مجدد کد» بعد از انقضای تایمر** | بالا | الان تایمر به ۰ می‌رسد و فقط «ویرایش شماره» راه برگشت است؛ در انقضا دکمه resend با cooldown استاندارد است (رفتار انقضا تست نشد — تایمر ۲ دقیقه بود) |
| F2 | **لینک «مشکل در ورود؟ پشتیبانی»** | بالا | هیچ مسیر support/تماسی در صفحه نیست؛ برای SaaS سازمانی ضروری است |
| F3 | **aria/autocomplete روی فیلدها** | بالا | Bug B2 — یک‌خطی است و UX موبایل را مستقیم بهتر می‌کند |
| F4 | «مرا به خاطر بسپار» / trusted device | متوسط | کاهش friction ورود روزانه با OTP |
| F5 | سوییچ زبان (fa/en) | متوسط | برای تیم‌های دو زبانه |
| F6 | hint «شماره شما همان شماره ثبت‌شده در شرکت است» یا لینک راهنما | پایین | کاربری که شماره‌اش را فراموش کرده مسیر دارد |

---

## Bugs found

### B1 — Empty phone → native English validation bubble (باگ قدیمی #۳ — همچنان موجود) — severity: **minor**
- **Repro:** `/login` → فیلد تلفن را خالی بگذار → کلیک «دریافت کد تایید یکبار مصرف»
- **Actual:** bubble native مرورگر «Please fill out this field.» (انگلیسی، چپ‌چین) — `empty-phone-native.png`
- **Expected:** خطای فارسی inline «شماره تلفن الزامی است» مثل حالت شماره نامعتبر
- **Root cause:** input `required` دارد ولی `<form>` فاقد `noValidate` است؛ native validation قبل از رسیدن به handler React مانع submit می‌شود (verify: `formNoValidate:false, nativeValidationWouldFire:true`). کافی است فرم `noValidate` بگیرد یا `required` حذف شود.
- **نکته:** خطای فارسی در DOM رندر می‌شود ولی فقط بعد از اجرای handler (مثلاً وقتی مقدار از مسیر برنامه‌ای ست شود) visible می‌شود.

### B2 — OTP input فاقد inputMode/autocomplete/aria-label (باگ قدیمی #۱ — همچنان موجود) — severity: **minor**
- **Repro:** در `/login` بعد از «دریافت کد»، attributeهای input کد را بررسی کن
- **Actual:** `inputMode=""`, `autocomplete=""`, `aria-label=null` (verify شده)
- **Expected:** `inputMode="numeric"` (کیبورد عددی موبایل)، `autocomplete="one-time-code"` (پرکردن خودکار SMS در iOS/Android)، `aria-label="کد تایید"` 
- **Impact:** تجربه موبایل بدتر (کیبورد full) و پرکردن خودکار OTP کار نمی‌کند

### B3 — duplicate /auth/me + refresh 401 console noise در حالت logout (باگ قدیمی #۲ — همچنان موجود) — severity: **minor**
- **Repro:** `/login` را در حالت لاگین‌نمودن باز کن → console
- **Actual:** `GET /auth/me → 401` دو بار + `POST /auth/refresh → 401` (هر load؛ گاهی ۳ error در console)
- **Expected:** یک probe اولیه یا چک وجود توکن قبل از فراخوانی (جلوگیری از 401 noise)
- **Impact:** صرفاً نویز؛ رفتار درست است ولی در DevTools کاربران را می‌ترساند

### B4 — (جدید) خطاهای فرم برای screen reader اعلان نمی‌شوند — severity: **minor**
- بنر خطا بدون `role="alert"`/`aria-live` (جزئیات در UI1)

### B5 — (جدید) کنتراست متن footer نسخه: 4.48:1 < 4.5:1 WCAG AA — severity: **minor / nit**
- «نسخه ۲.۰ «پیوند»» و آیکون HS256 با رنگ `rgb(99,112,131)` روی footer tint

---

## Gauge vs previous audit (OLD build → NEW build)
- باگ #۱ (OTP attributes): **همچنان موجود**
- باگ #۲ (/auth/me 401 noise): **همچنان موجود**
- باگ #۳ (empty-phone native bubble): **همچنان موجود**
- هر ۳ باگ minor و غیرم=@ مانع ورود نیستند؛ هیچ regression جدیدی در فلو مشاهده نشد و بهبودهای ظاهری بیلد جدید (لوگو، RTL، focus، spinner، بنر خطای یکدست) همه تأیید شد.

**Blocker:** خیر — جریان ورود در هر ۳ نقش کامل و سالم است.

## اسکرین‌شات‌ها (در همین پوشه)
`login-desktop.png` · `login-error-invalid.png` · `otp-step.png` · `dashboard.png` · `login-mobile.png` · `loading-state.png` · `verify-loading.png` · `empty-phone-error.png` · `empty-phone-native.png` · `login-final.png`
