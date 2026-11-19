# Data Model: 001-crm-core (CRM Database Schema - Peyvand CRM)

## 1. Overview
The database is built on **PostgreSQL 16** using **SQLAlchemy 2.0 (asyncio)** and **Alembic** for migrations.

---

## 2. Enums

```sql
CREATE TYPE currency_code AS ENUM ('TOMAN', 'USD', 'EUR');
CREATE TYPE user_role AS ENUM ('admin', 'sales_manager', 'sales_agent');
CREATE TYPE lead_status AS ENUM ('new', 'contacted', 'qualified', 'unqualified', 'converted', 'lost');
CREATE TYPE lead_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE deal_status AS ENUM ('open', 'won', 'lost');
CREATE TYPE activity_type AS ENUM ('call', 'meeting', 'task', 'note', 'message');
CREATE TYPE campaign_channel AS ENUM ('sms', 'email');
CREATE TYPE campaign_status AS ENUM ('draft', 'queued', 'processing', 'completed', 'failed');
CREATE TYPE job_status AS ENUM ('pending', 'running', 'success', 'failed');
CREATE TYPE attachment_entity_type AS ENUM ('customer', 'deal', 'activity');
```

---

## 3. Core Tables

### 3.1 `users`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Unique user identifier |
| `phone` | VARCHAR(15) | UNIQUE, NOT NULL | Mobile number (E.164 / 09xxxxxxxxx) |
| `full_name` | VARCHAR(100) | NOT NULL | Display name |
| `email` | VARCHAR(255) | UNIQUE, NULLABLE | Optional email |
| `role` | user_role | NOT NULL, DEFAULT 'sales_agent' | RBAC role (`admin`, `sales_manager`, `sales_agent`) |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT FALSE | Account state (Admin activates; seeded admin = TRUE) |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.2 `leads`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Lead identifier |
| `full_name` | VARCHAR(150) | NOT NULL | Lead person name |
| `phone` | VARCHAR(20) | UNIQUE, NOT NULL | Unique phone number (Strict Dedup) |
| `email` | VARCHAR(255) | NULLABLE | Email address |
| `company_name` | VARCHAR(150) | NULLABLE | Company represented |
| `source` | VARCHAR(100) | NOT NULL, DEFAULT 'Manual' | Source (Website, Instagram, Referral) |
| `status` | lead_status | NOT NULL, DEFAULT 'new' | Qualification lifecycle |
| `priority` | lead_priority | NOT NULL, DEFAULT 'medium' | Urgency level |
| `assigned_to_id` | UUID | FK(`users.id`), NULLABLE | Assigned sales rep (Manual or Round-Robin) |
| `converted_customer_id` | UUID | FK(`customers.id`), NULLABLE | Resulting customer record |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft deletion timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.3 `companies` (B2B Organizations)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Company identifier |
| `name` | VARCHAR(150) | NOT NULL | Organization name |
| `industry` | VARCHAR(100) | NULLABLE | Industry sector |
| `phone` | VARCHAR(50) | NULLABLE | Main switchboard |
| `website` | VARCHAR(255) | NULLABLE | Web address |
| `owner_id` | UUID | FK(`users.id`), NULLABLE | Account manager |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft deletion timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.4 `customers` (Individuals & Contacts)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Customer identifier |
| `name` | VARCHAR(150) | NOT NULL | Full customer name |
| `phone` | VARCHAR(20) | UNIQUE, NOT NULL | Phone number (Strict Dedup) |
| `email` | VARCHAR(255) | NULLABLE | Email address |
| `company_id` | UUID | FK(`companies.id`), NULLABLE | Associated organization |
| `source` | VARCHAR(100) | NOT NULL, DEFAULT 'Direct' | Acquisition channel |
| `owner_id` | UUID | FK(`users.id`), NOT NULL | Assigned sales expert |
| `tags` | TEXT[] | DEFAULT '{}' | Custom tags |
| `custom_fields` | JSONB | DEFAULT '{}' | Dynamic key-values |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft deletion timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.5 `pipelines` & `pipeline_stages`
#### `pipelines`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Pipeline identifier |
| `title` | VARCHAR(100) | NOT NULL | Pipeline title (e.g. Sales) |
| `is_default` | BOOLEAN | NOT NULL, DEFAULT FALSE | Default pipeline flag |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

#### `pipeline_stages`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Stage identifier |
| `pipeline_id` | UUID | FK(`pipelines.id`), NOT NULL | Pipeline parent |
| `title` | VARCHAR(100) | NOT NULL | Stage title (e.g. Discovery) |
| `order_index` | INT | NOT NULL, DEFAULT 0 | Kanban column order |
| `win_probability` | INT | NOT NULL, DEFAULT 10 | Percentage probability (0-100) |
| `rotten_days` | INT | NOT NULL, DEFAULT 7 | Days without activity before flagged rotten |
| `color_token` | VARCHAR(50) | NOT NULL, DEFAULT 'primary' | CSS variable color token |

---

### 3.6 `deals` (Opportunities)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Deal identifier |
| `title` | VARCHAR(150) | NOT NULL | Deal subject/title |
| `value` | NUMERIC(15, 2)| NOT NULL, DEFAULT 0 | Financial amount |
| `currency` | currency_code | NOT NULL, DEFAULT 'TOMAN' | Currency (TOMAN, USD, EUR) |
| `stage_id` | UUID | FK(`pipeline_stages.id`), NOT NULL | Current stage in Kanban |
| `customer_id` | UUID | FK(`customers.id`), NOT NULL | Primary customer |
| `owner_id` | UUID | FK(`users.id`), NOT NULL | Deal owner |
| `status` | deal_status | NOT NULL, DEFAULT 'open' | Deal result |
| `expected_close_date` | DATE | NULLABLE | Forecast date |
| `won_at` | TIMESTAMPTZ | NULLABLE | Won timestamp (UTC) |
| `lost_reason_category`| VARCHAR(100) | NULLABLE | Categorized loss reason (Price, Competitor, etc.) |
| `lost_reason_notes` | TEXT | NULLABLE | Additional loss context |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft deletion timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |
| `updated_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.7 `activities` (Tasks, Calls, Meetings, Calendar)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Activity identifier |
| `title` | VARCHAR(200) | NOT NULL | Title of task/meeting |
| `type` | activity_type | NOT NULL, DEFAULT 'task' | Activity classification |
| `due_date` | TIMESTAMPTZ | NOT NULL | Scheduled date/time (UTC) |
| `is_done` | BOOLEAN | NOT NULL, DEFAULT FALSE | Completion status |
| `assigned_to_id` | UUID | FK(`users.id`), NOT NULL | Assigned agent |
| `created_by_id` | UUID | FK(`users.id`), NOT NULL | Author (manager or agent) |
| `customer_id` | UUID | FK(`customers.id`), NULLABLE | Linked customer |
| `deal_id` | UUID | FK(`deals.id`), NULLABLE | Linked deal |
| `lead_id` | UUID | FK(`leads.id`), NULLABLE | Linked lead |
| `note` | TEXT | NULLABLE | Details / outcome notes |
| `deleted_at` | TIMESTAMPTZ | NULLABLE | Soft deletion timestamp |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.8 `campaigns` & `campaign_logs`
#### `campaigns`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Campaign identifier |
| `title` | VARCHAR(150) | NOT NULL | Campaign name |
| `channel` | campaign_channel | NOT NULL | SMS or Email |
| `template_content` | TEXT | NOT NULL | Message template (`{name}`) |
| `target_filter` | JSONB | NOT NULL, DEFAULT '{}' | Audience query criteria |
| `status` | campaign_status | NOT NULL, DEFAULT 'draft' | Lifecycle state |
| `total_recipients` | INT | NOT NULL, DEFAULT 0 | Count of targeted contacts |
| `sent_count` | INT | NOT NULL, DEFAULT 0 | Count successfully sent |
| `created_by_id` | UUID | FK(`users.id`), NOT NULL | Manager who created campaign |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

#### `campaign_logs`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Log entry ID |
| `campaign_id` | UUID | FK(`campaigns.id`), NOT NULL | Parent campaign |
| `recipient_contact` | VARCHAR(100) | NOT NULL | Phone or email |
| `status` | VARCHAR(20) | NOT NULL, DEFAULT 'PENDING' | Status: SENT, FAILED, DELIVERED |
| `error_message` | TEXT | NULLABLE | Gateway error if failed |
| `dispatched_at` | TIMESTAMPTZ | NULLABLE | Send timestamp (UTC) |

---

### 3.9 `automations`
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Rule identifier |
| `name` | VARCHAR(150) | NOT NULL | Automation title |
| `event_trigger` | VARCHAR(100) | NOT NULL | e.g. `lead.created`, `deal.stage_changed` |
| `conditions` | JSONB | NOT NULL, DEFAULT '[]' | Expression list (`field == val`) |
| `actions` | JSONB | NOT NULL, DEFAULT '[]' | Actions (`send_sms`, `create_task`) |
| `is_active` | BOOLEAN | NOT NULL, DEFAULT TRUE | Status |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Timestamp (UTC) |

---

### 3.10 `attachments` (File & Document Storage - FR-020)
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | UUID | PK, default `gen_random_uuid()` | Attachment identifier |
| `file_name` | VARCHAR(255) | NOT NULL | Original user file name |
| `file_path` | VARCHAR(500) | NOT NULL | Relative disk path in `backend/uploads/` |
| `file_size` | INT | NOT NULL | File size in bytes (max 10MB = 10,485,760) |
| `mime_type` | VARCHAR(100) | NOT NULL | Validated MIME type (PDF, PNG, JPEG, Excel, Word) |
| `entity_type` | attachment_entity_type | NOT NULL | Attached entity (`customer`, `deal`, `activity`) |
| `entity_id` | UUID | NOT NULL | ID of the parent entity |
| `uploaded_by_id` | UUID | FK(`users.id`), NOT NULL | User who uploaded the file |
| `created_at` | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() | Upload timestamp (UTC) |

*Index: `ix_attachments_entity` on (`entity_type`, `entity_id`)*

---

## 4. Redis Key Namespaces & Data Structures
- **OTP Storage**:
  - Key: `otp:{phone}` (String) -> `{"code": "12345", "attempts": 0}` with `EX 120`.
  - Rate-limit: `otp_rate:{phone}` (String) -> count with `EX 600` (max 5 requests per 10 mins).
- **Session Tokens / Revocation**:
  - Key: `token_blacklist:{jti}` (String) with token TTL.
- **Queue Jobs**:
  - Managed automatically by `ARQ` under Redis namespace `arq:queue`.
