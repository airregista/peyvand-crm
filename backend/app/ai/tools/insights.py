import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity
from app.models.deal import Deal, DealStatus
from app.models.user import User, UserRole


# -------------------------------------------------------------------------
# Schemas for Tool Arguments
# -------------------------------------------------------------------------

class SmartRecommendationsInput(BaseModel):
    category: Optional[str] = Field(
        default=None,
        description="دسته‌بندی توصیه‌ها: 'activities' (وظایف معوق), 'deals' (معاملات راکد), یا None برای بررسی جامع",
    )


# -------------------------------------------------------------------------
# Tool Handler
# -------------------------------------------------------------------------

async def get_smart_recommendations(
    category: Optional[str] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Generate proactive AI-driven recommendations based on stagnant deals and overdue activities
    with strict Row-Level Security (RLS). Emits structured payload for RECOMMENDATION_CARD.
    """
    if db is None or current_user is None:
        return {
            "title": "عدم دسترسی به داده‌های توصیه‌گر",
            "description": "امکان استخراج پیشنهادها در این نشست فراهم نیست.",
            "severity": "INFO",
        }

    now = datetime.now(timezone.utc)
    cat = (category or "").lower().strip()

    # 1. Check Overdue Activities
    overdue_count = 0
    if cat in ["", "activities", "all"]:
        act_query = select(Activity).where(
            Activity.deleted_at.is_(None),
            Activity.is_done == False,
            Activity.due_date < now,
        )
        if current_user.role == UserRole.SALES_AGENT:
            act_query = act_query.where(Activity.assigned_to_id == current_user.id)

        act_res = await db.execute(act_query)
        overdue_acts = act_res.scalars().all()
        overdue_count = len(overdue_acts)

    # 2. Check Stagnant Deals (open deals with no update in the last 7 days)
    stagnant_count = 0
    if cat in ["", "deals", "all"]:
        seven_days_ago = now - timedelta(days=7)
        deal_query = select(Deal).where(
            Deal.deleted_at.is_(None),
            Deal.status == DealStatus.OPEN,
            Deal.updated_at < seven_days_ago,
        )
        if current_user.role == UserRole.SALES_AGENT:
            deal_query = deal_query.where(Deal.owner_id == current_user.id)

        deal_res = await db.execute(deal_query)
        stagnant_deals = deal_res.scalars().all()
        stagnant_count = len(stagnant_deals)

    # Synthesize prioritized recommendation
    if overdue_count > 0 and (cat == "activities" or overdue_count >= stagnant_count):
        return {
            "title": f"پیگیری فوری {overdue_count} وظیفه معوق",
            "description": f"شما تعداد {overdue_count} وظیفه سررسید گذشته دارید که هنوز تکمیل نشده‌اند. توصیه می‌شود هرچه سریع‌تر با مشتریان تماس بگیرید یا تسک‌ها را به‌روز کنید.",
            "severity": "WARNING",
            "action_label": "مشاهده وظایف معوق",
            "action_prompt": "وظایف معوق من را نشان بده",
        }
    elif stagnant_count > 0:
        return {
            "title": f"فرصت احیای {stagnant_count} معامله راکد در پایپ‌لاین",
            "description": f"تعداد {stagnant_count} معامله باز بیش از یک هفته است که به‌روزرسانی نشده‌اند. پیشنهاد می‌شود مرحله معاملات یا تاریخ بسته شدن آنها را بررسی فرمایید.",
            "severity": "OPPORTUNITY",
            "action_label": "بررسی پایپ‌لاین فروش",
            "action_prompt": "گزارش وضعیت معاملات در پایپ‌لاین فروش",
        }
    else:
        return {
            "title": "وضعیت بهینه پایپ‌لاین و وظایف کاری",
            "description": "هیچ تسک معوق یا معامله راکدی برای حساب شما شناسایی نشد. عملکرد شما در وضعیت بسیار مطلوبی قرار دارد.",
            "severity": "INFO",
            "action_label": "مشاهده وظایف امروز",
            "action_prompt": "تسک های این ماه من رو نشون بده",
        }
