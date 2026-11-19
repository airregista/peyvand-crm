# فاز E — راه‌اندازی (Deployment)

> آخرین به‌روزرسانی: 2026-11-20 (plan 021). پایتون نسخه: **Python 3.12** (Dockerfile `python:3.12-slim`; conda env `ai_bootcamp`).

## دو مسیر پشتیبانی‌شده

### مسیر A — استقرار کامل با Docker Compose (پیشنهادی)

یک دستور، سیستم کاملِ مایگریت‌شده و seed‌شده:

```powershell
docker compose up -d --build
```

- ایمیج بک‌اند با **entrypoint** ساخته می‌شود: اول `alembic upgrade head` (مایگریشن)، بعد اگر `SEED_ON_START=true` (پیش‌فرض compose) اجرای `python -m app.initial_data` (seed). سپس uvicorn بالا می‌آید.
- Seed فقط برای رکوردهای موجود **guard** دارد (idempotent)؛ re-run مشکلی ندارد.
- دسترسی‌ها: فرانتاند `http://localhost:3000` — API `http://localhost:8000/api/v1` — سلامت: `http://localhost:8000/health`
- اثبات مایگریشن داخل کانتینر:

```powershell
docker compose exec backend alembic current
```

- postgres/redis فقط روی **loopback** (127.0.0.1) منتشر می‌شوند — از بیرونِ هاست قابل دسترس نیستند.

### مسیر B — حالت توسعه (compose فقط زیرساخت + فرآیندهای محلی)

```powershell
docker compose up -d postgres redis
cd backend; uvicorn app.main:app --reload --port 8000   # conda env: ai_bootcamp
cd frontend; npm run dev                                 # گیت‌ها: typecheck + lint
```

- در این حالت مایگریشن/seed را دستی اجرا کنید:

```powershell
cd backend
alembic upgrade head
python -m app.initial_data
```

- تست‌ها: `python -m pytest -q` از داخل `backend/` (وابستگی‌های dev: `pip install -r requirements-dev.txt`)

## متغیرهای محیطی

جدول کامل هر کلید در [`env-setup.md`](env-setup.md). الگوی واقعی: `.env.example` (ریشه) و `backend/.env.example` (نام‌کلیدها فقط).

## نکات مایگریشن و Seed

- entrypoint بک‌اند هر بارِ بوت اول مایگریشن، بعد (فقط سرویس backend) seed می‌کند — سرویس worker فقط مایگریشن.
- `SEED_ON_START` را در پروداکشن `true` نگذارید (`initial_data.py` در ENVIRONMENT=production با SystemExit رد می‌کند).
- تولید قفل نسخه‌ها: `backend/constraints.txt` فقط هنگام bump عمدی وابستگی‌ها بازتولید شود (سربرگ فایل).
