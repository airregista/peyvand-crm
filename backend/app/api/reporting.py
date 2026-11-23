import asyncio
import csv
from datetime import datetime, timezone
import io
import logging
from typing import Any, Dict, List, Optional
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.user import User, UserRole
from app.schemas.reporting import (
    AdminExecutiveResponse,
    AgentActivityBreakdownResponse,
    AgentPerformanceMetric,
    FunnelStageResponse,
    LeadSourceMetric,
    LostReasonMetric,
    PersonalTargetResponse,
    PipelineFunnelResponse,
    PipelineHealthResponse,
    StageHealthMetric,
    UserQuotaResponse,
    UserQuotaUpdateRequest,
)
from app.services.reporting_service import ReportingService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/reporting", tags=["Reporting & Analytics"])


def get_reporting_service(db: AsyncSession = Depends(get_db)) -> ReportingService:
    return ReportingService(db)


@router.get("/stream")
async def stream_reporting_events(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    async def event_generator():
        from app.core.redis import get_redis

        redis = await get_redis()
        pubsub = redis.pubsub()
        await pubsub.subscribe("reporting:events")
        try:
            yield ": connected\n\n"
            while True:
                if await request.is_disconnected():
                    break
                message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
                if message and message.get("type") == "message":
                    data = message.get("data")
                    if isinstance(data, bytes):
                        data = data.decode("utf-8")
                    yield f"event: reporting_updated\ndata: {data}\n\n"
                else:
                    await asyncio.sleep(0.5)
        except asyncio.CancelledError:
            pass
        finally:
            try:
                await pubsub.unsubscribe("reporting:events")
                await pubsub.close()
            except Exception:
                logger.warning("Error closing redis pubsub in SSE stream", exc_info=True)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/kpi", response_model=Dict[str, Any])
async def get_kpi_dashboard(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_manager_kpis(from_date=from_date, to_date=to_date)


@router.get("/agent-performance", response_model=List[Dict[str, Any]])
async def get_agent_performance_leaderboard(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    hide_zero_activity: bool = Query(False, description="عدم نمایش کارشناسان بدون فعالیت"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_agent_leaderboard(
        from_date=from_date, to_date=to_date, hide_zero_activity=hide_zero_activity
    )


@router.get("/export")
async def export_agent_performance_csv(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    leaderboard = await service.get_agent_leaderboard(
        from_date=from_date, to_date=to_date, hide_zero_activity=False
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "نام کارشناس",
        "شماره تماس",
        "مبلغ فروش قطعی (تومان)",
        "تعداد معامله برنده",
        "نرخ برد (درصد)",
        "تعداد فعالیت‌های انجام‌شده",
    ])
    for item in leaderboard:
        writer.writerow([
            item.get("full_name", ""),
            item.get("phone", ""),
            item.get("won_revenue", 0.0),
            item.get("won_deals_count", 0),
            item.get("win_rate_percentage", 0.0),
            item.get("completed_activities_count", 0),
        ])

    csv_data = output.getvalue().encode("utf-8-sig")
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8-sig",
        headers={
            "Content-Disposition": 'attachment; filename="peyvand_performance_report.csv"',
        },
    )


@router.get("/funnel", response_model=PipelineFunnelResponse)
async def get_pipeline_funnel(
    pipeline_id: Optional[uuid.UUID] = Query(None, description="شناسه کاریز"),
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_pipeline_funnel(
        pipeline_id=pipeline_id, from_date=from_date, to_date=to_date
    )


@router.get("/pipeline-health", response_model=PipelineHealthResponse)
async def get_pipeline_health(
    pipeline_id: Optional[uuid.UUID] = Query(None, description="شناسه کاریز"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_pipeline_health(pipeline_id=pipeline_id)


@router.get("/team-performance", response_model=List[AgentPerformanceMetric])
async def get_team_performance(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_team_performance(from_date=from_date, to_date=to_date)


@router.get("/personal-target", response_model=PersonalTargetResponse)
async def get_personal_target(
    user_id: Optional[uuid.UUID] = Query(None, description="شناسه کارشناس فروش"),
    current_user: User = Depends(get_current_user),
    service: ReportingService = Depends(get_reporting_service),
):
    if current_user.role == UserRole.SALES_AGENT or user_id is None:
        target_id = current_user.id
    else:
        target_id = user_id
    return await service.get_personal_target(user_id=target_id)


@router.get("/my-activity-breakdown", response_model=AgentActivityBreakdownResponse)
async def get_my_activity_breakdown(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(get_current_user),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_agent_activity_breakdown(
        user_id=current_user.id, from_date=from_date, to_date=to_date
    )


@router.put("/users/{user_id}/quota", response_model=UserQuotaResponse)
async def update_user_quota(
    user_id: uuid.UUID,
    payload: UserQuotaUpdateRequest,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="کاربر مورد نظر یافت نشد",
        )

    if current_user.role == UserRole.SALES_MANAGER and user.role != UserRole.SALES_AGENT:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="مدیر فروش صرفاً مجاز به تعیین سهمیه کارشناسان فروش است",
        )

    user.monthly_quota = payload.monthly_quota
    await db.commit()
    await db.refresh(user)

    from app.services.reporting_service import invalidate_reporting_cache
    await invalidate_reporting_cache(scope="settings")

    return UserQuotaResponse(
        user_id=user.id,
        full_name=user.full_name,
        monthly_quota=float(user.monthly_quota),
        updated_at=user.updated_at or datetime.now(timezone.utc),
    )


@router.get("/lost-reasons", response_model=List[LostReasonMetric])
async def get_lost_reasons(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_lost_reasons_breakdown(from_date=from_date, to_date=to_date)


@router.get("/lead-sources", response_model=List[LeadSourceMetric])
async def get_lead_sources(
    from_date: Optional[datetime] = Query(None, description="ابتدای بازه زمانی"),
    to_date: Optional[datetime] = Query(None, description="انتهای بازه زمانی"),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_lead_sources_distribution(from_date=from_date, to_date=to_date)


@router.get("/admin-executive", response_model=AdminExecutiveResponse)
async def get_admin_executive(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    service: ReportingService = Depends(get_reporting_service),
):
    return await service.get_admin_executive_metrics()
