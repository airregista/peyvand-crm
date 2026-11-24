from typing import Any, Dict, Optional
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity
from app.models.deal import Deal, DealStatus
from app.models.user import User, UserRole


class ManagerKpisInput(BaseModel):
    timeframe: Optional[str] = Field(
        default="all",
        description="بازه زمانی گزارش‌گیری مالی شرکت: 'this_month', 'this_quarter', 'all'",
    )


class AgentPersonalKpisInput(BaseModel):
    timeframe: Optional[str] = Field(
        default="this_month",
        description="بازه زمانی شاخص عملکرد شخصی: 'today', 'this_week', 'this_month', 'all'",
    )


async def get_manager_kpis(
    timeframe: Optional[str] = "all",
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Managerial tool: Returns company-wide financial metrics and pipeline totals.
    Strictly isolated: Accessible ONLY by sales_manager and admin.
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    user_role_str = (
        current_user.role.value
        if hasattr(current_user.role, "value")
        else str(current_user.role)
    )

    if user_role_str not in ["sales_manager", "admin"]:
        return {
            "error": "گزارش مالی و شاخص‌های کل شرکت فقط برای مدیران فروش و مدیران ارشد مجاز است.",
            "required_role": "sales_manager",
            "current_role": user_role_str,
        }

    won_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.WON,
            Deal.deleted_at.is_(None),
        )
    )
    won_rev = float(won_res.scalar() or 0)

    pipe_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.OPEN,
            Deal.deleted_at.is_(None),
        )
    )
    pipe_val = float(pipe_res.scalar() or 0)

    count_res = await db.execute(
        select(func.count(Deal.id)).where(
            Deal.status == DealStatus.OPEN,
            Deal.deleted_at.is_(None),
        )
    )
    active_deals = int(count_res.scalar() or 0)

    return {
        "won_revenue": won_rev,
        "pipeline_value": pipe_val,
        "active_deals_count": active_deals,
        "currency": "تومان",
    }


async def get_agent_personal_kpis(
    timeframe: Optional[str] = "this_month",
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Personal performance tool: Returns the individual sales agent's own metrics.
    Accessible by all roles (sales_agent, sales_manager, admin).
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    # Personal won revenue
    won_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.owner_id == current_user.id,
            Deal.status == DealStatus.WON,
            Deal.deleted_at.is_(None),
        )
    )
    personal_won_rev = float(won_res.scalar() or 0)

    # Personal open pipeline value
    pipe_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.owner_id == current_user.id,
            Deal.status == DealStatus.OPEN,
            Deal.deleted_at.is_(None),
        )
    )
    personal_pipe_val = float(pipe_res.scalar() or 0)

    # Personal active deals count
    count_res = await db.execute(
        select(func.count(Deal.id)).where(
            Deal.owner_id == current_user.id,
            Deal.status == DealStatus.OPEN,
            Deal.deleted_at.is_(None),
        )
    )
    personal_deals_count = int(count_res.scalar() or 0)

    # Personal completed activities count
    act_res = await db.execute(
        select(func.count(Activity.id)).where(
            Activity.assigned_to_id == current_user.id,
            Activity.is_done == True,
            Activity.deleted_at.is_(None),
        )
    )
    completed_tasks = int(act_res.scalar() or 0)

    return {
        "won_revenue": personal_won_rev,
        "pipeline_value": personal_pipe_val,
        "active_deals_count": personal_deals_count,
        "completed_tasks_count": completed_tasks,
        "currency": "تومان",
        "agent_name": current_user.full_name,
    }


async def get_kpi_tool(db: AsyncSession, current_user: User) -> Dict[str, Any]:
    """Legacy compatibility function for audit SEC-05/10 regression tests."""
    user_role_str = (
        current_user.role.value
        if hasattr(current_user.role, "value")
        else str(current_user.role)
    )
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
    won_revenue = float(won_res.scalar() or 0.0)

    pipe_res = await db.execute(
        select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None)
        )
    )
    pipeline_value = float(pipe_res.scalar() or 0.0)

    return {
        "won_revenue": won_revenue,
        "pipeline_value": pipeline_value,
        "currency": "تومان",
    }
