# Contract: Leads API (Security, Rejection, Notes & Timeline)

## 1. Convert Lead to Customer (با گارد مالکیت)

- **Endpoint**: `POST /api/v1/leads/{lead_id}/convert`
- **Auth**: Bearer Token or `peyvand_access` cookie.
- **Roles**: `admin`, `sales_manager`, `sales_agent` (فقط سرنخ خودش).

### Request Payload (`LeadConvertRequest`):
```json
{
  "deal_title": "قرارداد فروش نرم‌افزار",
  "deal_value": 150000000.0,
  "create_deal": true
}
```

### Responses:
- **200 OK**:
  ```json
  {
    "customer": {
      "id": "c1f2e3d4-...",
      "name": "محمدرضا سلطانی",
      "phone": "09120000001",
      "owner_id": "u1a2b3c4-..."
    },
    "deal": {
      "id": "d1e2f3a4-...",
      "title": "قرارداد فروش نرم‌افزار",
      "value": 150000000.0,
      "status": "open"
    },
    "assigned_to_name": "امیرحسین رضایی",
    "message": "سرنخ با موفقیت به مشتری تبدیل شد."
  }
  ```
- **400 Bad Request** (اگر قبلاً تبدیل شده باشد):
  ```json
  {
    "detail": "این سرنخ قبلاً به مشتری تبدیل شده است."
  }
  ```
- **403 Forbidden** (اگر سرنخ متعلق به کارشناس دیگری باشد):
  ```json
  {
    "detail": "شما مجوز تبدیل این سرنخ را ندارید."
  }
  ```
- **404 Not Found**:
  ```json
  {
    "detail": "سرنخ مورد نظر یافت نشد."
  }
  ```

---

## 2. Reject Lead with Reason (رد سرنخ با دلیل)

- **Endpoint**: `POST /api/v1/leads/{lead_id}/reject`
- **Auth**: Bearer Token / Cookie.
- **Roles**: `admin`, `sales_manager`, `sales_agent` (فقط سرنخ خودش).

### Request Payload:
```json
{
  "lost_reason": "عدم تطابق ویژگی‌های درخواستی با محصول فعلی",
  "notes": "متقاضی نیاز به ماژول تولید داشت که فعلاً در نسخه فعلی نیست."
}
```

### Response:
- **200 OK**:
  ```json
  {
    "id": "l1a2b3c4-...",
    "full_name": "علی رضایی",
    "status": "lost",
    "lost_reason": "عدم تطابق ویژگی‌های درخواستی با محصول فعلی",
    "notes": "متقاضی نیاز به ماژول تولید داشت...",
    "updated_at": "2026-11-22T10:00:00Z"
  }
  ```

---

## 3. Update Lead Notes (ویرایش یادداشت سرنخ)

- **Endpoint**: `PATCH /api/v1/leads/{lead_id}`
- **Auth**: Bearer Token / Cookie.
- **Roles**: `admin`, `sales_manager`, `sales_agent` (فقط سرنخ خودش).

### Request Payload (`LeadUpdate`):
```json
{
  "notes": "جلسه اولیه برگزار شد؛ متقاضی درخواست پیش‌فاکتور رسمی دارد."
}
```

### Response:
- **200 OK**: بازگرداندن `LeadResponse` به‌روزرسانی شده.
