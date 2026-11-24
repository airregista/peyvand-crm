import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity, ActivityType
from app.models.user import User, UserRole


# -------------------------------------------------------------------------
# Schemas for Tool Arguments
# -------------------------------------------------------------------------

class ListActivitiesInput(BaseModel):
    timeframe: str = Field(
        default="this_month",
        description="بازه زمانی: 'today' (امروز), 'this_week' (این هفته), 'this_month' (این ماه), 'overdue' (معوق/گذشته), 'all' (همه)",
    )
    is_done: Optional[bool] = Field(
        default=False,
        description="فیلتر وضعیت انجام: False برای کارهای باز، True برای کارهای انجام شده، None برای همه",
    )


class StageCreateActivityInput(BaseModel):
    title: str = Field(..., description="عنوان فعالیت یا تسک کاری")
    type: str = Field(default="TASK", description="نوع فعالیت: 'CALL', 'MEETING', 'TASK'")
    due_date: Optional[str] = Field(
        default=None,
        description="تاریخ و زمان سررسید با فرمت ISO UTC (مانند 2026-11-25T10:00:00Z)",
    )
    customer_id: Optional[str] = Field(default=None, description="شناسه مشتری مرتبط در صورت وجود")
    deal_id: Optional[str] = Field(default=None, description="شناسه معامله مرتبط در صورت وجود")
    lead_id: Optional[str] = Field(default=None, description="شناسه سرنخ مرتبط در صورت وجود")
    note: Optional[str] = Field(default=None, description="توضیحات تکمیلی یا یادداشت فعالیت")


class StageCompleteActivityInput(BaseModel):
    activity_id: str = Field(..., description="شناسه UUID فعالیت برای تکمیل")


# -------------------------------------------------------------------------
# Tool Handlers
# -------------------------------------------------------------------------

async def list_my_activities(
    timeframe: str = "this_month",
    is_done: Optional[bool] = False,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Query scheduled activities and tasks for the current user with timeframe filtering
    and strict row-level security. Executes pure read query with 0 DB mutations.
    """
    if db is None or current_user is None:
        return {"activities": [], "total_count": 0}

    now = datetime.now(timezone.utc)
    query = select(Activity).where(Activity.deleted_at.is_(None))

    # Row-Level Security: sales_agent sees only assigned activities
    if current_user.role == UserRole.SALES_AGENT:
        query = query.where(Activity.assigned_to_id == current_user.id)

    # Timeframe filtering
    tf = (timeframe or "this_month").lower().strip()
    if tf == "today":
        start_of_day = datetime(now.year, now.month, now.day, 0, 0, 0, tzinfo=timezone.utc)
        end_of_day = start_of_day + timedelta(days=1)
        query = query.where(Activity.due_date >= start_of_day, Activity.due_date < end_of_day)
    elif tf == "this_week":
        start_of_week = now - timedelta(days=now.weekday())
        end_of_week = start_of_week + timedelta(days=7)
        query = query.where(Activity.due_date >= start_of_week, Activity.due_date <= end_of_week)
    elif tf == "this_month":
        start_of_month = datetime(now.year, now.month, 1, 0, 0, 0, tzinfo=timezone.utc)
        # 31 days window for current month
        end_of_month = start_of_month + timedelta(days=31)
        query = query.where(Activity.due_date >= start_of_month, Activity.due_date <= end_of_month)
    elif tf == "overdue":
        query = query.where(Activity.due_date < now, Activity.is_done == False)

    if is_done is not None:
        query = query.where(Activity.is_done == is_done)

    query = query.order_by(Activity.due_date.asc())
    res = await db.execute(query)
    activities_db = res.scalars().all()

    items = []
    for a in activities_db:
        items.append({
            "id": str(a.id),
            "title": a.title,
            "type": a.type.value.upper() if hasattr(a.type, "value") else str(a.type).upper(),
            "due_date": a.due_date.isoformat() if a.due_date else "",
            "is_done": a.is_done,
            "customer_id": str(a.customer_id) if a.customer_id else None,
            "deal_id": str(a.deal_id) if a.deal_id else None,
            "lead_id": str(a.lead_id) if a.lead_id else None,
        })

    return {
        "activities": items,
        "total_count": len(items),
    }


async def stage_create_activity(
    title: str,
    type: str = "TASK",
    due_date: Optional[str] = None,
    customer_id: Optional[str] = None,
    deal_id: Optional[str] = None,
    lead_id: Optional[str] = None,
    note: Optional[str] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Stage an activity creation for user review. Returns a TASK_ACTION_CARD payload.
    Does NOT write to database until user confirms.
    """
    clean_type = type.upper().strip() if type else "TASK"
    if clean_type not in ["CALL", "MEETING", "TASK"]:
        clean_type = "TASK"

    if not due_date:
        # Default to tomorrow at 10:00 UTC
        tomorrow = datetime.now(timezone.utc) + timedelta(days=1)
        resolved_due_date = datetime(
            tomorrow.year, tomorrow.month, tomorrow.day, 6, 30, 0, tzinfo=timezone.utc
        ).isoformat()
    else:
        resolved_due_date = due_date

    user_id_str = str(current_user.id) if current_user else None

    staged_params = {
        "title": title.strip(),
        "type": clean_type.lower(),
        "due_date": resolved_due_date,
        "assigned_to_id": user_id_str,
        "customer_id": customer_id,
        "deal_id": deal_id,
        "lead_id": lead_id,
        "note": note,
    }

    return {
        "action_type": "CREATE_ACTIVITY",
        "title": title.strip(),
        "type": clean_type,
        "due_date": resolved_due_date,
        "staged_params": staged_params,
        "status": "pending_confirmation",
    }


async def stage_complete_activity(
    activity_id: str,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Stage an activity completion for user review. Returns a TASK_ACTION_CARD payload.
    Verifies that the target activity exists and the user has permission.
    Does NOT modify the database until user confirms.
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    try:
        act_uuid = uuid.UUID(activity_id)
    except Exception:
        return {"error": "شناسه فعالیت نامعتبر است."}

    res = await db.execute(
        select(Activity).where(Activity.id == act_uuid, Activity.deleted_at.is_(None))
    )
    activity = res.scalar_one_or_none()
    if not activity:
        return {"error": f"فعالیت با شناسه {activity_id} یافت نشد."}

    if current_user.role == UserRole.SALES_AGENT and activity.assigned_to_id != current_user.id:
        return {"error": "شما مجاز به تکمیل فعالیت سایر همکاران نیستید."}

    return {
        "action_type": "COMPLETE_ACTIVITY",
        "title": activity.title,
        "type": activity.type.value.upper() if hasattr(activity.type, "value") else str(activity.type).upper(),
        "due_date": activity.due_date.isoformat() if activity.due_date else "",
        "staged_params": {
            "activity_id": str(activity.id),
        },
        "status": "pending_confirmation",
    }
