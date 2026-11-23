from datetime import datetime
from typing import List, Literal, Optional
import uuid
from pydantic import BaseModel, ConfigDict, Field


class FunnelStageResponse(BaseModel):
    stage_id: uuid.UUID
    stage_name: str
    order: int
    deals_count: int
    total_value: float
    pass_through_rate: float
    drop_off_rate: float


class PipelineFunnelResponse(BaseModel):
    pipeline_id: uuid.UUID
    pipeline_name: str
    total_deals: int
    total_pipeline_value: float
    overall_conversion_rate: float
    stages: List[FunnelStageResponse]


class StageHealthMetric(BaseModel):
    stage_id: uuid.UUID
    stage_name: str
    rotten_days_threshold: int
    total_deals: int
    rotten_deals_count: int
    rotten_deals_value: float
    healthy_deals_count: int
    healthy_deals_value: float
    rotting_percentage: float


class PipelineHealthResponse(BaseModel):
    total_open_deals: int
    total_rotten_deals: int
    total_rotten_value: float
    stages: List[StageHealthMetric]


class LostReasonMetric(BaseModel):
    reason: str
    count: int
    total_lost_value: float
    percentage: float


class LeadSourceMetric(BaseModel):
    source: str
    total_leads: int
    converted_leads: int
    conversion_rate_percentage: float


class PersonalTargetResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    monthly_quota: float
    is_custom_quota: bool
    won_revenue: float
    won_deals_count: int
    target_progress_percentage: float
    days_remaining: int
    status: Literal["achieved", "on_track", "behind"]


class AgentActivityBreakdownResponse(BaseModel):
    user_id: uuid.UUID
    full_name: str
    calls_count: int
    meetings_count: int
    tasks_count: int
    notes_count: int
    total_completed: int
    total_overdue: int


class AgentPerformanceMetric(BaseModel):
    user_id: uuid.UUID
    full_name: str
    won_revenue: float
    won_deals_count: int
    activities_count: int
    monthly_quota: float
    target_progress_percentage: float


class UserQuotaUpdateRequest(BaseModel):
    monthly_quota: float = Field(..., gt=0, le=1_000_000_000_000, description="سهمیه ماهانه فروش به تومان")


class UserQuotaResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    full_name: str
    monthly_quota: float
    updated_at: datetime


class MonthlyTrendMetric(BaseModel):
    month_name: str
    year_month: str
    revenue: float
    cumulative_revenue: float
    deals_count: int


class UserAdoptionMetric(BaseModel):
    user_id: uuid.UUID
    full_name: str
    role: str
    actions_count_7d: int
    last_active_at: Optional[datetime] = None


class AdminExecutiveResponse(BaseModel):
    total_won_revenue_ytd: float
    total_open_pipeline_value: float
    active_users_7d_count: int
    system_health_status: Literal["healthy", "warning", "critical"]
    monthly_trends: List[MonthlyTrendMetric]
    user_adoption: List[UserAdoptionMetric]
