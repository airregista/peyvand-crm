# Contract: Deals & Pipeline API (Soft Delete, Won/Lost Segregation, Board Metrics)

## 1. Delete Deal (حذف نرم معامله به سطل بازیافت)

- **Endpoint**: `DELETE /api/v1/deals/{deal_id}`
- **Auth**: Bearer Token / Cookie.
- **Roles**: `admin`, `sales_manager`, `sales_agent` (فقط مالک معامله).

### Headers:
- `Authorization: Bearer <token>` یا کوکی `peyvand_access`

### Responses:
- **204 No Content**: معامله با موفقیت حذف نرم شد (`deleted_at` ست شد).
- **409 Conflict** (در صورت وجود فعالیت فعال متصل):
  ```json
  {
    "detail": "حذف معامله ممکن نیست: این معامله دارای فعالیت‌های در جریان است. ابتدا فعالیت‌ها را تکمیل یا حذف نمایید."
  }
  ```
- **403 Forbidden** (اگر Agent مالک معامله نباشد):
  ```json
  {
    "detail": "شما مجوز حذف این معامله را ندارید."
  }
  ```
- **404 Not Found**:
  ```json
  {
    "detail": "معامله مورد نظر یافت نشد."
  }
  ```

---

## 2. Pipeline Board Data (بورد کاریز تفکیک‌شده)

- **Endpoint**: `GET /api/v1/deals/board`
- **Query Params**:
  - `pipeline_id` (optional, UUID): شناسه کاریز (پیش‌فرض: کاریز پیش‌فرض).
  - `status` (optional, string): وضعیت فیلتر: `open` (پیش‌فرض), `won`, `lost`, `all`.
  - `owner_id` (optional, UUID): فیلتر بر اساس کارشناس مسئول (ویژه مدیران).

### Response (`PipelineBoardResponse`):
```json
{
  "pipeline_id": "p1a2b3c4-...",
  "pipeline_title": "کاریز پیش‌فرض فروش",
  "total_deal_count": 12,
  "total_pipeline_value": 736000000.0,
  "stages": [
    {
      "id": "s1a2b3c4-...",
      "title": "تماس و کشف نیاز",
      "order_index": 0,
      "win_probability": 10,
      "rotten_days": 7,
      "color_token": "emerald",
      "total_value": 401000000.0,
      "deals_count": 8,
      "deals": [
        {
          "id": "d1a2b3c4-...",
          "title": "فروش تجهیزات شبکه",
          "value": 150000000.0,
          "currency": "TOMAN",
          "status": "open",
          "customer": {
            "id": "c1a2b3c4-...",
            "name": "شرکت فناوری نوین"
          },
          "owner": {
            "id": "u1a2b3c4-...",
            "full_name": "امیرحسین رضایی"
          },
          "expected_close_date": "2026-12-01T00:00:00Z",
          "is_rotten": false,
          "last_activity_at": "2026-11-20T14:30:00Z"
        }
      ]
    }
  ]
}
```

*نکته*: در حالت پیش‌فرض (`status=open`)، مقادیر `total_deal_count` و `total_pipeline_value` منحصراً حاصل جمع معاملات فعال در جریان هستند.

---

## 3. Transition Deal Stage (انتقال مرحله)

- **Endpoint**: `PATCH /api/v1/deals/{deal_id}/stage`
- **Request Payload**:
  ```json
  {
    "stage_id": "s2b3c4d5-...",
    "status": "open",
    "lost_reason_category": null,
    "lost_reason_notes": null
  }
  ```
- **Guards**:
  - اگر معامله در وضعیت `lost` یا `won` باشد و فیلد `status` به صراحت به `open` تغییر داده نشود:
    - **400 Bad Request**:
      ```json
      {
        "detail": "معامله بسته شده است؛ تغییر مرحله امکان‌پذیر نیست مگر اینکه معامله ابتدا بازگشایی شود."
      }
      ```
