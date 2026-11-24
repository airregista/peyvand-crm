import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


class AiChatRequest(BaseModel):
    message: str = Field(..., description="پیام کاربر به زبان طبیعی")
    session_id: Optional[uuid.UUID] = Field(None, description="شناسه نشست فعال در صورت وجود")


class AiChatResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    session_id: uuid.UUID
    message_id: Optional[uuid.UUID] = None
    text: str
    content: Optional[str] = None
    widget: Optional[str] = None
    widget_type: Optional[str] = None
    data: Optional[Dict[str, Any]] = None
    widget_payload: Optional[Dict[str, Any]] = None
    reasoning: Optional[str] = None
    reasoning_trace: Optional[str] = None

    @model_validator(mode="after")
    def populate_dual_aliases(self) -> "AiChatResponse":
        # Synchronize text and content
        if not self.content and self.text:
            self.content = self.text
        elif not self.text and self.content:
            self.text = self.content

        # Synchronize widget and widget_type
        if not self.widget_type and self.widget:
            self.widget_type = self.widget
        elif not self.widget and self.widget_type:
            self.widget = self.widget_type

        # Synchronize data and widget_payload
        if not self.widget_payload and self.data:
            self.widget_payload = self.data
        elif not self.data and self.widget_payload:
            self.data = self.widget_payload

        # Synchronize reasoning and reasoning_trace
        if not self.reasoning_trace and self.reasoning:
            self.reasoning_trace = self.reasoning
        elif not self.reasoning and self.reasoning_trace:
            self.reasoning = self.reasoning_trace

        return self


class ConfirmActionRequest(BaseModel):
    action_type: str = Field(
        ...,
        description="نوع عملیات استیج شده: CREATE_ACTIVITY, COMPLETE_ACTIVITY, CONVERT_LEAD, UPDATE_DEAL_STAGE",
    )
    params: Dict[str, Any] = Field(default_factory=dict, description="پارامترهای استخراج شده برای عملیات")


class ConfirmActionResponse(BaseModel):
    status: str = Field("success", description="وضعیت نتیجه عملیات")
    action_type: str = Field(..., description="نوع عملیات انجام شده")
    message: str = Field(..., description="پیام بازخورد به زبان فارسی")
    entity_id: Optional[str] = Field(None, description="شناسه موجودیت ثبت یا به‌روزرسانی شده")


class AiChatSessionCreate(BaseModel):
    title: Optional[str] = Field("گفتگوی جدید", description="عنوان نشست چت")


class AiChatSessionUpdate(BaseModel):
    title: str = Field(..., description="عنوان جدید نشست")


class AiChatSessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class AiChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    session_id: uuid.UUID
    role: str
    content: str
    text: Optional[str] = None
    widget_type: Optional[str] = None
    widget: Optional[str] = None
    widget_payload: Optional[Dict[str, Any]] = None
    data: Optional[Dict[str, Any]] = None
    reasoning_trace: Optional[str] = None
    reasoning: Optional[str] = None
    created_at: datetime

    @model_validator(mode="after")
    def populate_message_aliases(self) -> "AiChatMessageResponse":
        if not self.text and self.content:
            self.text = self.content
        if not self.widget and self.widget_type:
            self.widget = self.widget_type
        if not self.data and self.widget_payload:
            self.data = self.widget_payload
        if not self.reasoning and self.reasoning_trace:
            self.reasoning = self.reasoning_trace
        return self
