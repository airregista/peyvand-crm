from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, ConfigDict, Field


class SystemSettingUpdateRequest(BaseModel):
    value: Any = Field(..., description="مقدار تنظیم سیستمی")
    description: Optional[str] = Field(None, description="توضیحات تنظیم سیستمی")


class SystemSettingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    value: Any
    description: Optional[str] = None
    updated_at: datetime
