# Session Report — 2026-11-21: Spec 009, T037 (Phase 9 Live Evidence)

## هدف
تولید مدرک تأیید زنده‌ی گیت‌های فاز ۹ (T031–T036) که در converge دوم (Phase 10) به‌عنوان T037 شناسایی شد: سناریوی ۵ quickstart، اسکرین‌شات موبایل 375px، و `npm run build` با بررسی باندل.

## محیط
- استک زنده: `next dev` (:3000) + compose بک‌اند (postgres/redis/backend/worker) — همه سالم.
- ورود: OTP واقعی با کاربر ADMIN (09121234567). کد فقط از Redis خوانده شد و در هیچ فایلی ذخیره نشد.
- ابزار: playwright-cli (کرومیوم) برای تعامل و اسکرین‌شات؛ بررسی DOM با evaluate.

## سناریوی ۵ — Polish بصری شیت جزئیات (FR-011..014, SC-006/007)

1. قانون تستی با عنوان ۵۱ کاراکتری «قانون خوش‌آمدگویی سرنخ‌های دریافتی از کمپین تابستان» از طریق فرم UI ساخته شد (POST 201).
2. **FR-011 (کارت لیست)**: `h3` عنوان در کارت — `textOverflow != ellipsis`، `scrollWidth == clientWidth` (147/147)؛ بدون برش. PASS
3. **FR-011 (هدر شیت)**: `SheetTitle` — بدون ellipsis، بدون کلیپ، ارتفاع ۴۸px (شکستن به دو خط). PASS
4. **FR-012**: دقیقاً **یک** دکمه X (`lucide-x`) در `role="dialog"` شمارش شد. PASS
5. **FR-013**: ردیف‌های هدر نودها `flex items-center`؛ برچسب‌ها روی یک بیس‌لاین. PASS
6. **FR-014 / SC-006**: برچسب فارسی اولیه («ایجاد سرنخ جدید»، «ارسال خودکار پیامک») + کلید فنی (`on_lead_created`، `send_sms`) به‌صورت `dir="ltr"` متن ثانویه کوچک. PASS
7. **FR-010 (موبایل)**: viewport 375×812 — عنوان کامل دو خطی، بدون overflow افقی (تحلیل تصویری اسکرین‌شات). PASS
8. قانون تستی پس از تست از DB حذف شد (DELETE 1).

### اسکرین‌شات‌ها
- `docs/04-implementation-log/evidence/spec009/sheet-desktop-1280.png` (1280px)
- `docs/04-implementation-log/evidence/spec009/sheet-mobile-375.png` (375px)

هر دو با تحلیل تصویری تأیید شدند: عنوان کامل، یک X، برچسب‌های هم‌تراز، فارسی اولیه + کلید فنی ثانویه.

## باندل (SC-004)
- `npm run build`: موفق، ۱۳ صفحه static.
- کانواس گره‌ای در chunk صفحه اتومیشن: **39KB** (شامل کل کد صفحه و وابستگی‌های اشتراکی؛ خود کانواس SVG/Tailwind خالص است).
- **صفر** وابستگی canvas خارجی (react-flow/reactflow/drawflow/rete/jointjs در package.json نیست) — «zero-dependency» برقرار.

## نتیجه
T037 تکمیل — فاز ۹ حالا دارای مدرک کامل است. spec 009 همگرا.
