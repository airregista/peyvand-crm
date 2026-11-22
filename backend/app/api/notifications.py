from datetime import datetime, timedelta, timezone
from typing import List
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.activity import Activity
from app.models.deal import Deal, DealStatus, PipelineStage
from app.models.user import User, UserRole
from app.services.deal_service import ensure_utc

router = APIRouter(prefix="/notifications", tags=["Notifications Polling"])


class NotificationPollResponse(BaseModel):
    unread_count: int
    due_tasks: List[dict]
    rotten_deals: List[dict]


@router.get("/poll", response_model=NotificationPollResponse)
async def poll_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    now = datetime.now(timezone.utc)
    threshold = now + timedelta(hours=3)

    # 1. Query pending due tasks
    act_query = select(Activity).where(
        Activity.due_date <= threshold,
        Activity.is_done == False,
        Activity.deleted_at.is_(None),
    )
    if current_user.role == UserRole.SALES_AGENT:
        act_query = act_query.where(Activity.assigned_to_id == current_user.id)

    act_query = act_query.order_by(Activity.due_date.asc()).limit(10)
    act_res = await db.execute(act_query)
    due_activities = act_res.scalars().all()

    due_tasks_data = [
        {
            "id": str(a.id),
            "title": a.title,
            "type": a.type.value if hasattr(a.type, "value") else str(a.type),
            "due_date": a.due_date.isoformat(),
            "is_overdue": ensure_utc(a.due_date) < now,
        }
        for a in due_activities
    ]

    # 2. Query bounded rotten deals in SQL
    deal_query = (
        select(Deal, PipelineStage.rotten_days)
        .join(PipelineStage, Deal.stage_id == PipelineStage.id)
        .where(Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None))
    )
    if current_user.role == UserRole.SALES_AGENT:
        deal_query = deal_query.where(Deal.owner_id == current_user.id)

    deal_query = deal_query.order_by(Deal.last_activity_at.asc()).limit(20)
    deal_res = await db.execute(deal_query)
    candidate_deals = deal_res.all()

    rotten_deals_data = []
    for d, rotten_days in candidate_deals:
        days_inactive = (now - ensure_utc(d.last_activity_at or d.created_at)).days
        if days_inactive >= rotten_days:
            rotten_deals_data.append(
                {
                    "id": str(d.id),
                    "title": d.title,
                    "days_inactive": days_inactive,
                    "allowed_days": rotten_days,
                }
            )
            if len(rotten_deals_data) >= 5:
                break

    unread_count = len(due_tasks_data) + len(rotten_deals_data)

    return NotificationPollResponse(
        unread_count=unread_count,
        due_tasks=due_tasks_data,
        rotten_deals=rotten_deals_data,
    )
