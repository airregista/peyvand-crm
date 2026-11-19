import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field


class AutomationRuleBase(BaseModel):
    name: str = Field(..., max_length=150, description="نام قانون اتومیشن")
    event_trigger: str = Field(..., description="رویداد محرک (e.g. lead.created, deal.won)")
    conditions: Dict[str, Any] = Field(default_factory=dict, description="شرط‌های اجرا")
    actions: List[Dict[str, Any]] = Field(default_factory=list, description="عملیات‌های قابل اجرا")
    is_active: bool = Field(default=True)


class AutomationRuleCreate(AutomationRuleBase):
    pass


class AutomationRuleUpdate(BaseModel):
    name: Optional[str] = None
    event_trigger: Optional[str] = None
    conditions: Optional[Dict[str, Any]] = None
    actions: Optional[List[Dict[str, Any]]] = None
    is_active: Optional[bool] = None


class AutomationRuleResponse(AutomationRuleBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    execution_count: int
    author_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
