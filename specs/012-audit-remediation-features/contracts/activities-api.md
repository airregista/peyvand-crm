# Contract: Calendar Activities API (Edit, Delete, Time & Entity Linking)

## 1. Update Activity (ویرایش کامل فعالیت)

- **Endpoint**: `PATCH /api/v1/activities/{activity_id}`
- **Auth**: `admin`, `sales_manager`, `sales_agent` (مالک فعالیت).
- **Request Payload (`ActivityUpdate`)**:
```json
{
  "title": "جلسه دمو و نیازسنجی فنی",
  "type": "meeting",
  "due_date": "2026-11-25T14:30:00Z",
  "is_done": false,
  "note": "بررسی زیرساخت دیتاسنتر مشتری",
  "customer_id": "c1a2b3c4-...",
  "deal_id": "d1a2b3c4-...",
  "lead_id": null
}
```

### Responses:
- **200 OK**:
  ```json
  {
    "id": "act1a2b3-...",
    "title": "جلسه دمو و نیازسنجی فنی",
    "type": "meeting",
    "due_date": "2026-11-25T14:30:00Z",
    "is_done": false,
    "assigned_to": {
      "id": "u1a2b3c4-...",
      "full_name": "امیرحسین رضایی"
    },
    "customer_id": "c1a2b3c4-...",
    "deal_id": "d1a2b3c4-...",
    "note": "بررسی زیرساخت دیتاسنتر مشتری"
  }
  ```
- **403 Forbidden**: دسترسی غیرمجاز.
- **404 Not Found**: اگر فعالیت یا موجودیت متصل یافت نشود.

---

## 2. Delete Activity (حذف فعالیت)

- **Endpoint**: `DELETE /api/v1/activities/{activity_id}`
- **Auth**: `admin`, `sales_manager`, `sales_agent` (مالک فعالیت).
- **Responses**:
  - **204 No Content**: حذف موفق.
  - **403 Forbidden**: اگر کاربر دسترسی به این رکورد نداشته باشد.
  - **404 Not Found**: فعالیت یافت نشود.
