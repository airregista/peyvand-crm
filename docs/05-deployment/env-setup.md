# راهنمای متغیرهای محیطی (env-setup)

> منبع حقیقت: `backend/app/core/config.py` (+ الگو: `.env.example` ریشه و `backend/.env.example`).
> هیچ مقدار واقعی/مخزنی در این جدول نیست — مقادیر مخفی را هرگز commit نکنید.

| کلید | منظور | پیش‌فرض | کِی لازم است |
|---|---|---|---|
| `ENVIRONMENT` | `development` \| `production`؛ production از SECRET_KEY پیش‌فرض و DEV_OTP_BYPASS رد می‌شود | `development` | همیشه |
| `SECRET_KEY` | امضای JWT — حداقل ۳۲ کاراکتر؛ در production مقدار پیش‌فرض = رد بوت | مقدار dev ثابت | همیشه؛ در production **الزامی** تغییر |
| `ALGORITHM` | الگوریتم JWT | `HS256` | پیش‌فرض کافی است |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | عمر access token | `60` | پیش‌فرض کافی است |
| `REFRESH_TOKEN_EXPIRE_DAYS` | عمر refresh token | `7` | پیش‌فرض کافی است |
| `OTP_TTL_SECONDS` | انقضای کد OTP | `120` | پیش‌فرض کافی است |
| `DATABASE_URL` | SQLAlchemy async DSN (postgresql+asyncpg) | DSN لوکال crm_db | همیشه؛ در compose از سرویس postgres می‌آید |
| `REDIS_URL` | آدرس Redis (ARQ + OTP store) | `redis://localhost:6379/0` | همیشه؛ در compose از سرویس redis می‌آید |
| `UPLOAD_DIR` | پوشه‌ی آپلودها | `uploads` (کنار بک‌اند؛ در compose والوم `uploads_data`) | پیش‌فرض کافی است |
| `MAX_UPLOAD_SIZE_BYTES` | سقف حجم هر فایل پیوست — خوانده‌شده در `attachments.py` | `10485760` (۱۰MB) | اختیاری |
| `CORS_ORIGINS` | لیست JSON of مباح مجاز CORS | `["http://localhost:3000","http://127.0.0.1:3000"]` | production: دامنه‌ی واقعی فرانتاند |
| `SMS_PROVIDER` | انتخاب صریح `KAVENEGAR` \| `SMS_IR`؛ خالی = اولین کلیدِ ست‌شده | خالی | فقط برای ارسال SMS واقعی |
| `KAVENEGAR_API_KEY` | کلید کاوه‌نگار — بدون کلید = sandbox (فقط لاگ) | خالی | SMS واقعی |
| `SMS_IR_API_KEY` | کلید SMS.ir — sandbox تا set شدن | خالی | SMS واقعی |
| `SMS_IR_LINE_NUMBER` | شماره خط SMS.ir | خالی | SMS واقعی با SMS.ir |
| `PAKAT_API_KEY` | کلید پاکت — **رزرو plan 020** (هنوز خوانده نمی‌شود) | خالی | بعد از plan 020 |
| `SMTP_HOST` | میزبان ایمیل — خالی = sandbox ایمیل (فقط لاگ) | خالی | ایمیل واقعی (plan 012) |
| `SMTP_PORT` | پورت SMTP | `587` | با SMTP_HOST |
| `SMTP_USER` / `SMTP_PASS` | احراز SMTP | خالی | با SMTP_HOST |
| `LLM_PROVIDER` | انتخاب ارائه‌دهنده AI — **رزرو plan 020** (هنوز خوانده نمی‌شود) | `mock` | بعد از plan 020 |
| `GEMINI_API_KEY` | کلید Gemini — **رزرو plan 020**؛ خالی = mock agent | خالی | بعد از plan 020 |
| `OPENAI_API_KEY` | کلید OpenAI — **رزرو plan 020**؛ خالی = mock agent | خالی | بعد از plan 020 |
| `NEXT_PUBLIC_API_URL` | آدرس API برای فرانتاند — **build-time** inline می‌شود (compose: `build.args`)؛ env رانتیمی اثر ندارد | `http://localhost:8000/api/v1` | compose/بیلد فرانتاند |
| `DEV_OTP_BYPASS` | OTP ثابت `12345` فقط برای ۳ گوشی seed — در production رد بوت | `false` | فقط توسعه |
| `SEED_ON_START` | فقط env سرویس backend در compose: اجرای seed بعد از مایگریشن در بوت | `true` (compose backend) | مسیر A |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | مقدار اولیه‌ی کانتینر postgres | `crm_user` / `crm_pass` / `crm_db` | مسیر A |
