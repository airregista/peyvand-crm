import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


# Schemas must not import services (import-cycle guard) — keep in sync with
# AUTOMATION_EVENTS in app/services/automation_service.py (enforced by
# tests/test_automation_trigger_names.py).
ALLOWED_AUTOMATION_EVENTS = [
    "on_lead_created", "on_deal_created", "on_deal_stage_changed",
    "on_customer_created", "on_activity_created", "on_activity_completed",
]


class AutomationRuleBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام قانون اتومیشن")
    event_trigger: str = Field(..., description="رویداد ماشه‌سازی (on_lead_created | on_deal_created | on_deal_stage_changed)")
    conditions: Dict[str, Any] = Field(default_factory=dict, description="شرط‌های اجرا")
    actions: List[Dict[str, Any]] = Field(default_factory=list, description="عملیات‌های قابل اجرا")
    is_active: bool = Field(default=True)

    @field_validator("event_trigger")
    @classmethod
    def trigger_must_be_known(cls, v: str | None) -> str | None:
        if v is not None and v not in ALLOWED_AUTOMATION_EVENTS:
            raise ValueError(f"رویداد ناشناخته است؛ مقادیر مجاز: {', '.join(ALLOWED_AUTOMATION_EVENTS)}")
        return v


class AutomationRuleCreate(AutomationRuleBase):
    pass


class AutomationRuleUpdate(BaseModel):
    name: Optional[str] = None
    event_trigger: Optional[str] = None
    conditions: Optional[Dict[str, Any]] = None
    actions: Optional[List[Dict[str, Any]]] = None
    is_active: Optional[bool] = None

    @field_validator("event_trigger")
    @classmethod
    def trigger_must_be_known(cls, v: str | None) -> str | None:
        if v is not None and v not in ALLOWED_AUTOMATION_EVENTS:
            raise ValueError(f"رویداد ناشناخته است؛ مقادیر مجاز: {', '.join(ALLOWED_AUTOMATION_EVENTS)}")
        return v


class AutomationRuleResponse(AutomationRuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    execution_count: int
    author_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
