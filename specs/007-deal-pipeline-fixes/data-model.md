# Data Model & Schema Definitions: 007-deal-pipeline-fixes

**Feature**: `007-deal-pipeline-fixes`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Backend Pydantic Schemas (`backend/app/schemas/deal.py`)

```python
import uuid
from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, ConfigDict, Field
from app.models.deal import CurrencyCode, DealStatus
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

class DealCreate(BaseModel):
    title: str = Field(..., max_length=200, description="عنوان معامله")
    value: float = Field(default=0, ge=0, description="ارزش ریالی یا ارزی معامله")
    currency: CurrencyCode = Field(default=CurrencyCode.TOMAN, description="واحد پولی")
    customer_id: uuid.UUID = Field(..., description="شناسه مشتری الزامی است")
    pipeline_id: Optional[uuid.UUID] = None
    stage_id: Optional[uuid.UUID] = None
    expected_close_date: Optional[datetime] = None

class DealUpdate(BaseModel):
    title: Optional[str] = None
    value: Optional[float] = None
    currency: Optional[CurrencyCode] = None
    stage_id: Optional[uuid.UUID] = None
    status: Optional[DealStatus] = None
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None
    expected_close_date: Optional[datetime] = None

class DealStageTransition(BaseModel):
    stage_id: uuid.UUID
    status: Optional[DealStatus] = None
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None

class DealResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    value: float
    currency: CurrencyCode
    status: DealStatus
    pipeline_id: Optional[uuid.UUID] = None
    stage_id: Optional[uuid.UUID] = None
    customer_id: uuid.UUID
    owner_id: uuid.UUID
    lost_reason_category: Optional[str] = None
    lost_reason_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    is_rotten: bool = False
    customer: Optional[CustomerBriefResponse] = None
```

---

## 2. Frontend Deal Card & Pipeline Types (`frontend/src/types/pipeline.ts`)

```typescript
export interface CustomerBrief {
  id: string; // UUID
  name: string;
  phone?: string;
  company_name?: string;
}

export interface PipelineDeal {
  id: string; // UUID
  title: string;
  value: number;
  currency: string;
  status: "open" | "won" | "lost";
  pipeline_id: string;
  stage_id: string;
  customer_id: string;
  owner_id: string;
  lost_reason_category?: string;
  lost_reason_notes?: string;
  created_at: string;
  updated_at: string;
  customer?: CustomerBrief;
}

export interface PipelineStage {
  id: string; // UUID
  pipeline_id: string;
  title: string;
  order_index: number;
  win_probability: number;
  rotten_days: number;
  color_token?: string;
  deals: PipelineDeal[];
  total_value?: number;
}
```
