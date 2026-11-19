# Phase 1: Data Model & Schema Specifications

**Feature**: `002-system-hardening-and-completion` (سامانه CRM پیوند | Peyvand CRM)  
**Spec**: [`specs/002-system-hardening-and-completion/spec.md`](spec.md)  

---

## 1. Entity Relationship Diagram (Refined Architecture)

```mermaid
erDiagram
    User ||--o{ Customer : "owns (owner_id)"
    User ||--o{ Lead : "assigned_to"
    User ||--o{ Deal : "manages (owner_id)"
    User ||--o{ Activity : "assigned_to"
    User ||--o{ Attachment : "uploaded_by"
    User ||--o{ CustomerTimeline : "author"

    Company ||--o{ Customer : "associates (SET NULL on delete)"
    
    Customer ||--o{ CustomerTimeline : "has interactions (CASCADE)"
    Customer ||--o{ Deal : "associated with"
    Customer ||--o{ Activity : "referenced in"
    
    Pipeline ||--o{ PipelineStage : "contains (CASCADE)"
    Pipeline ||--o{ Deal : "contains"
    PipelineStage ||--o{ Deal : "current_stage (SET NULL)"
    
    Lead ||--o| Customer : "converts_to (SET NULL)"
    Lead ||--o{ Activity : "referenced in"
    
    Deal ||--o{ Activity : "referenced in"
```

---

## 2. Updated Entity Definitions & Relationships

### 2.1 Customer & Company Models (`backend/app/models/customer.py`)

#### `Company` Model
| Field | Type | Modifiers | Description |
|---|---|---|---|
| `id` | UUID | PK, default=uuid4 | شناسه یکتای شرکت / سازمان |
| `name` | VARCHAR(150) | NOT NULL, INDEX | نام شرکت یا سازمان |
| `industry` | VARCHAR(100) | NULLABLE | زمینه فعالیت |
| `phone` | VARCHAR(20) | NULLABLE | تلفن ثابت سازمان |
| `website` | VARCHAR(255) | NULLABLE | وب‌سایت |
| `address` | TEXT | NULLABLE | نشانی پستی |
| `owner_id` | UUID | FK(users.id, RESTRICT), NOT NULL | کارشناس یا مدیر مسئول |
| `created_at` | TIMESTAMPTZ | NOT NULL, server_default=now() | زمان ثبت |
| `updated_at` | TIMESTAMPTZ | NOT NULL | زمان آخرین ویرایش |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | تاریخ حذف نرم (سطل زباله) |

- **Updated Relationship**:
  ```python
  customers: Mapped[List["Customer"]] = relationship(
      "Customer",
      back_populates="company",
      cascade="save-update, merge",  # CRITICAL: delete-orphan REMOVED
  )
  ```

#### `Customer` Model
| Field | Type | Modifiers | Description |
|---|---|---|---|
| `id` | UUID | PK, default=uuid4 | شناسه یکتای مشتری |
| `name` | VARCHAR(150) | NOT NULL, INDEX | نام و نام خانوادگی مخاطب |
| `phone` | VARCHAR(20) | UNIQUE, NOT NULL, INDEX | شماره همراه معتبر (یکتا) |
| `email` | VARCHAR(255) | NULLABLE, INDEX | آدرس ایمیل |
| `role_title` | VARCHAR(100) | NULLABLE | سمت سازمانی (مثال: مدیر خرید) |
| `company_id` | UUID | FK(companies.id, SET NULL), NULLABLE, INDEX | شرکت متبوع |
| `source` | VARCHAR(100) | NOT NULL, default="مستقیم (Direct)" | منبع جذب |
| `owner_id` | UUID | FK(users.id, RESTRICT), NOT NULL, INDEX | کارشناس مسئول |
| `tags` | JSONB | NOT NULL, default=[] | برچسب‌های تفکیک |
| `custom_fields` | JSONB | NOT NULL, default={} | فیلدهای سفارشی کاربر |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | حذف نرم |

- **Updated Relationships**:
  ```python
  company: Mapped[Optional["Company"]] = relationship(
      "Company",
      back_populates="customers",
  )
  # NEW: Added explicit owner relationship for eager loading in exports
  owner: Mapped["User"] = relationship(
      "User",
      foreign_keys=[owner_id],
  )
  interactions: Mapped[List["CustomerTimeline"]] = relationship(
      "CustomerTimeline",
      back_populates="customer",
      cascade="all, delete-orphan",
      order_by="desc(CustomerTimeline.created_at)",
  )
  ```

---

### 2.2 Lead Model (`backend/app/models/lead.py`)

#### `LeadStatus` Enum (Source of Truth)
```python
class LeadStatus(str, enum.Enum):
    NEW = "new"              # جدید
    CONTACTED = "contacted"  # تماس اولیه
    QUALIFIED = "qualified"  # واجد شرایط
    CONVERTED = "converted"  # تبدیل شده به مشتری
    LOST = "lost"            # رد شده / سوخته
```

- **Export Labeling Resolution**:
  ```python
  status_labels = {
      LeadStatus.NEW: "جدید",
      LeadStatus.CONTACTED: "تماس برقرار شده",
      LeadStatus.QUALIFIED: "واجد شرایط",
      LeadStatus.CONVERTED: "تبدیل شده",
      LeadStatus.LOST: "رد شده / سوخته",  # Replaced invalid UNQUALIFIED
  }
  ```

---

### 2.3 Attachment Model (`backend/app/models/attachment.py`)

| Field | Type | Modifiers | Description |
|---|---|---|---|
| `id` | UUID | PK, default=uuid4 | شناسه فایل |
| `file_name` | VARCHAR(255) | NOT NULL | نام اصلی پاکسازی‌شده فایل |
| `file_path` | VARCHAR(500) | NOT NULL | مسیر فیزیکی روی دیسک سرور |
| `file_size` | INTEGER | NOT NULL | اندازه بر حسب بایت (حداکثر ۱۰ مگابایت) |
| `mime_type` | VARCHAR(100) | NOT NULL | شناسه استاندارد نوع محتوا |
| `entity_type` | AttachmentEntityType | NOT NULL | نوع موجودیت والد (`customer`, `deal`, `activity`) |
| `entity_id` | UUID | NOT NULL, INDEX | شناسه رکورد والد |
| `uploaded_by_id` | UUID | FK(users.id, RESTRICT), NOT NULL | کاربر بارگذاری‌کننده |
| `created_at` | TIMESTAMPTZ | NOT NULL | تاریخ بارگذاری |

- **Security Constraint Rules**:
  - `file_path` must never contain relative path sequences (`..`) or unapproved root directories.
  - Allowed MIME prefixes: `image/`, `application/pdf`, `application/vnd.ms-excel`, `application/vnd.openxmlformats-officedocument.`, `text/plain`.

---

### 2.4 Complete Model Discovery Registry (`backend/app/models/__init__.py`)

To ensure Alembic autogenerate discovers the complete database graph:
```python
from app.models.user import User, UserRole
from app.models.customer import Company, Customer, CustomerTimeline
from app.models.lead import Lead, LeadStatus, LeadPriority
from app.models.deal import Deal, DealStatus, CurrencyCode, Pipeline, PipelineStage
from app.models.activity import Activity, ActivityType
from app.models.attachment import Attachment, AttachmentEntityType
from app.models.campaign import Campaign, CampaignLog, CampaignChannel, CampaignStatus
from app.models.automation import AutomationRule

__all__ = [
    "User", "UserRole",
    "Company", "Customer", "CustomerTimeline",
    "Lead", "LeadStatus", "LeadPriority",
    "Deal", "DealStatus", "CurrencyCode", "Pipeline", "PipelineStage",
    "Activity", "ActivityType",
    "Attachment", "AttachmentEntityType",
    "Campaign", "CampaignLog", "CampaignChannel", "CampaignStatus",
    "AutomationRule",
]
```
