import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.models.deal import CurrencyCode, DealStatus
from app.schemas.auth import UserResponse
from app.schemas.customer import CustomerBriefResponse


class PipelineStageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    pipeline_id: uuid.UUID
    title: str
    order_index: int
    win_probability: int
    rotten_days: int
    color_token: str


class DealBase(BaseModel):
    title: str = Field(..., max_length=200, description="عنوان معامله")
    value: float = Field(default=0, ge=0, description="ارزش ریالی یا ارزی معامله")
    currency: CurrencyCode = Field(default=CurrencyCode.TOMAN, description="واحد پولی")
    expected_close_date: Optional[datetime] = Field(None, description="تاریخ تخمینی بستن معامله")
    custom_fields: Dict[str, Any] = Field(default_factory=dict)


class DealCreate(DealBase):
    pipeline_id: Optional[uuid.UUID] = None
    stage_id: Optional[uuid.UUID] = None
    customer_id: uuid.UUID
    owner_id: Optional[uuid.UUID] = None


class DealUpdate(BaseModel):
    title: Optional[str] = None
    value: Optional[float] = None
    currency: Optional[CurrencyCode] = None
    stage_id: Optional[uuid.UUID] = None
    status: Optional[DealStatus] = None
    expected_close_date: Optional[datetime] = None
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None
    custom_fields: Optional[Dict[str, Any]] = None


class DealStageTransition(BaseModel):
    stage_id: uuid.UUID
    status: Optional[DealStatus] = None
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None


class DealResponse(DealBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    pipeline_id: Optional[uuid.UUID] = None
    stage_id: Optional[uuid.UUID] = None
    customer_id: uuid.UUID
    owner_id: uuid.UUID
    status: DealStatus
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None
    last_activity_at: datetime
    created_at: datetime
    updated_at: datetime
    is_rotten: bool = False
    customer: Optional[CustomerBriefResponse] = None
    stage: Optional[PipelineStageResponse] = None
    owner: Optional[UserResponse] = None


class BoardDealResponse(BaseModel):
    # Board-only slim deal (FR-023): no interaction timelines, customer reduced to a brief
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    value: float
    currency: CurrencyCode = CurrencyCode.TOMAN
    status: DealStatus
    stage_id: Optional[uuid.UUID] = None
    customer_id: uuid.UUID
    customer: Optional[CustomerBriefResponse] = None
    owner_id: uuid.UUID
    owner: Optional[UserResponse] = None
    expected_close_date: Optional[datetime] = None
    last_activity_at: Optional[datetime] = None
    is_rotten: bool = False
    lost_reason_category: Optional[str] = None


class PipelineBoardStage(BaseModel):
    stage: PipelineStageResponse
    total_value: float
    deal_count: int
    deals: List[BoardDealResponse]


class PipelineBoardResponse(BaseModel):
    pipeline_id: uuid.UUID
    pipeline_title: str
    total_pipeline_value: float
    total_deal_count: int
    stages: List[PipelineBoardStage]


__all__ = [
    "DealStatus",
    "CurrencyCode",
    "PipelineStageResponse",
    "DealBase",
    "DealCreate",
    "DealUpdate",
    "DealStageTransition",
    "DealResponse",
    "BoardDealResponse",
    "PipelineBoardStage",
    "PipelineBoardResponse",
]

