import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, AliasChoices

from app.models.campaign import CampaignChannel, CampaignStatus


class CampaignBase(BaseModel):
    title: str = Field(..., max_length=200, description="عنوان کمپین")
    channel: CampaignChannel = Field(default=CampaignChannel.SMS, description="کانال ارتباطی (پیامک / ایمیل)")
    template_content: str = Field(..., description="متن قالب پیام")
    target_filter: Dict[str, Any] = Field(default_factory=dict, description="فیلترهای مخاطبان هدف")


class CampaignCreate(CampaignBase):
    pass


class CampaignUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=200, description="عنوان کمپین")
    channel: Optional[CampaignChannel] = Field(None, description="کانال ارتباطی (پیامک / ایمیل)")
    template_content: Optional[str] = Field(None, description="متن قالب پیام")
    target_filter: Optional[Dict[str, Any]] = Field(None, description="فیلترهای مخاطبان هدف")


class CampaignLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: uuid.UUID
    campaign_id: Optional[uuid.UUID] = None
    recipient: str = Field(..., validation_alias=AliasChoices("recipient", "recipient_phone_or_email"))
    status: str
    error_message: Optional[str] = None
    sent_at: datetime = Field(..., validation_alias=AliasChoices("sent_at", "created_at"))


class CampaignLogsPageResponse(BaseModel):
    items: List[CampaignLogResponse]
    total: int
    page: int
    page_size: int


class CampaignResponse(CampaignBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: CampaignStatus
    total_recipients: int
    sent_count: int
    failed_count: int
    author_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
