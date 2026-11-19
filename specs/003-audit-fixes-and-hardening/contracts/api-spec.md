# API Specification: Audit Remediation, System Hardening & Optimization

**Feature**: `003-audit-fixes-and-hardening`  
**Date**: 2026-11-19  
**Status**: Complete  

---

## 1. Authentication Endpoints

### 1.1 POST `/api/v1/auth/refresh`
Renew an expiring access token.
- **Request Body**:
  ```json
  {
    "refresh_token": "string (JWT)"
  }
  ```
- **Validation**:
  - The decoded token MUST contain claim `"type": "refresh"`. If `"type"` is missing or `"type" != "refresh"`, return `401 Unauthorized` with detail `"توکن دسترسی در این اندپوینت پذیرفته نمی‌شود."`.
- **Error Contract (global)**: All error responses (401/403/404/422/503) return a Persian `detail` message; the reverse direction (refresh token used as Bearer on a resource endpoint) is rejected with `401` and detail `"توکن نامعتبر یا منقضی است."`.
- **Response `200 OK`**:
  ```json
  {
    "access_token": "string (JWT)",
    "token_type": "bearer",
    "expires_in_minutes": 60
  }
  ```

---

## 2. File Attachments Endpoints

### 2.1 POST `/api/v1/attachments/upload`
Upload a document or image securely linked to an authorized parent record.
- **Headers**: `Authorization: Bearer <access_token>`
- **Content-Type**: `multipart/form-data`
- **Form Fields**:
  - `entity_type`: `customer` | `deal` | `lead`
  - `entity_id`: `UUID`
  - `file`: Binary file stream (`UploadFile`)
- **Authorization & Security Checks**:
  1. The parent record MUST exist in active state (`deleted_at IS NULL`).
  2. If the user is a `sales_agent`, they MUST own/be assigned to the parent record.
  3. Max file size: 10 MB.
  4. Physical write to disk MUST run in a worker thread (`asyncio.to_thread`) without blocking the event loop.
- **Response `200 OK`**:
  ```json
  {
    "status": "success",
    "attachment_id": "uuid",
    "file_name": "contract.pdf",
    "file_size": 1048576
  }
  ```

### 2.2 GET `/api/v1/attachments/{attachment_id}/download`
Download a stored attachment (same ownership rules as upload).
- **Headers**: `Authorization: Bearer <access_token>`
- **Authorization**: identical to §2.1 — parent record MUST exist and be active; `sales_agent` MUST own/be assigned to the parent; otherwise `403 Forbidden` (missing attachment or parent → `404`).
- **Response `200 OK`**: binary stream with `Content-Disposition: attachment; filename="<file_name>"` and stored `Content-Type`.
- **Early Size Guard**: requests whose `Content-Length` exceeds 10 MB are rejected before transfer (HTTP 413); streamed reads abort once buffered bytes exceed the limit.

---

## 3. Lead Conversion Endpoint

### 3.1 POST `/api/v1/leads/{lead_id}/convert`
Convert a qualified lead into a permanent customer and optionally create a deal.
- **Headers**: `Authorization: Bearer <access_token>`
- **Request Body**:
  ```json
  {
    "create_deal": true,
    "deal_title": "قرارداد فروش سازمانی",
    "deal_amount": 50000000
  }
  ```
- **Behavior**:
  - Creates the `Customer` record.
  - Updates `lead.status = "converted"`.
  - When `create_deal == true`:
    - Resolves the active default `Pipeline`.
    - Resolves the initial `PipelineStage` (stage with lowest `order_index`).
    - Creates the `Deal` with `pipeline_id` and `stage_id` populated.
- **Response `200 OK`**:
  ```json
  {
    "status": "success",
    "message": "سرنخ با موفقیت به مشتری تبدیل شد.",
    "customer_id": "uuid",
    "deal": {
      "id": "uuid",
      "title": "قرارداد فروش سازمانی",
      "pipeline_id": "uuid",
      "stage_id": "uuid"
    }
  }
  ```

---

## 4. Bulk CSV Import Endpoints

### 4.1 POST `/api/v1/customers/import` & POST `/api/v1/leads/import`
High-speed bulk import with in-memory duplicate resolution.
- **Headers**: `Authorization: Bearer <access_token>`
- **Content-Type**: `multipart/form-data`
- **Form Field**: `file`: CSV file (`.csv`)
- **Performance Constraints**:
  - Single batch `SELECT ... WHERE phone IN (...)` for existing phone check.
  - Single bulk commit transaction.
- **Response `200 OK`**:
  ```json
  {
    "status": "success",
    "total_rows": 500,
    "imported_count": 485,
    "skipped_count": 15,
    "errors": [
      {
        "row": 12,
        "phone": "09121112233",
        "reason": "مشتری با این شماره تماس از قبل وجود دارد."
      }
    ]
  }
  ```

---

## 5. Bounded Listing Endpoints

### 5.1 GET `/api/v1/activities`
- **Query Params**: `page: int = 1`, `page_size: int = 50`, `from_date`, `to_date`, `activity_type`, `is_done`.
- **Validation**: `page >= 1`; `1 <= page_size <= 100` — out-of-range values are rejected with `422 Unprocessable Entity` and a Persian error message (no silent clamping).
- **Response `200 OK`**: `PaginatedResponse[ActivityResponse]`

### 5.2 GET `/api/v1/trash`- **Query Params**: `page: int = 1`, `page_size: int = 50`.
- **Validation**: same `page_size` bounds as §5.1 (`422` on violation).
- **Response `200 OK`**: `PaginatedResponse[TrashItemResponse]`

### 5.3 GET `/api/v1/customers/companies/all`
- **Query Params**: `page: int = 1`, `page_size: int = 50` (unified with §5.1/§5.2; the previous default of 100 was an inconsistency — see Data-Model §1.5).
- **Validation**: same `page_size` bounds as §5.1 (`422` on violation).
- **Response `200 OK`**: `PaginatedResponse[CompanyResponse]`

---

## 6. Campaign Asynchronous Queue Endpoints

### 6.1 POST `/api/v1/campaigns/{campaign_id}/launch`
Enqueues a marketing campaign batch for asynchronous background delivery via ARQ.
- **Headers**: `Authorization: Bearer <access_token>` (Role: `admin` or `sales_manager`)
- **Path Param**: `campaign_id: UUID`
- **Behavior**:
  1. Resolves active campaign; returns `404 Not Found` if missing.
  2. Attempts connection to Redis/ARQ worker queue pool.
  3. **Queue Fallback (Option A - Revert to Draft)**: If Redis/ARQ connection fails, catches the error, ensures `campaign.status` remains or reverts to `draft`, logs the failure, and returns `503 Service Unavailable` with message: `"خطا در برقراری ارتباط با صف پردازش پیام‌ها. وضعیت کمپین در حالت پیش‌نویس باقی ماند."`
  4. On successful queue connection: updates `campaign.status = "sending"` and enqueues `dispatch_campaign_batch(campaign_id)` in ARQ.
- **Response `200 OK`**:
  ```json
  {
    "id": "uuid",
    "title": "جشنواره تابستانه",
    "channel": "sms",
    "status": "sending",
    "total_recipients": 150,
    "sent_count": 0,
    "created_at": "2026-11-19T00:00:00Z"
  }
  ```
