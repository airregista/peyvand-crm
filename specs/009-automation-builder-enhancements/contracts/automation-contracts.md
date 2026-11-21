# Contract: Automation Builder Endpoints

**Spec Reference**: `specs/009-automation-builder-enhancements/spec.md`

> **US5 note (2026-11-21)**: Detail-sheet visual polish (FR-011..014) is display-only —
> no endpoint, payload, or schema changes. Existing endpoints below are unchanged.

---

## 1. `GET /api/v1/automations/{id}` (Get Rule Details)

- **Auth**: Required (`admin`, `sales_manager`; HTTP 403 Forbidden for `sales_agent`)
- **Response** (HTTP 200 OK):
  ```json
  {
    "id": "c0a80123-0000-0000-0000-000000000050",
    "name": "پیامک خوش‌آمدگویی سرنخ‌های وبسایت",
    "event_trigger": "on_lead_created",
    "conditions": {
      "field": "source",
      "op": "==",
      "value": "website"
    },
    "actions": [
      {
        "type": "send_sms",
        "message": "سلام {نام} عزیز، درخواست شما دریافت شد. کارشناسان ما به زودی با شماره {شماره} تماس خواهند گرفت."
      },
      {
        "type": "create_task",
        "title": "تماس اولیه با سرنخ جدید",
        "days_due": 1
      }
    ],
    "is_active": true,
    "execution_count": 42,
    "author_id": "c0a80123-0000-0000-0000-000000000002",
    "author_name": "مدیر فروش",
    "created_at": "2026-11-18T10:00:00Z",
    "updated_at": "2026-11-20T12:00:00Z"
  }
  ```

---

## 2. `PATCH /api/v1/automations/{id}` (Update Rule)

- **Auth**: Required (`admin`, `sales_manager`; HTTP 403 Forbidden for `sales_agent`)
- **Request Body**:
  ```json
  {
    "name": "پیامک خوش‌آمدگویی سرنخ‌های وبسایت - ویرایش شده",
    "is_active": true,
    "actions": [
      {
        "type": "send_sms",
        "message": "سلام {نام} گرامی، به پیوند خوش آمدید."
      }
    ]
  }
  ```
- **Response** (HTTP 200 OK): Serialized `AutomationRuleResponse`.

---

## 3. `POST /api/v1/automations` (Create / Duplicate Rule)

- **Auth**: Required (`admin`, `sales_manager`; HTTP 403 Forbidden for `sales_agent`)
- **Request Body**:
  ```json
  {
    "name": "قانون کپی شده",
    "event_trigger": "on_deal_created",
    "conditions": {
      "field": "value",
      "op": ">",
      "value": 10000000
    },
    "actions": [
      {
        "type": "change_stage",
        "stage_id": "c0a80123-0000-0000-0000-000000000010"
      }
    ],
    "is_active": true
  }
  ```
- **Response** (HTTP 201 Created): Serialized `AutomationRuleResponse`.
