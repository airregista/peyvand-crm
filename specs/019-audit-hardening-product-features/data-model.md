# Data Model & Schema Specifications: Audit Hardening & Product Parity (019)

## 1. Database Migrations & Indexes

### Alembic Migration 0007: `0007_company_deleted_at_index.py`
این مایگریشن ترتیبی بر روی زنجیره موجود (که آخرین آن `0006_ai_chat_sessions.py` است) ایجاد می‌شود.

```python
"""add company deleted_at index

Revision ID: 0007_company_deleted_at_index
Revises: 0006_ai_chat_sessions
Create Date: 2026-11-24
"""
from alembic import op
import sqlalchemy as sa

revision = '0007_company_deleted_at_index'
down_revision = '0006_ai_chat_sessions'
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_index(
        'ix_companies_deleted_at',
        'companies',
        ['deleted_at'],
        unique=False
    )

def downgrade() -> None:
    op.drop_index('ix_companies_deleted_at', table_name='companies')
```

### Deduping Migration 0001 Downgrade
در فایل `backend/alembic/versions/0001_initial_schema.py:284-309`، بلوک تکراری زیر حذف می‌شود:
- حذف کدهای تکراری `op.drop_table(...)` برای جداول `customer_timelines`, `campaigns`, `automation_rules`, `deals`, `leads`, `customers`, `companies`, `users`.

---

## 2. Entity Constraints & Collision Handling

### Partial Unique Constraints on Phone Numbers
در جداول `leads` و `customers`، شماره‌های تماس صرفاً برای رکوردهای غیرحذف‌شده یکتا هستند:

```sql
-- Leads partial unique index
CREATE UNIQUE INDEX ix_leads_phone_not_deleted ON leads (phone) WHERE deleted_at IS NULL;

-- Customers partial unique index
CREATE UNIQUE INDEX ix_customers_phone_not_deleted ON customers (phone) WHERE deleted_at IS NULL;
```

### Trash Restoration Conflict Matrix

| وضعیت رکورد در زباله | وضعیت در جدول فعال | رفتار هنگام فراخوانی Restore | کد وضعیت HTTP | پیام کاربر |
|---|---|---|---|---|
| شماره ۰۹۱۲... در زباله | هیچ رکورد فعالی با این شماره نیست | بازیابی موفق، `deleted_at = NULL` | `200 OK` | رکورد با موفقیت بازیابی شد |
| شماره ۰۹۱۲... در زباله | رکورد دیگری با همان شماره فعال است | پرتاب `IntegrityError` و تبدیل به ۴۰۹ | `409 Conflict` | این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است |

---

## 3. Automation Schema & Delayed Action Jobs

### JSONB Action Schema in `AutomationRule`
بر اساس اصل سادگی Ponytail و ساختار موجود در `backend/app/models/automation.py`، اکشن‌های اتومیشن به صورت آرایه `JSONB` در ستون `actions` از جدول `automation_rules` ذخیره می‌شوند و نیازی به ایجاد جدول رابطه‌ای جدید نیست. اعتبارسنجی ساختار داده‌ها در لایه اسکیمای Pydantic (`backend/app/schemas/automation.py`) انجام می‌گیرد:

```python
class ActionType(str, Enum):
    SEND_SMS = "SEND_SMS"
    SEND_EMAIL = "SEND_EMAIL"
    CREATE_TASK = "CREATE_TASK"
    UPDATE_FIELD = "UPDATE_FIELD"

class AutomationActionSchema(BaseModel):
    action_type: ActionType
    template_id: Optional[str] = None
    delay_offset_seconds: int = Field(default=0, ge=0)
    payload_template: Optional[Dict[str, Any]] = None
```

### Delayed Task Payload (ARQ Queue via Redis)

```json
{
  "task_name": "execute_delayed_automation_action",
  "rule_id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "action_index": 0,
  "entity_type": "deal",
  "entity_id": "f8a7b6c5-d4e3-2a1b-0c9d-8e7f6a5b4c3d",
  "trigger_stage_id": "3e2d1c0b-a9f8-7e6d-5c4b-3a2f1e0d9c8b",
  "enqueued_at": "2026-11-24T18:00:00Z",
  "run_at": "2026-11-25T18:00:00Z"
}
```

#### Re-evaluation Logic at Execution Time:
1. استعلام وضعیت `deal = await db.get(Deal, UUID(entity_id))`.
2. اگر `deal is None` یا `deal.deleted_at is not None`: ثبت رویداد لغو و خروج.
3. اگر `str(deal.stage_id) != trigger_stage_id`: ثبت رویداد لغو (تغییر مرحله در طول دوره تأخیر) و خروج.
4. در غیر این صورت: اجرای عمل ارسال پیامک یا ایمیل.

---

## 4. Redis Token Denylist Model

کلیدهای ابطال توکن احراز هویت در ردیس بر مبنای `jti` (شناسه یکتای توکن JWT) یا هش رشته توکن ذخیره می‌شوند:

```text
Key: denylist:token:{jti}
Value: "revoked"
TTL: باقی‌مانده زمان اعتبار توکن بر حسب ثانیه (مثلاً تا انقضای ۱۲ ساعته توکن)
```

- در میدل‌ور / اعتبارسنجی وابستگی `get_current_user`:
  بررسی `redis.exists(f"denylist:token:{jti}")`؛ در صورت وجود مقدار، پرتاب `401 Unauthorized` با پیام «نشست کاربری شما پایان یافته است».

---

## 5. Streaming Export Generator Model ($O(1)$ Memory)

برای جلوگیری از بافر کردن دیتابیس در حافظه، استخراج رکوردها از کورسورهای ناهمگام استریمینگ SQL (`stream_scalars`) بهره می‌برد:

```python
async def stream_leads_csv(db: AsyncSession, query: Select) -> AsyncGenerator[str, None]:
    # 1. Yield UTF-8 BOM
    yield "\ufeff"
    
    # 2. Yield Header row
    yield "شناسه,نام,نام خانوادگی,شماره تماس,شرکت,وضعیت,مسئول,تاریخ ایجاد\n"
    
    # 3. Stream data rows line by line
    result_stream = await db.stream_scalars(query)
    async for lead in result_stream:
        row = [
            str(lead.id),
            sanitize_formula(lead.first_name),
            sanitize_formula(lead.last_name),
            sanitize_formula(lead.phone),
            sanitize_formula(lead.company_name or ""),
            lead.status.value,
            lead.owner.full_name if lead.owner else "",
            format_shamsi(lead.created_at)
        ]
        yield ",".join(f'"{val}"' for val in row) + "\n"
```

#### Formula Sanitization Algorithm:
```python
def sanitize_formula(val: str) -> str:
    if not val:
        return ""
    # Defense against Excel DDE / CSV Formula Injection
    if val.startswith(("=", "+", "-", "@", "\t", "\r")):
        return "'" + val
    return val
```
