import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.activity import ActivityType
from app.schemas.auth import UserResponse


class ActivityBase(BaseModel):
    title: str = Field(..., max_length=200, description="عنوان فعالیت یا کار")
    type: ActivityType = Field(default=ActivityType.TASK, description="نوع فعالیت")
    due_date: datetime = Field(..., description="موعد سررسید")
    is_done: bool = Field(default=False, description="آیا انجام شده است؟")
    customer_id: Optional[uuid.UUID] = None
    deal_id: Optional[uuid.UUID] = None
    lead_id: Optional[uuid.UUID] = None
    note: Optional[str] = None


class ActivityCreate(ActivityBase):
    assigned_to_id: Optional[uuid.UUID] = None


class ActivityUpdate(BaseModel):
    title: Optional[str] = None
    type: Optional[ActivityType] = None
    due_date: Optional[datetime] = None
    is_done: Optional[bool] = None
    customer_id: Optional[uuid.UUID] = None
    deal_id: Optional[uuid.UUID] = None
    lead_id: Optional[uuid.UUID] = None
    note: Optional[str] = None


class ActivityResponse(ActivityBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    assigned_to_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
    assigned_to: Optional[UserResponse] = None
