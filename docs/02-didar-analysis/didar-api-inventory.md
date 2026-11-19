# اینونتوری API دیدار (فاز A)

> منبع: داده‌ی شبکه‌ی سطح CDP از سناریوهای `capture_browser_scenario` + `performance.getEntriesByType('resource')` از مرورگر داخلی
> (ابزارهای pcap در ویندوز available نیستند — تصمیم D4) + مستندات رسمی پشتیبانی (support.didar.me — ۲۰۴ مقاله)
> فقط method + path + شکل payload — بدون داده‌ی شخصی، بدون توکن
> وضعیت: 🟡 در حال تکمیل

## Endpointها
(در حال جمع‌آوری — با هر سناریو پر می‌شود)

### کشف‌شده از صفحه اشخاص + فرم افزودن شخص (2026-11-17)
| Method | Path | زمینه/ماژول | نکته |
|---|---|----|--|
| GET | `/api/Nps/Get` | NPS (نظرسنجی رضایت) | روی همه صفحات |
| GET | `/api/shared/DashboardItemCounter/{id}` | شمارنده داشبورد | — |
| POST | `/api/personfilter/Filter` | فیلتر اشخاص | — |
| GET | `/api/deal/GetLostReasons` | دلایل از دست رفتن معامله | enum دلایل شکست |
| GET | `/api/customfield/GetCustomfieldList` | فیلدهای سفارشی | 🔴 فیلد قابل تعریف |
| GET | `/api/segment/GetList` | لیست سگمنت‌ها | گروه‌بندی مخاطبان 🟢 |
| POST | `/api/contact/GetDuplicates` | تشخیص شخص تکراری | هنگام ثبت شخص 🔴 |
| POST | `/api/search/search` | جستجوی سراسری (دیداریاب) | 🟢 |
| GET | `/api/notification_V2/GetNotificationList` | اعلان‌ها | — |
| WS | `signalr.didar.me/signalr/locoHub` | SignalR (realtime) | اعلان زنده 🟢 |

### کشف‌شده از فرم معامله + صفحه جزئیات معامله + تایم‌لاین (2026-11-17 — سشن تست رفتاری)
| Method | Path | زمینه/ماژول | نکته |
|---|---|---|---|
| POST | `/api/deal/AddDeal` | ثبت معامله 🔴 | — |
| GET | `/api/deal/GetDealDetail_v2` | جزئیات معامله 🔴 | پارامتر: deal uuid |
| GET | `/api/deal/GetPipeline` | کاریز و مراحل 🔴 | برای فرم + کاریز |
| GET | `/api/source/GetList` | شیوه‌های آشنایی 🔴 | enum قابل تعریف |
| GET | `/api/SalesDiscount/GetAllDiscountType` | انواع تخفیف | فرم محصول 🟡 |
| GET | `/api/payment/GetPaymentInstallments` | اقساط پرداخت معامله 🔴 | پرداخت چندمرحله‌ای |
| POST | `/api/activity/InsertNote` | ثبت یادداشت در تایم‌لاین 🔴 | CKEditor |
| GET | `/api/activity/GetDetailActivities` | فعالیت‌های معامله 🔴 | تایم‌لاین |
| GET | `/api/activity/GetActivities` | لیست فعالیت‌ها 🔴 | — |
| GET | `/api/activity/GetActivityType` | انواع فعالیت 🔴 | enum تماس/جلسه/... |
| GET | `/api/RecommendedActivity/GetRecomendedActivities` | فعالیت‌های پیشنهادی | 🟢 AI-ish |
| GET | `/api/case/GetCaseList` | کارت‌های معامله | پیوند deal↔case |
| GET | `/api/case/GetPipeline` | کاریز کارت‌ها | — |
| GET | `/api/datawarehouse/GetPersonSummary` | خلاصه شخص («هنوز خرید موفقی نداشته») | 🟢 analytics |
| GET | `/api/label/Get` | برچسب‌ها 🟡 | — |
| GET | `/api/tag/GetTagList` | هشتگ‌های کامپوزر 🟡 | # tags |
| GET | `/api/message/GetDynamicParameters` | متغیرهای @ در پیامک/متن 🔴 | placeholderهای شخصی‌سازی |
| GET | `/api/Currency/GetCurrencies` | ارزها (IRR...) | — |
| GET | `/api/user/GetUserList` + `/api/User/List` | کاربران 🔴 | selector مسئول |
| GET | `/api/team/Get_V2` | تیم‌ها 🔴 | هدف‌گذاری/مجوزها |
| GET | `/api/visibility/Get` + `/api/permission/Get` | مجوز مشاهده/عملیات 🔴 | RBAC |
| GET | `/api/Authentication/session` + `/api/Authentication/GetBizdomainData` | سشن/بیزدامین 🔴 | boot اپ |
| GET | `/api/personalization/GetPreferences` | تنظیمات شخصی UI | — |
| GET | `/api/Bizdomain/GetByBizDomainId` + Voip/ClickToCall config | پیکربندی سازمان + تلفن 🟢 | — |
| GET | `/api/Booking/GetStatus` | رزرواسیون | ماژول جدا 🟢 |
| GET | `/api/automation/Init` + `/GetActions?automationId=` + `/GetActionFields?objectType=` | اتومیشن 🔴 | objectType عددی موجودیت‌ها |
| GET | `/api/log/search` | سابقه/تاریخچه سیستم 🟡 | تب «سابقه» |
| GET | `/api/story/ActiveList` | استوری‌های onboarding | — |
| GET | `/api/Target/GetTargetList` + `/GetInitialize` | هدف‌گذاری 🔴 | — |
| GET | `/api/reporting/GetReport` | موتور گزارشات 🔴 | — |
| GET | `/api/OnBoarding/getUnDoneTaskCount` | onboarding | — |
| GET | `/api/MarketplaceInstall/GetInstalledExtensionsForBizDomainByLocation` | افزونه‌های نصب‌شده | بازارچه |

> منبع: `performance.getEntriesByType('resource')` — چون `network.list` مرورگر داخلی خطا می‌داد.
> الگوی نام‌گذاری: PascalCase + زیرماژول (`/api/{entity}/{Action}`) — برای طراحی API خودمان الگو می‌گیریم ولی RESTful استاندارد می‌سازیم.

### کشف‌شده از گزارشات/نشانگر/هدف‌گذاری/تنظیمات (2026-11-17 — سشن دوم)
| Method | Path | زمینه/ماژول | نکته |
|---|---|----|--|
| GET | `/api/deal/GetForecast` | نمای پیش‌بینی معاملات 🔴 | جدول ماهانه |
| GET | `/api//deal/GetForecastSummary` | خلاصه پیش‌بینی 🟡 | دقت: دابل‌اسلش در مسیر واقعی! |
| GET | `/api/pipeline/GetPipelineList` | لیست همه کاریزها 🔴 | فیلتر گزارش + ناوبری |
| GET | `/api/case/GetCaseCategories` + `/api/case/GetCategories` | دسته‌بندی کارت‌ها 🟡 | — |
| GET | `/api/product/categories` | دسته‌بندی محصولات 🟡 | فرم محصول |
| GET | `/api/Currency/GetCurrencies` | ارزها | گزارش چندارزی |
| POST | `/api/reporting/GetReport` | **موتور گزارش** 🔴 | key (مثل `Deals_Input_Date`) + فیلترها |
| GET | `/api/Target/GetTargetList` + `/api/Target/GetInitialize` | هدف‌گذاری 🔴 | دو مرحله‌ای |
| GET | `/api/automation/Init` + `GetActions` + `GetActionFields` | بیلدر اتومیشن 🔴 | رویداد/شرط/اقدام |
| GET | `/api/AccountingBizDomainProvider/GetActiveByBizdomainId` | اتصال حسابداری فعال | تنظیمات اتصال |
| GET | `/api/Nps/Get` | وضعیت NPS کاربر | — |
| GET | `/api/story/ActiveList` | استوری onboarding | — |

**الگوهای کشف‌شده (برای طراحی API فاز B):**
1. **موتور گزارش واحد:** همه گزارش‌ها با یک endpoint (`reporting/GetReport`) + `key` — نه endpoint جدا برای هر گزارش 🔴
2. **متادیتا جدا از داده:** هر فرم قبل از رندر، چند GET کوچک (enumها: source/label/currency/user/team/pipeline) صدا می‌زند
3. **GetList pattern** برای enumها، **AddX/GetXDetail_v2** برای موجودیت‌ها
4. **سهمیه در session:** boot اول `Authentication/session` → بعد متادیتا — cascade وابسته

### کشف‌شده از مستندات رسمی پشتیبانی (support.didar.me — 2026-11-17)
| Method | Path | زمینه/ماژول | نکته |
|---|---|----|--|
| POST | `https://app.didar.me/api/calllog/insert?apikey=&number=&internalnumber=` | **Call Log / کالرآیدی** 🟢 | ثبت تماس ورودی از سمت VoIP → pop-up تماس در دیدار. Query params (نه body)؛ `apikey` **کلید جداگانه‌ای** غیر از API اصلی — صادرشده از تب کالرآیدی تنظیمات VoIP؛ `number` شماره تماس، `internalnumber` شماره داخلی کاربر |

**نکات کلیدی API از مستندات رسمی:**
1. **دو نوع کلید API:** (الف) API Key اصلی برای Integration/خواندن‌ونوشتن موجودیت‌ها — دارای **سهمیه (quota)** و فقط برای همه‌ی کاربران نیست (مقاله 372: دسترسی API تابع تنظیمات اکانت است)؛ (ب) Call Log API Key جداگانه از تب کالرآیدی.
2. **هاب مستندات فنی رسمی:** دیدار یک هاب مستندات فنی جداگانه دارد (API Reference با endpointها + ساختار Request/Response + فیلدها، Webhook payloads، مفاهیم اصلی) + پشتیبانی **n8n** — برای طراحی API فاز B مرجع قرار می‌گیرد (لینک در مقاله «راهنمای Integration با دیدار» id=3008).
3. **وبهوک (مقاله 2284):** رویدادهای موجودیت‌ها (معامله/شخص/شرکت/فعالیت/محصول/فاکتور) به URL مشترک push می‌شوند.
4. **وب‌فرم (مقاله 337):** فرم عمومی با endpoint اختصاصی برای ثبت لید/شخص از سایت مشتری.
5. **SignalR** (`signalr.didar.me/signalr/locoHub`) برای اعلان realtime از جمله pop-up تماس ورودی.
