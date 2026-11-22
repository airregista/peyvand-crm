# 00-STATE — وضعیت جاری پروژه (هر ایجنتی اول این فایل را بخواند!)

> آخرین به‌روزرسانی: 2026-11-23 | توسط: swarm / speckit-implement (012-audit-remediation-features)
>
> **قاعده:** این فایل اولین سندی است که با هر تغییر وضعیت باید به‌روز شود (قبل از هر فایل دیگر).

## وضعیت کلی
- **فاز فعال:** مشخصه `specs/012-audit-remediation-features` با موفقیت کامل در ۹ فاز و ۸۸ تسک پیاده‌سازی و اعتبارسنجی شد. کلیه ۲۵ باگ و ۶ فیچر پیشنهادی ممیزی مرورگری رفع شدند (۱۳۶ تست بک‌اند پاس، ۶۴ تست فرانت پاس، تایپ‌چک و لینت ۰ خطا، انطباق ۱۰۰٪ با اصل ۲ و ۳ قانون اساسی).
- **گزارش تجمیعی ممیزی:** `docs/04-implementation-log/2026-11-21-browser-audit/remediation-summary.md`

## پیشرفت فازها
| فاز | وضعیت | توضیح |
|---|---|---|
| A — تحلیل دیدار | 🟢 **۱۰۰٪ + ۲۰۴ مقاله رسمی** | همه ماژول‌ها + تست رفتاری + گزارشات/تنظیمات/بازارچه/پکیج + ۵۰+ API + استخراج کامل ۲۰۴ مقاله پشتیبانی ✅ |
| B — طراحی | 🟢 **۱۰۰٪** | اسناد معماری، مدل داده، قراردادهای API و نیازمندی‌ها در `specs/002-system-hardening-and-completion/` |
| C — پیاده‌سازی | 🟢 **۱۰۰٪ تثبیت و ارتقا** | رفع کرش‌های CSV، رفع IDOR پیوست‌ها، مایگریشن Alembic، بهینه‌سازی N+1، شل یکپارچه، رفرش توکن، کانبان و تقویم شمسی |

## آخرین کارهای انجام‌شده
- [x] **A.2 + A.3 کامل:** تحلیل ۱۳ ماژول دیدار → `didar-features.md` کامل
- [x] **تست رفتاری با داده تست (سشن دوم):** ثبت معامله/فعالیت واقعی → کشف صفحه جزئیات معامله، پرداخت چندمرحله‌ای، کامپوزر تایم‌لاین (CKEditor+#/@/صدا/قالب)، رفتار won/revert، نمای لیست+فیلتر پیش‌فرض، نمای پیش‌بینی، NPS ایموجی روی فعالیت، صفحه جزئیات شخص، ۵ نوع فعالیت، مجوز مشاهده با توضیح → همه در didar-features.md §۳-§۵
- [x] **سشن سوم — پوشش کامل gapها (درخواست کاربر):**
  - **گزارشات `/reporting`:** هر ۱۴ گزارش تک‌تک باز شد + key واقعی هر کدام (Deals_Input_Date، Sales_Overall_Date، Cases_Rotten_Pipeline...) + محورها + فیلترها + موتور واحد `reporting/GetReport`
  - **نشانگر `/reporting/dashboard`:** هر ۱۲ ویجت KPI
  - **هدف‌گذاری `/reporting/target`:** فرم ۲ مرحله‌ای کامل (نوع: معامله×۳ زیرنوع | فعالیت؛ برای: همه/کاربر/تیم؛ دوره: روزانه→سالانه؛ بر اساس: تعداد/مبلغ)
  - **کارت‌ها `/case`:** کاریز کارت ۳ ستون + فرم ۱۳ فیلدی + ۳ تب حالت (مشتری‌محور/فعالیت‌محور/کانبان) + اولویت ۴ سطحی
  - **تنظیمات `/settings`:** هر ۲۰ بخش با tab-name واقعی + **۱۴ نوع فیلد سفارشی** + فرم محصول کامل + وب‌هوک (۱۰ موجودیت) + بیلدر اتومیشن با ساخت واقعی (رویداد×موجودیت، شرط AND/OR با ۱۸+ فیلد، اقدام ۳فعل×موجودیت با مقدار ثابت/متغیر، تاخیر)
  - **بازارچه:** هر ۱۷ افزونه با مدل هزینه (آیدا/لیدا/n8n/سندباکس...)
  - **پکیج‌ها `/settings/package`:** ۳ پکیج + قیمت addons واقعی + سهمیه‌ها (کلید API quota!)
  - **تقویم فعالیت‌ها:** weekly view + فیلتر نوع فعالیت (یادداشت ساده/ارسال پیام هم نوع‌اند!)
- [x] API inventory غنی‌شده: **۵۰+ endpoint واقعی** → `didar-api-inventory.md` + الگوهای طراحی
- [x] یافته مفهومی: لید/کمپین در دیدار ندارند → طراحی خودمان (D7, D8)
- [x] گزارش سشن کامل در `04-implementation-log/2026-11-17-session-01.md`
- [x] پلن نهایی: `PLAN.md` (تأیید کاربر — اسکوپ: کل دیدار + بوتکمپ + پیشنهادی)
- [x] `AGENTS.md` — راهنمای REA برای همه ایجنتهای
- [x] اسکلت `docs/` + الزامات بوتکمپ ساختاریافته
- [x] **بخش ۴ — خواندن کامل support.didar.me (۲۰۴ مقاله رسمی):**
  - sitemap + WP REST API → کورپوس `all-docs.txt` (۶۲۴KB) → استخراج با ۳ ساب‌ایجنت موازی
  - **§۱۵ جدید در didar-features.md** (۲۲ زیربخش): تخصیص خودکار، فیلتر پیشرفته+ماتریس عملگرها، تیکتینگ کامل، رزرواسیون، لیدا، وب‌فرم (round-robin!)، پیامک (۲۹ پنل + callback)، پرداخت/فاکتور/چندارزی، RBAC دقیق (۱۷ دسترسی + مجوز مشاهده ۴سطح سلسله‌مراتبی)، فیلدهای سفارشی ۱۴نوع + stage-gates، dedup/ایمپورت/اکسپورت، دیداریاب+سینتکس کد، مکانیک کاریز (sort خودکار/راکد-فاسد/احتمال موفقیت/پیش‌بینی)، فعالیت‌ها، کارت‌ها (۳نوع)، گزارشات، هدف‌گذاری، اپ موبایل، اطلاعیه‌ها ۸تب، یکپارچه‌سازی‌ها فنی، چرخه کاربر/بازیابی
  - **چک‌لیست ۱۲ قاعده طراحی** (§۱۵.۲۲) → ورودی مستقیم فاز B
  - api-inventory غنی‌شده: calllog endpoint + هاب مستندات فنی رسمی + نکات API Key

## یافته‌های مهم پلتفرم (REA روی ویندوز)
- ✅ کار می‌کند: `capture_browser_scenario`, `inspect_web_page`, `list_browser_targets`, `capture_web_screenshot`, `export_web_scripts`, `analyze_web_bundle`, `analyze_javascript_application`, `trace_web_module_imports`, `compare_web_*`
- ⛔ `unsupported_host`: `inspect_packet_capture`, `inspect_packet_fields` (TShark), `recover_javascript_sources`, `capture_process_scenario`
- **نتیجه:** endpointهای API از داده‌ی شبکه‌ی سطح CDP خود `capture_browser_scenario` استخراج می‌شوند (نه pcap). تحلیل باندل با `analyze_web_bundle` + `analyze_javascript_application` (بدون recover_sources).

## تصمیمات ثبت‌شده
| # | تصمیم | تاریخ |
|---|---|---|
| D1 | همه‌چیز داخل پوشه‌ی پروژه `E:\AI bootcamp\PR\6` | 2026-11-17 |
| D2 | اسکوپ: پیاده‌سازی کامل دیدار + الزامات بوتکمپ + فیچرهای پیشنهادی | 2026-11-17 |
| D3 | تحلیل دیدار با اکانت واقعی کاربر، عمق کامل، مستندات دوزبانه | 2026-11-17 |
| D4 | endpointهای دیدار از ضبط CDP/performance entries استخراج شود (pcap در ویندوز نیست) | 2026-11-17 |
| D5 | کاربر اجازه داد ساخت داده‌ی تست در دیدار (پیشوند «تست-») | 2026-11-17 |
| D6 | ورود دستی کاربر در مرورگر داخلی OpenCode (نه انتقال رمز در چت) | 2026-11-17 |
| D7 | دیدار لید جداگانه ندارد → ماژول Lead مستقل طراحی می‌شود (الزام مدرس) | 2026-11-17 |
| D8 | ماژول Campaign هم طراحی خودمان است (دیدار ندارد) | 2026-11-17 |
| D9 | طراحی رابط کاربری ۱۰۰٪ چندپلتفرمه با برابری کامل میان دسکتاپ (تراکم بالا، چندستونه) و موبایل (واکنش‌گرا، Drawer لمسی) | 2026-11-18 |
| D10 | محیط اجرایی بخش پایتون: Conda `ai_bootcamp` (Python 3.12.16) در `C:\Users\user\miniconda3\envs\ai_bootcamp` | 2026-11-18 |
| D11 | نام و برند رسمی سامانه: **«پیوند» (Peyvand CRM)** | 2026-11-18 |

## تصمیمات باز (نیاز به کاربر)
1. ~~اسم/برند CRM خودمان؟~~ → **پیوند (Peyvand CRM)** ✅
2. ~~صف: RQ / Celery / arq؟~~ → **arq** ✅
3. ~~ORM: SQLAlchemy 2 + Alembic یا SQLModel؟~~ → **SQLAlchemy 2 async + Alembic** ✅
4. ~~پیامک: کاوه‌نگار یا SMS.ir؟~~ → **هر دو پیاده شده** (providers.py؛ sandbox با کلید) ✅
5. ~~LLM کدام؟~~ → **LangGraph + LangChain با Gemini/OpenAI adapter** (بدون کلید → fallback keyword-matcher آفلاین) ✅
6. ~~RTL کامل؟~~ → **بله** (layout.tsx: `dir="rtl"`) ✅

### تصمیم‌های نهایی‌شده با شواهد (سابق: open questions)
- صف: **arq** — async-native روی همان Redis موجود (OTP)؛ بدون بروکر اضافی. شواهد: `docker-compose.yml` (worker: `python -m arq app.workers.worker.WorkerSettings`)، `backend/requirements.txt:10`.
- ORM: **SQLAlchemy 2 async + Alembic**. شواهد: `backend/requirements.txt:4-6`، `backend/alembic/versions/` (0001→0004).
- پیامک/ایمیل: **gateway واقعی با حالت sandbox** — کاوه‌نگار/SMS.ir SMTP در `backend/app/services/providers.py`؛ بدون کلید → log-only sandbox (fake provider id). ارسال کمپین per-recipient در `CampaignLog` (plan 012).
- LLM: **LangGraph + LangChain** (`backend/app/ai/graph.py` — plan 020) با adapterهای Gemini/OpenAI؛ بدون API key → fallback keyword-matcher آفلاین (کلیدها در config تعریف شده‌اند، اختیاری).

## قدم بعدی
1. **موج ۵ فرود آمد (2026-11-20):** پلنهای 023 (Next 16 + vitest 5)، 024 (توکنها در HttpOnly cookie + CSRF)، 025 (سختوسازی upload) و ۳ تست رگرسیون T027–T029 — همگی DONE با commit. `npm audit` = **۰ حفره** (شامل پاکسازی ۲ critical RCE روی tinypool). توکنها دیگر در localStorage نیستند.
2. گپ‌های شناخته‌شده: **هیچ** — هر سه گپ قبلی (postcss، localStorage، text/plain) بسته شد. هیچ کار باز دیگری در backlog نیست — کارهای بهبود آینده به `plans/README.md` (بخش rejected-findings هم جلوی بازممیزی دوباره را می‌گیرد) اضافه می‌شوند.

## قواعد یادآوری (جزئیات در PLAN.md §۰)
- گزارش هر سشن کاری → `04-implementation-log/YYYY-MM-DD-session-NN.md`
- قبل از ویرایش هر فایل → re-read (قانون single-writer)
- داده شخصی مشتریان واقعی دیدار ذخیره نمی‌شود — فقط ساختار
- OTP/شماره موبایل/رمز عبور در هیچ فایلی ذخیره نمی‌شود
