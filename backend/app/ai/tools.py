import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity, ActivityType
from app.models.deal import Deal, DealStatus
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole


async def search_leads_tool(
    db: AsyncSession, query_str: str, current_user: User
) -> List[Dict[str, Any]]:
    query = select(Lead).where(
        Lead.deleted_at.is_(None),
        or_(
            Lead.full_name.ilike(f"%{query_str}%"),
            Lead.phone.ilike(f"%{query_str}%"),
            Lead.company_name.ilike(f"%{query_str}%"),
        ),
    )

    user_role_str = (
        current_user.role.value
        if isinstance(current_user.role, UserRole)
        else str(current_user.role)
    )
    if user_role_str == "sales_agent":
        query = query.where(Lead.assigned_to_id == current_user.id)

    query = query.limit(5)
    result = await db.execute(query)
    leads = result.scalars().all()
    return [
        {
            "id": str(l.id),
            "full_name": l.full_name,
            "phone": l.phone,
            "company_name": l.company_name,
            "source": l.source,
            "priority": str(l.priority.value if hasattr(l.priority, "value") else l.priority),
            "status": str(l.status.value if hasattr(l.status, "value") else l.status),
        }
        for l in leads
    ]


async def get_kpi_tool(db: AsyncSession, current_user: User) -> Dict[str, Any]:
    user_role_str = (
        current_user.role.value
        if isinstance(current_user.role, UserRole)
        else str(current_user.role)
    )
    # گزارش مالی شرکت‌محور فقط برای مدیران است (audit SEC-05)
    if user_role_str == "sales_agent":
        return {
            "won_revenue": None,
            "pipeline_value": None,
            "currency": "تومان",
            "note": "گزارش مالی فقط برای مدیران قابل نمایش است.",
        }

    won_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.WON, Deal.deleted_at.is_(None)
        )
    )
    won_rev = float(won_res.scalar() or 0)

    pipe_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None)
        )
    )
    pipe_val = float(pipe_res.scalar() or 0)

    return {
        "won_revenue": won_rev,
        "pipeline_value": pipe_val,
        "currency": "تومان",
    }


async def create_task_tool(
    db: AsyncSession, title: str, due_in_hours: int, current_user: User
) -> Dict[str, Any]:
    due_date = datetime.now(timezone.utc) + timedelta(hours=due_in_hours)
    activity = Activity(
        title=title,
        type=ActivityType.TASK,
        due_date=due_date,
        is_done=False,
        assigned_to_id=current_user.id,
    )
    db.add(activity)
    await db.commit()
    await db.refresh(activity)
    return {
        "id": str(activity.id),
        "title": activity.title,
        "due_date": activity.due_date.isoformat(),
    }
