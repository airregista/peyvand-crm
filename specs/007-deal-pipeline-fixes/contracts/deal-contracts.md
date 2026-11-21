# Contract: Deal Pipeline Mutation Endpoints

**Spec Reference**: `specs/007-deal-pipeline-fixes/spec.md`

---

## 1. `POST /api/v1/deals` (Create Deal)

- **Auth**: Required (`admin`, `sales_manager`, `sales_agent`)
- **Request Body**:
  ```json
  {
    "title": "قرارداد لایسنس سازمانی",
    "value": 150000000,
    "currency": "TOMAN",
    "customer_id": "c0a80123-0000-0000-0000-000000000001",
    "stage_id": "c0a80123-0000-0000-0000-000000000010"
  }
  ```
- **Response** (HTTP 201 Created):
  ```json
  {
    "id": "c0a80123-0000-0000-0000-000000000100",
    "title": "قرارداد لایسنس سازمانی",
    "value": 150000000,
    "currency": "TOMAN",
    "status": "open",
    "pipeline_id": "c0a80123-0000-0000-0000-000000000020",
    "stage_id": "c0a80123-0000-0000-0000-000000000010",
    "customer_id": "c0a80123-0000-0000-0000-000000000001",
    "owner_id": "c0a80123-0000-0000-0000-000000000002",
    "customer": {
      "id": "c0a80123-0000-0000-0000-000000000001",
      "name": "شرکت داده‌پردازی سپهر",
      "phone": "09123456789"
    },
    "created_at": "2026-11-20T14:30:00Z",
    "updated_at": "2026-11-20T14:30:00Z"
  }
  ```

---

## 2. `PATCH /api/v1/deals/{deal_id}/stage` (Stage Transition)

- **Auth**: Required (`admin`, `sales_manager`, assigned `sales_agent`)
- **Request Body**:
  ```json
  {
    "stage_id": "c0a80123-0000-0000-0000-000000000011",
    "status": "open"
  }
  ```
- **Response** (HTTP 200 OK): Serialized `DealResponse` reflecting new stage.

---

## 3. `PATCH /api/v1/deals/{deal_id}` (Update Deal Attributes & Terminal Transitions)

- **Auth**: Required (`admin`, `sales_manager`, assigned `sales_agent`)
- **Request Body (General Edit)**:
  ```json
  {
    "title": "قرارداد لایسنس سازمانی - ویرایش شده",
    "value": 180000000
  }
  ```
- **Request Body (Won)**:
  ```json
  {
    "status": "won"
  }
  ```
- **Request Body (Lost)**:
  ```json
  {
    "status": "lost",
    "lost_reason_category": "قیمت بالا و عدم توافق مالی",
    "lost_reason_notes": "بودجه امسال مشتری تکمیل شده است."
  }
  ```
- **Request Body (Reopen)**:
  - **Auth**: Restricted to `admin` or `sales_manager` (HTTP 403 Forbidden for `sales_agent`)
  ```json
  {
    "status": "open"
  }
  ```
- **Response** (HTTP 200 OK): Serialized `DealResponse` with updated attributes.
