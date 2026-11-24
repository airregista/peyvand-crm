# API Contracts: Autonomous Role-Aware AI Assistant

**Branch**: `018-autonomous-role-ai-assistant` | **Feature Directory**: `specs/018-autonomous-role-ai-assistant`

## 1. Chat & Session Endpoints

Base Path: `/api/v1/ai`

### 1.1 `POST /api/v1/ai/chat`
Execute conversational turn with autonomous tool-calling and Generative UI delivery.

#### Request Body
```json
{
  "message": "تسک های این ماه من رو نشون بده",
  "session_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```
*Note: If `session_id` is omitted or null, the backend automatically initializes a new persistent session.*

#### Response Body (200 OK)
```json
{
  "session_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "message_id": "4b91f531-9234-4a21-99cb-1b2c3d4e5f6a",
  "text": "درود علی عزیز. شما ۳ وظیفه فعال برای این ماه در تقویم کاری خود دارید که جزئیات آن‌ها در کارت زیر نمایش داده شده است:",
  "content": "درود علی عزیز. شما ۳ وظیفه فعال برای این ماه در تقویم کاری خود دارید که جزئیات آن‌ها در کارت زیر نمایش داده شده است:",
  "widget": "TASK_LIST_CARD",
  "widget_type": "TASK_LIST_CARD",
  "data": {
    "activities": [
      {
        "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "title": "جلسه ارائه محصول با شرکت آریا",
        "type": "MEETING",
        "due_date": "2026-11-25T10:30:00Z",
        "due_jalali": "۱۴۰۵/۰۹/۰۴ ساعت ۱۴:۰۰",
        "is_done": false,
        "priority": "HIGH"
      }
    ],
    "total_count": 3
  },
  "widget_payload": {
    "activities": [
      {
        "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
        "title": "جلسه ارائه محصول با شرکت آریا",
        "type": "MEETING",
        "due_date": "2026-11-25T10:30:00Z",
        "due_jalali": "۱۴۰۵/۰۹/۰۴ ساعت ۱۴:۰۰",
        "is_done": false,
        "priority": "HIGH"
      }
    ],
    "total_count": 3
  },
  "reasoning": "۱. بررسی نقش کاربر: کارشناس فروش (sales_agent).\n۲. فراخوانی ابزار list_my_activities با پارامترهای timeframe='this_month' و user_id اختصاصی.\n۳. دریافت ۳ وظیفه از دیتابیس و اعتبارسنجی تاریخ‌ها.\n۴. آماده‌سازی ویجت نمایش تسک‌ها بدون ثبت داده جدید.",
  "reasoning_trace": "۱. بررسی نقش کاربر: کارشناس فروش (sales_agent).\n۲. فراخوانی ابزار list_my_activities با پارامترهای timeframe='this_month' و user_id اختصاصی.\n۳. دریافت ۳ وظیفه از دیتابیس و اعتبارسنجی تاریخ‌ها.\n۴. آماده‌سازی ویجت نمایش تسک‌ها بدون ثبت داده جدید."
}
```
*Note on Field Compatibility*: The backend Pydantic models expose dual field aliases (`text` / `content`, `widget` / `widget_type`, `data` / `widget_payload`, `reasoning` / `reasoning_trace`) so both live streaming and persisted history messages use uniform accessor syntax in the frontend.

---

### 1.2 `GET /api/v1/ai/sessions`
Retrieve all persistent chat sessions for the authenticated user ordered by `updated_at DESC`.

#### Response Body (200 OK)
```json
[
  {
    "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "title": "بررسی وظایف و برنامه‌ریزی ماهانه",
    "created_at": "2026-11-24T08:00:00Z",
    "updated_at": "2026-11-24T08:15:00Z",
    "message_count": 4
  }
]
```

---

### 1.3 `POST /api/v1/ai/sessions`
Create a new blank chat session thread.

#### Request Body
```json
{
  "title": "گفتگوی جدید"
}
```

#### Response Body (201 Created)
```json
{
  "id": "7fa85f64-5717-4562-b3fc-2c963f66af99",
  "title": "گفتگوی جدید",
  "created_at": "2026-11-24T11:00:00Z",
  "updated_at": "2026-11-24T11:00:00Z"
}
```

---

### 1.4 `GET /api/v1/ai/sessions/{id}/messages`
Retrieve message history for a given session.

#### Response Body (200 OK)
```json
[
  {
    "id": "m1-uuid",
    "role": "user",
    "content": "تسک های این ماه من رو نشون بده",
    "widget_type": null,
    "widget_payload": null,
    "reasoning_trace": null,
    "created_at": "2026-11-24T08:14:00Z"
  },
  {
    "id": "m2-uuid",
    "role": "assistant",
    "content": "درود علی عزیز. شما ۳ وظیفه فعال برای این ماه دارید:",
    "widget_type": "TASK_LIST_CARD",
    "widget_payload": { "activities": [...] },
    "reasoning_trace": "۱. بررسی نقش کاربر: sales_agent...",
    "created_at": "2026-11-24T08:14:03Z"
  }
]
```

---

### 1.5 `PATCH /api/v1/ai/sessions/{id}`
Update session title manually.

#### Request Body
```json
{
  "title": "پیگیری قرارداد شرکت پتروشیمی"
}
```

#### Response Body (200 OK)
```json
{
  "id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "title": "پیگیری قرارداد شرکت پتروشیمی",
  "created_at": "2026-11-24T08:00:00Z",
  "updated_at": "2026-11-24T08:15:00Z",
  "message_count": 4
}
```

---

### 1.6 `DELETE /api/v1/ai/sessions/{id}`
Delete a session and all its messages.

#### Response Body (204 No Content)

---

### 1.7 `POST /api/v1/ai/confirm-action` (Human-in-the-Loop FR-018)
Execute staged database mutations after explicit user confirmation click.

#### Canonical Action Types
1. `CREATE_ACTIVITY`: Staged task/meeting/call creation.
2. `COMPLETE_ACTIVITY`: Mark activity completed.
3. `CONVERT_LEAD`: Convert qualified lead to customer account.
4. `UPDATE_DEAL_STAGE`: Move deal to target stage in pipeline.

#### Request Body Examples

**Example A: `CREATE_ACTIVITY`**
```json
{
  "action_type": "CREATE_ACTIVITY",
  "params": {
    "title": "جلسه پیگیری قرارداد با شرکت نوین",
    "type": "MEETING",
    "due_date": "2026-11-25T11:00:00Z",
    "assigned_to_id": "current-user-uuid"
  }
}
```

**Example B: `COMPLETE_ACTIVITY`**
```json
{
  "action_type": "COMPLETE_ACTIVITY",
  "params": {
    "activity_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

**Example C: `CONVERT_LEAD`**
```json
{
  "action_type": "CONVERT_LEAD",
  "params": {
    "lead_id": "l1l2l3l4-e5f6-7890-abcd-ef1234567890"
  }
}
```

**Example D: `UPDATE_DEAL_STAGE`**
```json
{
  "action_type": "UPDATE_DEAL_STAGE",
  "params": {
    "deal_id": "d1d2d3d4-e5f6-7890-abcd-ef1234567890",
    "new_stage_id": "stage-uuid-negotiation"
  }
}
```

#### Response Body (200 OK)
```json
{
  "status": "success",
  "action_type": "CREATE_ACTIVITY",
  "message": "عملیات با موفقیت در پایگاه داده پیوند ثبت شد.",
  "entity_id": "created-or-updated-uuid"
}
```

---

### 1.8 Enum Normalization & Serialization
To ensure robust interoperability between TypeScript uppercase enums (`"MEETING"`, `"CALL"`, `"TASK"`, `"HIGH"`, `"LOW"`) and PostgreSQL lowercase string enums (`"meeting"`, `"call"`, `"task"`, `"high"`, `"low"`), Pydantic schemas in `backend/app/schemas/ai_chat.py` automatically convert enum inputs to lowercase before database operations and serialize them to uppercase in API responses.

---

### 1.9 Standard Error Response Payloads
All endpoints adhere to FastAPI standard error response schema:
```json
{
  "detail": "پیام خطای فارسی قابل فهم برای کاربر"
}
```

#### Common Error Status Codes:
- `400 Bad Request`: Validation failure on malformed action parameters or unknown action type (e.g. `{"detail": "پارامترهای ارسالی نامعتبر است."}`).
- `403 Forbidden`: Unauthorized session access or role-restricted tool execution attempt (e.g. `{"detail": "شما دسترسی لازم برای این عملیات را ندارید."}`).
- `404 Not Found`: Missing session or target entity during `/confirm-action` (e.g. `{"detail": "نشست گفتگو یا موجودیت مورد نظر یافت نشد."}`).
- `409 Conflict`: Stale record conflict when attempting to confirm an action on an entity that has already been modified, converted, or completed concurrently (e.g. `{"detail": "رکورد مورد نظر قبلاً تغییر یافته یا تکمیل شده است."}`).
