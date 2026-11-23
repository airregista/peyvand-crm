# Data Model: Role-Based Analytics, Interactive Visual Charts & System Settings

**Feature Branch**: `013-role-analytics-charts` | **Date**: 2026-11-23

---

## 1. Database Schema Extensions

### 1.1. `users` Table Extension
فیلد سهمیه هدف ماهانه فروش به مدل `User` اضافه می‌شود تا مدیران بتوانند برای هر کارشناس هدف فروش ماهانه (به تومان) تعیین نمایند.

```python
# In backend/app/models/user.py
class User(Base, TimestampMixin, SoftDeleteMixin):
    # Existing fields...
    monthly_quota: Mapped[float | None] = mapped_column(
        Numeric(15, 2),
        nullable=True,
        default=None,
    )
```

### 1.2. `system_settings` Table (تنظیمات سراسری سیستم)
جدول جدید جهت ذخیره‌سازی پیکربندی‌های سراسری پایدار سیستم از جمله سهمیه پیش‌فرض فروش ماهانه شرکت:

```python
# In backend/app/models/system_setting.py
import uuid
from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base, TimestampMixin

class SystemSetting(Base, TimestampMixin):
    __tablename__ = "system_settings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    key: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    value: Mapped[dict | list | str | int | float | bool] = mapped_column(JSONB, nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    updated_by_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
```

#### Database Migration (`0005_user_monthly_quota_and_system_settings.py`)
- **Upgrade**:
  - `op.add_column('users', sa.Column('monthly_quota', sa.Numeric(precision=15, scale=2), nullable=True))`
  - ایجاد جدول `system_settings` با ستون‌های `id`, `key`, `value` (JSONB), `description`, `created_at`, `updated_at`, `updated_by_id`.
  - ایجاد شاخص یکتا روی ستون `key`.
  - درج رکورد اولیه پیش‌فرض: `key='default_monthly_quota'`, `value={"amount": 50000000.0, "currency": "toman"}`, `description='سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان'`.
- **Downgrade**:
  - `op.drop_table('system_settings')`
  - `op.drop_column('users', 'monthly_quota')`

---

## 2. Analytics & Settings Domain Models & Schemas

### 2.1. Pipeline Funnel Analytics (`FunnelStageResponse` & `PipelineFunnelResponse`)
تحلیل مرحله به مرحله قیف فروش کاریز:
```python
class FunnelStageResponse(BaseModel):
    stage_id: uuid.UUID
    stage_name: str
    order: int
    deals_count: int
    total_value: float
    pass_through_rate: float       # درصد انتقال به مرحله بعد (۰ تا ۱۰۰)
    drop_off_rate: float          # درصد ریزش در این مرحله (۰ تا ۱۰۰)

class PipelineFunnelResponse(BaseModel):
    pipeline_id: uuid.UUID
    pipeline_name: str
    total_deals: int
    total_pipeline_value: float
    overall_conversion_rate: float # نرخ تبدیل کل ورودی تا خروجی برنده
    stages: List[FunnelStageResponse]
```

### 2.2. Pipeline Health & Rotting Analysis (`PipelineHealthResponse`)
تحلیل سلامت و فرسودگی معاملات در کاریز:
```python
class StageHealthMetric(BaseModel):
    stage_id: uuid.UUID
    stage_name: str
    rotten_days_threshold: int
    total_deals: int
    rotten_deals_count: int
    rotten_deals_value: float
    healthy_deals_count: int
    healthy_deals_value: float
    rotting_percentage: float      # نسبت معاملات راکد به کل معاملات مرحله

# نکته رفتاری فرسودگی: در صورتی که rotten_days مرحله در دیتابیس NULL یا کوچکتر-مساوی صفر (<= 0) باشد،
# تحلیل فرسودگی برای آن مرحله غیرفعال تلقی شده و مقادیر rotten_deals_count = 0 و rotting_percentage = 0.0 منظور می‌گردد.

class PipelineHealthResponse(BaseModel):
    total_open_deals: int
    total_rotten_deals: int
    total_rotten_value: float
    stages: List[StageHealthMetric]
```

### 2.3. Lost Deals Reason Breakdown (`LostReasonMetric`)
تفکیک علل باخت و شکست مذاکرات:
```python
class LostReasonMetric(BaseModel):
    reason: str
    count: int
    total_lost_value: float
    percentage: float              # سهم درصدی از کل باخت‌ها
```

### 2.4. Lead Source & Conversion Distribution (`LeadSourceMetric`)
سهم منابع ورودی سرنخ‌ها و بازدهی کانال‌ها:
```python
class LeadSourceMetric(BaseModel):
    source: str
    total_leads: int
    converted_leads: int
    conversion_rate_percentage: float
```

### 2.5. Personal Target Progress (`PersonalTargetResponse`)
شاخص پیشرفت هدف ماهانه کارشناس فروش:
```python
class PersonalTargetResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    monthly_quota: float           # سهمیه ماهانه (اختصاصی یا خوانده‌شده از جدول تنظیمات سیستم)
    is_custom_quota: bool          # آیا سهمیه اختصاصی تعیین شده یا مقدار پیش‌فرض شرکتی است
    won_revenue: float             # درآمد محقق‌شده در ماه جاری به تومان
    won_deals_count: int           # تعداد معاملات برنده در ماه جاری
    target_progress_percentage: float # درصد تحقق هدف
    days_remaining: int            # روزهای باقی‌مانده تا پایان ماه
    status: str                    # on_track | behind | achieved (achieved: won >= quota; on_track: progress >= days_passed/days_in_month * 100; behind: other)
```

### 2.6. Agent Activity Breakdown (`AgentActivityBreakdownResponse`)
تفکیک حجم فعالیت‌های کارشناس:
```python
class AgentActivityBreakdownResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    calls_count: int
    meetings_count: int
    tasks_count: int
    notes_count: int
    total_completed: int
    total_overdue: int

# تعریف دقیق فعالیت موعدگذشته (total_overdue): فعالیت‌هایی که due_date < datetime.now(timezone.utc)
# و is_done == False باشد و نوع آن‌ها یادداشت نباشد (type != ActivityType.NOTE).
```

### 2.7. Admin Executive Metrics (`AdminExecutiveResponse`)
شاخص‌های کلان داشبورد مدیر ارشد و تعامل کاربران:
```python
class MonthlyRevenueTrendItem(BaseModel):
    month_name: str
    year_month: str
    revenue: float
    cumulative_revenue: float
    deals_count: int

class UserAdoptionItem(BaseModel):
    user_id: uuid.UUID
    full_name: str
    role: str
    actions_count_7d: int
    last_active_at: Optional[datetime]

class AdminExecutiveResponse(BaseModel):
    total_won_revenue_ytd: float
    total_open_pipeline_value: float
    active_users_7d_count: int
    system_health_status: str       # "healthy" | "warning" | "critical"
    monthly_trends: List[MonthlyRevenueTrendItem]
    user_adoption: List[UserAdoptionItem]
```

### 2.8. System Settings Schemas (`SystemSettingResponse` & `SystemSettingUpdateRequest`)
اسکیماهای مدیریت تنظیمات سراسری سیستم:
```python
class DefaultMonthlyQuotaValue(BaseModel):
    amount: float = Field(..., gt=0, le=1_000_000_000_000, description="سهمیه پیش‌فرض ماهانه به تومان")
    currency: str = Field(default="toman", description="واحد پولی")

class SystemSettingResponse(BaseModel):
    key: str
    value: Any
    description: Optional[str] = None
    updated_at: Optional[datetime] = None

class SystemSettingUpdateRequest(BaseModel):
    value: Any
    description: Optional[str] = None
# اعتبارسنجی اسکیمای کلید: در صورت key == 'default_monthly_quota'، مقدار value باید منطبق با DefaultMonthlyQuotaValue باشد.

### 2.9. Team Comparative Performance (`TeamPerformanceMetric` & `TeamPerformanceResponse`)
آمار مقایسه‌ای عملکرد کارشناسان فروش برای مدیران:
```python
class AgentPerformanceMetric(BaseModel):
    user_id: uuid.UUID
    full_name: str
    won_revenue: float             # درآمد محقق‌شده به تومان
    won_deals_count: int           # تعداد معاملات برنده
    activities_count: int          # کل فعالیت‌های ثبت‌شده
    monthly_quota: float           # سهمیه ماهانه به تومان
    target_progress_percentage: float # درصد تحقق سهمیه

TeamPerformanceResponse = List[AgentPerformanceMetric]
```

### 2.10. User Quota Management Schemas (`UserQuotaUpdateRequest` & `UserQuotaResponse`)
اسکیماهای اختصاصی جهت تنظیم سهمیه توسط مدیر یا مدیر فروش (ایزوله از تغییر نقش/وضعیت کاربر):
```python
from pydantic import BaseModel, Field

class UserQuotaUpdateRequest(BaseModel):
    monthly_quota: float = Field(..., gt=0, le=1_000_000_000_000, description="سهمیه ماهانه فروش به تومان (بزرگتر از صفر)")

class UserQuotaResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    monthly_quota: float
    updated_at: datetime
```

### 2.11. Data Entities & Schema Mapping (Field Aliasing)
جدول تطابق نام‌گذاری فیلدها در پایگاه‌داده و اسکیمای خروجی API جهت جلوگیری از سردرگمی:
| موجودیت دیتابیس / مدل | نام فیلد در DB | مدل اسکیمای Pydantic | نام فیلد در API |
|---|---|---|---|
| `PipelineStage` | `title` | `FunnelStageResponse` | `stage_name` |
| `PipelineStage` | `order_index` | `FunnelStageResponse` | `order` |
| `PipelineStage` | `rotten_days` | `StageHealthMetric` | `rotten_days_threshold` |
| `Deal` | `lost_reason_category` | `LostReasonMetric` | `reason` |
| `User` | `monthly_quota` | `PersonalTargetResponse` | `monthly_quota` |

---

## 3. Real-Time Event Payload (SSE Event)

رویداد منتشرشونده در کانال Redis `reporting:events` و خروجی جریان SSE (بدون نشت شناسه‌های محرمانه موجودیت‌ها):
```json
{
  "type": "reporting_updated",
  "scope": "deals" | "activities" | "leads" | "settings",
  "timestamp": "2026-11-23T12:00:00Z"
}
```
در سطح پروتکل SSE (`text/event-stream`):
```text
event: reporting_updated
data: {"type": "reporting_updated", "scope": "deals", "timestamp": "2026-11-23T12:00:00Z"}
```
