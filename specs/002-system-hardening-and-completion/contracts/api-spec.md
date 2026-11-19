# Phase 1: API Contracts & Interface Specifications

**Feature**: `002-system-hardening-and-completion` (سامانه CRM پیوند | Peyvand CRM)  
**Spec**: [`specs/002-system-hardening-and-completion/spec.md`](../spec.md)  

---

## 1. Authentication & Session Continuity Endpoints

### 1.1 Refresh Access Token

Renews an expiring 60-minute access token using a valid 7-day refresh token.

- **Method**: `POST`
- **Path**: `/api/v1/auth/refresh`
- **Auth**: None (Token passed in payload)
- **Request Body**:
  ```json
  {
    "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```
- **Responses**:
  - `200 OK`:
    ```json
    {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "token_type": "bearer",
      "expires_in_minutes": 60
    }
    ```
  - `401 Unauthorized`:
    ```json
    {
      "detail": "توکن تجدید معتبر نیست یا منقضی شده است."
    }
    ```

---

## 2. Fixed Data Export Endpoints

### 2.1 Export Leads CSV
- **Method**: `GET`
- **Path**: `/api/v1/leads/export`
- **Auth Required**: `Bearer <token>` (`admin` or `sales_manager` role only)
- **Behavior**: Resolves all lead statuses (including `lost`) with Persian column headers and UTF-8 BOM (`\ufeff`) formatting.
- **Responses**:
  - `200 OK`:
    - Header: `Content-Disposition: attachment; filename=peyvand_leads.csv`
    - Content-Type: `text/csv; charset=utf-8`

### 2.2 Export Customers CSV
- **Method**: `GET`
- **Path**: `/api/v1/customers/export`
- **Auth Required**: `Bearer <token>` (`admin` or `sales_manager` role only)
- **Behavior**: Eagerly loads customer owner and company, serializing without `AttributeError`.
- **Responses**:
  - `200 OK`:
    - Header: `Content-Disposition: attachment; filename=peyvand_customers.csv`
    - Content-Type: `text/csv; charset=utf-8`

---

## 3. Secured File Attachment Endpoints

### 3.1 Download Attachment
- **Method**: `GET`
- **Path**: `/api/v1/attachments/{attachment_id}/download`
- **Auth Required**: `Bearer <token>`
- **Authorization Enforcement**:
  - `admin` and `sales_manager`: Allowed to download all attachments.
  - `sales_agent`: Allowed ONLY if `current_user.id == attachment.uploaded_by_id` OR current user is owner of the parent entity (`customer.owner_id`, `deal.owner_id`, or `lead.assigned_to_id`).
- **Responses**:
  - `200 OK`: `FileResponse` with original sanitized filename and validated MIME type.
  - `403 Forbidden`:
    ```json
    {
      "detail": "دسترسی غیرمجاز: شما مجوز دریافت این فایل پیوست را ندارید."
    }
    ```
  - `404 Not Found`:
    ```json
    {
      "detail": "فایل یافت نشد."
    }
    ```

### 3.2 Delete Attachment
- **Method**: `DELETE`
- **Path**: `/api/v1/attachments/{attachment_id}`
- **Auth Required**: `Bearer <token>`
- **Authorization Enforcement**: Same strict RBAC ownership check as download.
- **Responses**:
  - `204 No Content`: Successful deletion (database and disk file removed).
  - `403 Forbidden`: Unauthorized attempt.

---

## 4. High-Performance Analytics & Polling Endpoints

### 4.1 Bounded Notification Polling
- **Method**: `GET`
- **Path**: `/api/v1/notifications/poll`
- **Auth Required**: `Bearer <token>`
- **Behavior**: Executes bounded SQL query with `LIMIT 5` for rotten deals and `LIMIT 10` for pending activities due within 3 hours. Never performs full-table scans in Python.
- **Response**:
  ```json
  {
    "unread_count": 3,
    "due_tasks": [
      {
        "id": "18f3a3f0-4fa3-42e1-95c5-41a4a4087e50",
        "title": "تماس پیگیری پیش‌فاکتور با شرکت پارس",
        "type": "call",
        "due_date": "2026-11-19T14:30:00Z",
        "is_overdue": false
      }
    ],
    "rotten_deals": [
      {
        "id": "27b686d0-b4df-41c3-8f0a-cf11d3311ec8",
        "title": "خرید لایسنس سرور ابری",
        "days_inactive": 12,
        "allowed_days": 7
      }
    ]
  }
  ```

### 4.2 Optimized Sales Leaderboard
- **Method**: `GET`
- **Path**: `/api/v1/reporting/agent-performance`
- **Auth Required**: `Bearer <token>` (`admin` or `sales_manager` only)
- **Behavior**: Uses 2 batched `GROUP BY` queries to compute leaderboard across all sales agents in a single database roundtrip.
- **Response**:
  ```json
  [
    {
      "agent_id": "70d6eb85-3bc6-4074-b52a-995ca7a1c97a",
      "full_name": "امیرحسین رضایی (کارشناس فروش)",
      "phone": "09121111111",
      "won_revenue": 145000000.0,
      "won_deals_count": 8,
      "win_rate_percentage": 72.7,
      "completed_activities_count": 24
    }
  ]
  ```

---

## 5. Automation Event Triggers Payload

### Internal Service Event Dispatch
When core mutation events occur in API routers:
```python
# Event Signature
async def execute_event(
    event_trigger: str,          # e.g. "on_lead_created", "on_deal_stage_changed"
    entity_data: Dict[str, Any], # Serialized entity attributes
    depth: int = 1               # Max recursion depth = 3
) -> List[Dict[str, Any]]
```
- Triggers executed:
  - `on_lead_created`: Triggered after `POST /api/v1/leads` commits.
  - `on_deal_stage_changed`: Triggered after `PATCH /api/v1/deals/{id}/stage` commits.
  - `on_deal_created`: Triggered after `POST /api/v1/deals` commits.
