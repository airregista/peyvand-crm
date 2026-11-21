# Data Model & Schema Definitions: 009-automation-builder-enhancements

**Feature**: `009-automation-builder-enhancements`
**Status**: Ready
**Date**: 2026-11-20

---

> **As-Built Reconciliation (2026-11-21, T030)**: پیاده‌سازی نهایی به‌جای کلاس‌های
> `Enum` بخش ۱، از allow-listهای رشته‌ای (`AUTOMATION_EVENTS` در
> `backend/app/services/automation_service.py` و `ALLOWED_AUTOMATION_EVENTS` در
> `backend/app/schemas/automation.py` با `field_validator`) استفاده می‌کند؛ هم‌خوانی
> دو فهرست توسط `tests/test_automation_trigger_names.py` تضمین می‌شود. همچنین به‌جای
> `frontend/src/types/automation.ts` (بخش ۳)، تایپ `AutomationRuleData` به‌صورت
> inline در `frontend/src/components/automations/automation-flow-canvas.tsx` تعریف
> شده است (شامل فیلد `author_name` اضافه‌شده در T026). بخش‌های زیر به‌عنوان سند
> طراحی اولیه باقی می‌مانند.

---

## 1. Automation Trigger & Action Enums

```python
from enum import Enum

class AutomationTrigger(str, Enum):
    ON_LEAD_CREATED = "on_lead_created"
    ON_DEAL_CREATED = "on_deal_created"
    ON_DEAL_STAGE_CHANGED = "on_deal_stage_changed"
    ON_CUSTOMER_CREATED = "on_customer_created"
    ON_ACTIVITY_CREATED = "on_activity_created"
    ON_ACTIVITY_COMPLETED = "on_activity_completed"

class AutomationActionType(str, Enum):
    SEND_SMS = "send_sms"
    SEND_EMAIL = "send_email"
    CREATE_TASK = "create_task"
    CHANGE_STAGE = "change_stage"

class ConditionOperator(str, Enum):
    EQUALS = "=="
    NOT_EQUALS = "!="
    GREATER_THAN = ">"
    LESS_THAN = "<"
    CONTAINS = "contains"
```

---

## 2. Automation Rule Schemas (`backend/app/schemas/automation.py`)

```python
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

class AutomationRuleBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام قانون اتوماسیون", alias="title")
    event_trigger: str = Field(..., description="رویداد ماشه‌سازی", alias="trigger_event")
    conditions: Dict[str, Any] = Field(default_factory=dict, description="شرط‌های اجرا")
    actions: List[Dict[str, Any]] = Field(default_factory=list, description="عملیات‌های قابل اجرا")
    is_active: bool = Field(default=True)

    model_config = ConfigDict(populate_by_name=True)

class AutomationRuleCreate(AutomationRuleBase):
    pass

class AutomationRuleUpdate(BaseModel):
    name: Optional[str] = Field(None, alias="title")
    event_trigger: Optional[str] = Field(None, alias="trigger_event")
    conditions: Optional[Dict[str, Any]] = None
    actions: Optional[List[Dict[str, Any]]] = None
    is_active: Optional[bool] = None

    model_config = ConfigDict(populate_by_name=True)

class AutomationRuleResponse(AutomationRuleBase):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    execution_count: int
    author_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
```

---

## 3. Frontend Types (`frontend/src/types/automation.ts`)

```typescript
export interface AutomationCondition {
  field: string;
  op: "==" | "!=" | ">" | "<" | "contains";
  value: any;
}

export interface AutomationAction {
  type: "send_sms" | "send_email" | "create_task" | "change_stage";
  message?: string;
  subject?: string;
  recipient?: string;
  title?: string;
  stage_id?: string;
  days_due?: number;
  parameters?: Record<string, any>;
}

export interface AutomationRule {
  id: string; // UUID
  name: string;
  event_trigger: string;
  conditions: Record<string, any> | AutomationCondition[];
  actions: AutomationAction[];
  is_active: boolean;
  execution_count: number;
  author_id?: string;
  created_at: string;
  updated_at: string;
}
```

---

## 4. (US5) Display-Only Mapping: Technical Keys → Persian Labels

US5 introduces no persisted data changes. It defines a display contract mapping the existing
enum strings to their Persian primary labels (maps already live in `automation-flow-canvas.tsx`):

| Technical key (persisted) | Persian primary label (displayed) |
|---|---|
| `on_lead_created` | ایجاد سرنخ جدید |
| `on_deal_created` | ایجاد معامله جدید |
| `on_deal_stage_changed` | تغییر مرحله معامله |
| `on_customer_created` | ثبت مشتری جدید |
| `on_activity_created` | ایجاد فعالیت جدید |
| `on_activity_completed` | تکمیل فعالیت |
| `send_sms` | ارسال خودکار پیامک |
| `send_email` | ارسال خودکار ایمیل |
| `create_task` | ایجاد وظیفه خودکار |
| `change_stage` | تغییر خودکار مرحله معامله |

Rendering rule: Persian label is the primary badge text; the technical key appears only as a
small `dir="ltr"` secondary span next to it (FR-014). Rule titles render fully wrapped without
truncation (FR-011); the sheet renders exactly one close control (FR-012).
