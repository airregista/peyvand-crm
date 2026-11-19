# API Contract Specification: 001-crm-core (سامانه CRM پیوند | Peyvand CRM)

All endpoints are prefixed with `/api/v1`. Authentication is passed via `Authorization: Bearer <token>` or secure HTTP-only cookies.

---

## 0. Common Schemas & Protocols

### 0.1 Generic Standard Pagination (`PaginatedResponse[T]` - FR-021)
All listing endpoints return this standard schema:
```json
{
  "items": [ ... ],
  "total": 142,
  "page": 1,
  "page_size": 20,
  "total_pages": 8
}
```
Standard query parameters:
- `page`: integer (default: 1)
- `page_size`: integer (default: 20, allowed: 10, 20, 50, max 100)
- `search`: string (optional)
- `sort_by`: string (optional)
- `sort_order`: `asc` | `desc` (default: `desc`)

### 0.2 Error Schema
```json
{
  "detail": "توضیحات خطا",
  "code": "DUPLICATE_PHONE_CUSTOMER_EXISTS",
  "meta": { "customer_id": "uuid", "owner_name": "علی رضایی" }
}
```

---

## 1. Authentication & RBAC

### `POST /auth/otp/request`
- **Access**: Public
- **Body**: `{ "phone": "09121234567" }`
- **Response 200**: `{ "message": "کد تأیید با موفقیت ارسال شد", "expires_in": 120 }`

### `POST /auth/otp/verify`
- **Access**: Public
- **Body**: `{ "phone": "09121234567", "code": "12345", "full_name": "سهراب سپهری" }`
- **Response 200**:
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1Ni...",
    "refresh_token": "eyJhbGciOiJIUzI1Ni...",
    "token_type": "bearer",
    "user": {
      "id": "uuid",
      "phone": "09121234567",
      "full_name": "سهراب سپهری",
      "role": "sales_agent",
      "is_active": true
    }
  }
  ```
- **Response 403**: Account pending admin approval (`is_active = false`).

### `GET /auth/me`
- **Access**: Authenticated (`admin`, `sales_manager`, `sales_agent`)
- **Response 200**: Current user profile and role.

---

## 2. Lead Management

### `GET /leads`
- **Access**:
  - `admin`, `sales_manager`: All leads.
  - `sales_agent`: Scoped to `assigned_to_id == current_user.id`.
- **Query Params**: `status`, `priority`, `source`, `page`, `page_size`, `search`.
- **Response 200**: `PaginatedResponse[LeadResponse]`

### `POST /leads`
- **Access**: Authenticated.
- **Cross-Dedup Validation (FR-004)**: If `phone` exists in `customers`:
  - Returns `409 Conflict`:
    ```json
    {
      "code": "PHONE_EXISTS_AS_CUSTOMER",
      "detail": "این شماره قبلاً به عنوان مشتری ثبت شده است.",
      "customer_id": "uuid",
      "customer_name": "رضا کمالی"
    }
    ```
- **Body**:
  ```json
  {
    "full_name": "سارا محمدی",
    "phone": "09129876543",
    "email": "sara@example.com",
    "company_name": "شرکت نوآوران",
    "source": "Instagram",
    "priority": "high",
    "assigned_to_id": "uuid-optional"
  }
  ```

### `PATCH /leads/{id}` (Field-Level Partial Update - FR-022)
- **Access**: Owner or Manager.
- **Body**: Partial lead schema (`model_dump(exclude_unset=True)`).

### `POST /leads/{id}/convert` (Atomic Conversion - FR-005)
- **Access**: Owner or Manager.
- **Body**:
  ```json
  {
    "create_deal": true,
    "deal_title": "خرید پکیج طلایی CRM",
    "deal_value": 25000000,
    "currency": "TOMAN",
    "pipeline_id": "uuid",
    "stage_id": "uuid"
  }
  ```
- **Response 200**: `{ "status": "converted", "customer_id": "uuid", "deal_id": "uuid-or-null" }`

---

## 3. Customers & Companies (Unified Route `/customers`)

### `GET /customers`
- **Access**: Scoped by role.
- **Query Params**: `is_company: bool`, `source`, `tag`, `owner_id`, `page`, `page_size`.
- **Response 200**: `PaginatedResponse[CustomerResponse]`

### `POST /customers`
- **Access**: Authenticated.

### `PATCH /customers/{id}` (Field-Level Partial Update - FR-022)
- **Access**: Owner or Manager.
- **Body**: Partial customer fields.

### `PATCH /customers/{id}/assign`
- **Access**: `admin`, `sales_manager` only.
- **Body**: `{ "owner_id": "uuid-sales-agent" }`

---

## 4. Deals & Pipeline Kanban

### `GET /deals/pipeline/{pipeline_id}`
- **Access**:
  - `sales_agent`: Only own deals; column values aggregate only own deals.
  - `sales_manager`, `admin`: All deals, with optional `agent_id` filter.
- **Response 200**:
  ```json
  {
    "pipeline_id": "uuid",
    "stages": [
      {
        "id": "stage-uuid-1",
        "title": "تماس اولیه",
        "order_index": 0,
        "rotten_days": 7,
        "total_value": 50000000,
        "deal_count": 2,
        "deals": [
          {
            "id": "deal-uuid",
            "title": "پروژه اتوماسیون",
            "value": 25000000,
            "currency": "TOMAN",
            "is_rotten": false,
            "owner_name": "علی رضایی"
          }
        ]
      }
    ]
  }
  ```

### `PATCH /deals/{id}` (Field-Level Partial Update - FR-022)
- **Access**: Owner or Manager.
- **Body**: Partial deal fields.

### `PATCH /deals/{id}/stage`
- **Access**: Owner or Manager.
- **Body**:
  ```json
  {
    "stage_id": "stage-uuid-2",
    "lost_reason_category": "price",
    "lost_reason_notes": "بودجه مشتری کمتر از پیشنهاد بود"
  }
  ```

---

## 5. Tasks, Activities & Calendar

### `GET /activities`
- **Access**: Scoped by role.
- **Query Params**: `start_date`, `end_date`, `type`, `assigned_to`, `page`, `page_size`.
- **Response 200**: `PaginatedResponse[ActivityResponse]`

### `POST /activities`
- **Access**: Authenticated.

### `PATCH /activities/{id}`
- **Access**: Assignee or Manager.
- **Body**: `{ "is_done": true, "note": "جلسه با موفقیت برگزار شد" }`

---

## 6. Real-Time In-App Notifications (Short Polling - FR-008)

### `GET /notifications/poll`
- **Access**: Authenticated.
- **Interval**: Queried every 30-45s via TanStack Query.
- **Response 200**:
  ```json
  {
    "unread_count": 3,
    "notifications": [
      {
        "id": "notif-uuid",
        "type": "TASK_DUE",
        "title": "سررسید تماس با مشتری",
        "message": "تماس با سارا محمدی فرا رسیده است.",
        "entity_type": "activity",
        "entity_id": "uuid",
        "created_at": "2026-11-19T08:30:00Z"
      }
    ]
  }
  ```

---

## 7. File Attachments (Local Storage - FR-020)

### `POST /attachments/upload`
- **Access**: Authenticated.
- **Content-Type**: `multipart/form-data`
- **Form Data**:
  - `file`: UploadFile (max 10MB)
  - `entity_type`: `customer` | `deal` | `activity`
  - `entity_id`: UUID
- **Response 201**:
  ```json
  {
    "id": "attachment-uuid",
    "file_name": "contract.pdf",
    "file_size": 1048576,
    "mime_type": "application/pdf",
    "created_at": "2026-11-19T08:30:00Z"
  }
  ```

### `GET /attachments/{id}/download`
- **Access**: Authenticated (checked via parent entity RBAC ownership).
- **Response**: File streaming download with proper `Content-Disposition`.

### `DELETE /attachments/{id}`
- **Access**: Owner or Manager.

---

## 8. Campaigns (SMS & Email Blasts)

### `POST /campaigns`
- **Access**: `admin`, `sales_manager` only.
- **Body**:
  ```json
  {
    "title": "تخفیف بلک فرایدی",
    "channel": "sms",
    "template_content": "سلام {name} عزیز، تخفیف ۳۰٪ محصولات فعال شد.",
    "target_filter": { "lead_status": "qualified" }
  }
  ```

### `POST /campaigns/{id}/launch`
- **Access**: `admin`, `sales_manager` only.
- **Action**: Enqueues jobs to Redis queue.

---

## 9. Sales Manager Reporting

### `GET /reporting/kpi`
- **Access**: `admin`, `sales_manager` only (`403` for `sales_agent`).
- **Response 200**:
  ```json
  {
    "total_leads_this_month": 45,
    "won_deals_count": 12,
    "won_revenue_tomans": 340000000,
    "conversion_rate_percentage": 26.6,
    "active_pipeline_value": 850000000
  }
  ```

### `GET /reporting/agent-performance`
- **Access**: `admin`, `sales_manager` only.
- **Response 200**: List of agent scorecards with 4 balanced metrics.

---

## 10. Trash Bin & Soft Deletion (FR-016)

### `GET /trash`
- **Access**: `admin`, `sales_manager` only.
- **Query Params**: `entity_type: lead | customer | deal`, `page`, `page_size`.
- **Response 200**: `PaginatedResponse[TrashItemResponse]`

### `POST /trash/{entity_type}/{id}/restore`
- **Access**: `admin`, `sales_manager` only.
- **Action**: Sets `deleted_at = NULL`.

### `DELETE /trash/{entity_type}/{id}/purge`
- **Access**: `admin`, `sales_manager` only.
- **Action**: Permanent physical deletion.

---

## 11. LangGraph AI Assistant & Generative UI (FR-013 & FR-014)

### `POST /ai/chat`
- **Access**: Authenticated.
- **Body**:
  ```json
  {
    "message": "وضعیت لیدهای جدید از اینستاگرام رو نشونم بده و لیدهای با اولویت بالا رو فیلتر کن",
    "thread_id": "optional-uuid"
  }
  ```
- **Response 200**:
  ```json
  {
    "type": "generative_widget",
    "widget": "GenerativeLeadCardList",
    "props": {
      "filter_applied": { "source": "Instagram", "priority": "high" },
      "leads": [ ... ],
      "actions": [
        { "label": "تماس تلفنی", "action_type": "call" },
        { "label": "تبدیل به مشتری", "action_type": "convert" }
      ]
    },
    "text": "در حال حاضر ۲ سرنخ با اولویت بالا از اینستاگرام ثبت شده که نیاز به پیگیری فوری دارند."
  }
  ```
