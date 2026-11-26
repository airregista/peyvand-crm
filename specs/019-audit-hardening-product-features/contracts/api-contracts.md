# API Contracts: Audit Hardening & Product Parity (019)

## 1. Authentication & Token Revocation

### `POST /api/v1/auth/logout`
خروج امن از سیستم و ابطال توکن فعال در سطح سرور.

- **Headers**:
  - `Authorization: Bearer <jwt_access_token>` (اختیاری در صورت وجود کوکی)
  - `Cookie: access_token=...` (اختیاری در صورت وجود هدر)
- **Request Body**: ندارد (خالی)
- **Response 200 OK**:
  ```json
  {
    "detail": "با موفقیت از سیستم خارج شدید"
  }
  ```
- **Error Responses**:
  - `401 Unauthorized`: در صورت نامعتبر بودن یا عدم ارسال توکن.

---

## 2. Streaming CSV/Excel Export Endpoints

### `GET /api/v1/leads/export`
خروجی استریمینگ با پیشوند UTF-8 BOM و ضد تزریق فرمول برای سرنخ‌ها.

- **Headers**:
  - `Authorization: Bearer <token>`
- **Query Parameters**:
  - `status` (اختیاری): فیلتر وضعیت سرنخ (`NEW`, `CONTACTED`, `QUALIFIED`, `LOST`)
  - `owner_id` (اختیاری): فیلتر بر اساس شناسه کارشناس مسئول (برای ادمین و مدیر؛ برای کارشناس نادیده گرفته شده و خودکار به خود او محدود می‌شود)
  - `format` (اختیاری, پیش‌فرض: `csv`): نوع خروجی (`csv` یا `excel`؛ هر دو فرمت استریمینگ متنی دارای UTF-8 BOM هستند که اکسل مستقیماً و بدون به‌هم‌ریختگی حروف فارسی باز می‌کند)
- **Response Headers**:
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="leads_export_14050904.csv"`
- **Response Body**:
  استریم پیوسته با اولین بایت `\ufeff` به همراه هدر فارسی و سطرهای فیلترشده.

---

### `GET /api/v1/customers/export`
خروجی استریمینگ مشتریان.

- **Headers**:
  - `Authorization: Bearer <token>`
- **Query Parameters**:
  - `company_id` (اختیاری): فیلتر بر اساس شناسه شرکت
  - `owner_id` (اختیاری): فیلتر بر اساس مسئول
  - `search` (اختیاری): فیلتر جستجوی نام، تلفن یا ایمیل
- **Response Headers**:
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="customers_export_14050904.csv"`
- **Response Body**:
  استریم پیوسته خط‌به‌خط UTF-8 BOM.

---

## 3. AI Assistant Action Confirmation Contract

### `POST /api/v1/ai/confirm-action`
اجرای قطعی عملیات مرحله‌بندی شده دستیار هوش مصنوعی با اعتبارسنجی لایه سرویس دامنه (منطبق بر مدل `ConfirmActionRequest` با `params` دیکشنری و شناسه‌های UUID).

- **Request Body (نمونه تغییر مرحله معامله)**:
  ```json
  {
    "action_type": "UPDATE_DEAL_STAGE",
    "params": {
      "deal_id": "f8a7b6c5-d4e3-2a1b-0c9d-8e7f6a5b4c3d",
      "stage_id": "3e2d1c0b-a9f8-7e6d-5c4b-3a2f1e0d9c8b"
    }
  }
  ```
- **Request Body (نمونه ایجاد سرنخ تأییدشده)**:
  ```json
  {
    "action_type": "CREATE_LEAD",
    "params": {
      "first_name": "علی",
      "last_name": "رضایی",
      "phone": "09121111111",
      "company_name": "فناوران نوین",
      "notes": "درخواست دمو"
    }
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "status": "success",
    "message": "عملیات با موفقیت تأیید و اجرا شد",
    "data": {
      "id": "f8a7b6c5-d4e3-2a1b-0c9d-8e7f6a5b4c3d",
      "status": "OPEN"
    }
  }
  ```
- **Response 403 Forbidden**:
  ```json
  {
    "detail": "شما مجوز تغییر مرحله این معامله را ندارید"
  }
  ```

---

## 4. Automation Builder Delayed Actions Contract

### `POST /api/v1/automations`
تعریف قانون اتومیشن مجهز به زمان تأخیر و انتخاب اکشن ایمیل/پیامک (منطبق بر اسکیمای `AutomationRuleCreate`).

- **Request Body**:
  ```json
  {
    "name": "پیگیری قرارداد پس از ۲ روز",
    "event_trigger": "on_deal_stage_changed",
    "conditions": {
      "stage_id": "3e2d1c0b-a9f8-7e6d-5c4b-3a2f1e0d9c8b"
    },
    "actions": [
      {
        "action_type": "SEND_EMAIL",
        "delay_offset_seconds": 172800,
        "payload_template": {
          "subject": "پیگیری پیشنهاد قیمت",
          "template_id": "email-tmpl-01"
        }
      },
      {
        "action_type": "SEND_SMS",
        "delay_offset_seconds": 3600,
        "payload_template": {
          "template_id": "sms-tmpl-02"
        }
      }
    ]
  }
  ```
- **Response 201 Created**:
  ```json
  {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "name": "پیگیری قرارداد پس از ۲ روز",
    "is_active": true,
    "actions_count": 2
  }
  ```

---

## 5. Iranian SMS Pattern Verification Adapter Contract

### Service Interface: `SmsGatewayAdapter`

```python
class SmsPatternPayload(BaseModel):
    phone: str
    token: str
    template_name: str

class SmsSendResult(BaseModel):
    success: bool
    message_id: Optional[str] = None
    cost: Optional[int] = None
    error_message: Optional[str] = None
```

- **Kavenegar Lookup Method**:
  فراخوانی اندپوینت `https://api.kavenegar.com/v1/{API_KEY}/verify/lookup.json?receptor={phone}&token={code}&template={template_name}`.
- **SMS.ir Verify Method**:
  فراخوانی اندپوینت `https://api.sms.ir/v1/send/verify` با ساختار `{"mobile": phone, "templateId": template_id, "parameters": [{"name": "Code", "value": code}]}`.
