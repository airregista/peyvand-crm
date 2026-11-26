from enum import Enum
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, ConfigDict, Field, field_validator


# Schemas must not import services (import-cycle guard) — keep in sync with
# AUTOMATION_EVENTS in app/services/automation_service.py (enforced by
# tests/test_automation_trigger_names.py).
ALLOWED_AUTOMATION_EVENTS = [
    "on_lead_created", "on_deal_created", "on_deal_stage_changed",
    "on_customer_created", "on_activity_created", "on_activity_completed",
]


class ActionType(str, Enum):
    SEND_SMS = "send_sms"
    SEND_EMAIL = "send_email"
    CHANGE_STAGE = "change_stage"
    CREATE_TASK = "create_task"


class AutomationActionSchema(BaseModel):
    action_type: ActionType = Field(default=ActionType.SEND_SMS, alias="type", description="نوع عملیات اتومیشن")
    delay_offset_seconds: int = Field(default=0, ge=0, description="میزان تأخیر بر حسب ثانیه (۰ یعنی اجرای فوری)")
    message: Optional[str] = Field(default=None, description="متن پیامک یا ایمیل")
    subject: Optional[str] = Field(default=None, description="موضوع ایمیل")
    stage_id: Optional[str] = Field(default=None, description="شناسه مرحله مقصد برای تغییر مرحله")
    title: Optional[str] = Field(default=None, description="عنوان تسک")
    task_title: Optional[str] = Field(default=None, description="عنوان وظیفه")
    offset_days: Optional[int] = Field(default=None, description="سررسید بر حسب روز")
    activity_type: Optional[str] = Field(default=None, description="نوع فعالیت")

    model_config = ConfigDict(populate_by_name=True, extra="allow")


class AutomationRuleBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام قانون اتومیشن")
    event_trigger: str = Field(..., description="رویداد ماشه‌سازی (on_lead_created | on_deal_created | on_deal_stage_changed)")
    conditions: Dict[str, Any] = Field(default_factory=dict, description="شرط‌های اجرا")
    actions: List[Union[Dict[str, Any], AutomationActionSchema]] = Field(default_factory=list, description="عملیات‌های قابل اجرا")
    is_active: bool = Field(default=True)

    @field_validator("event_trigger")
    @classmethod
    def trigger_must_be_known(cls, v: str | None) -> str | None:
        if v is not None and v not in ALLOWED_AUTOMATION_EVENTS:
            raise ValueError(f"رویداد ناشناخته است؛ مقادیر مجاز: {', '.join(ALLOWED_AUTOMATION_EVENTS)}")
        return v

    @field_validator("conditions")
    @classmethod
    def op_must_be_known(cls, v: Dict[str, Any] | None) -> Dict[str, Any] | None:
        # عملگر نامعتبر در موتور بی‌صدا همیشه‌درست ارزیابی می‌شود — اینجا رد می‌کنیم (FR-005)
        if v is not None and v.get("op") not in (None, "==", "!=", ">", "<", "contains"):
            raise ValueError("عملگر شرط نامعتبر است؛ مقادیر مجاز: == != > < contains")
        return v

    @field_validator("actions")
    @classmethod
    def validate_actions(cls, v: List[Any] | None) -> List[Any] | None:
        if not v:
            return v
        validated = []
        for a in v:
            if isinstance(a, AutomationActionSchema):
                dumped = a.model_dump(by_alias=True)
                dumped["action_type"] = a.action_type.value
                dumped["delay_offset_seconds"] = a.delay_offset_seconds
                validated.append(dumped)
            elif isinstance(a, dict):
                item = dict(a)
                raw_delay = item.get("delay_offset_seconds", 0)
                try:
                    item["delay_offset_seconds"] = max(0, int(raw_delay))
                except (ValueError, TypeError):
                    item["delay_offset_seconds"] = 0
                raw_type = item.get("action_type") or item.get("type") or "send_sms"
                try:
                    at = ActionType(raw_type)
                    item["action_type"] = at.value
                    item["type"] = at.value
                except ValueError:
                    item.setdefault("action_type", str(raw_type))
                    item.setdefault("type", str(raw_type))
                validated.append(item)
            else:
                validated.append(a)
        return validated


class AutomationRuleCreate(AutomationRuleBase):
    pass


class AutomationRuleUpdate(AutomationRuleBase):
    # فیلدهای اختیاری برای PATCH؛ validatorهای trigger/op از Base به ارث می‌رسند (FR-005)
    name: Optional[str] = Field(default=None, max_length=150)
    event_trigger: Optional[str] = None
    conditions: Optional[Dict[str, Any]] = None
    actions: Optional[List[Dict[str, Any]]] = None
    is_active: Optional[bool] = None


class AutomationRuleResponse(AutomationRuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    execution_count: int
    author_id: uuid.UUID
    # نمایش نام سازنده در شیت جزئیات؛ None یعنی نویسنده حذف شده است
    author_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class AutomationLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    rule_id: Optional[uuid.UUID] = None
    entity_id: Optional[uuid.UUID] = None
    action_type: str
    status: str
    reason: Optional[str] = None
    created_at: datetime


class AutomationLogsPageResponse(BaseModel):
    items: List[AutomationLogResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
