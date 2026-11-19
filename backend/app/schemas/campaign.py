import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.campaign import CampaignChannel, CampaignStatus


class CampaignBase(BaseModel):
    title: str = Field(..., max_length=200, description="عنوان کمپین")
    channel: CampaignChannel = Field(default=CampaignChannel.SMS, description="کانال ارتباطی (پیامک / ایمیل)")
    template_content: str = Field(..., description="متن قالب پیام")
    target_filter: Dict[str, Any] = Field(default_factory=dict, description="فیلترهای مخاطبان هدف")


class CampaignCreate(CampaignBase):
    pass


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
