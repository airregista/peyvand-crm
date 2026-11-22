# Contract: Campaigns API & SSE Live Updates

## 1. Live Campaign Status Stream via SSE

- **Endpoint**: `GET /api/v1/campaigns/stream`
- **Headers**:
  - `Accept: text/event-stream`
- **Auth**: `admin`, `sales_manager` (کوکی یا پارامتر `token`).

### Event Stream Format:
```text
event: ping
data: {"time": "2026-11-22T10:05:00Z"}

event: campaign_status
data: {"id": "cmp1a2b3-...", "status": "sending", "sent_count": 5420, "failed_count": 12, "total_recipients": 14535}

event: campaign_status
data: {"id": "cmp1a2b3-...", "status": "completed", "sent_count": 13523, "failed_count": 1012, "total_recipients": 14535}
```

---

## 2. Edit Draft Campaign (ویرایش کمپین پیش‌نویس)

- **Endpoint**: `PATCH /api/v1/campaigns/{campaign_id}`
- **Auth**: `admin`, `sales_manager`.
- **Request Payload**:
```json
{
  "title": "کمپین تخفیف یلدا - اصلاحیه",
  "template_content": "سلام {name} عزیز، جشنواره ویژه یلدا با ۲۰٪ تخفیف آغاز شد."
}
```
- **Responses**:
  - **200 OK**: مشخصات جدید کمپین.
  - **409 Conflict**: اگر کمپین در وضعیتی غیر از `draft` باشد:
    ```json
    {
      "detail": "فقط کمپین‌های در وضعیت پیش‌نویس قابل ویرایش هستند."
    }
    ```

---

## 3. Duplicate Campaign (تکثیر کمپین)

- **Endpoint**: `POST /api/v1/campaigns/{campaign_id}/duplicate`
- **Auth**: `admin`, `sales_manager`.
- **Response**: **201 Created** کمپین جدید در وضعیت `draft` با عنوان `کپی از {title}` و مشخصات یکسان.

---

## 4. Delete Campaign (حذف نرم کمپین - Soft Delete)

- **Endpoint**: `DELETE /api/v1/campaigns/{campaign_id}`
- **Auth**: `admin`, `sales_manager`.
- **Note**: حذف نرم با تنظیم `deleted_at` انجام شده و رکورد از لیست‌های فعال فیلتر می‌شود؛ طبق فرضیات `spec.md` بازیابی کمپین از تب‌های `/trash` در اسکوپ فعلی نیست.
- **Responses**:
  - **204 No Content**: حذف نرم موفق (`deleted_at` ست شد).
  - **409 Conflict**: اگر کمپین در حال ارسال (`sending` یا `queued`) باشد:
    ```json
    {
      "detail": "کمپین در حال ارسال قابل حذف نیست."
    }
    ```

---

## 5. Campaign Recipient Logs (مشاهده لاگ‌های جزئیات ارسال)

- **Endpoint**: `GET /api/v1/campaigns/{campaign_id}/logs`
- **Query Params**:
  - `page` (int, default 1)
  - `page_size` (int, default 50)
  - `status` (optional: `sent`, `failed`)
- **Response**:
```json
{
  "items": [
    {
      "id": "log1a2b3-...",
      "recipient": "09121112233",
      "status": "failed",
      "error_message": "شماره در بلک‌لیست مخابراتی است (رد پیامک تبلیغاتی)",
      "sent_at": "2026-11-22T09:30:15Z"
    }
  ],
  "total": 1012,
  "page": 1,
  "page_size": 50
}
```

---

## 6. Launch Campaign Guard (گارد مخاطب صفر)

- **Endpoint**: `POST /api/v1/campaigns/{campaign_id}/launch`
- **Response Guard**:
  - اگر `campaign.total_recipients == 0`:
    - **400 Bad Request**:
      ```json
      {
        "detail": "امکان ارسال کمپین بدون مخاطب وجود ندارد. لطفاً فیلتر جامعه هدف را بررسی نمایید."
      }
      ```
