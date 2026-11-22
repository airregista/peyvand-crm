from datetime import datetime, timezone
import json
import logging
from typing import Any, Dict, List, Optional
import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity
from app.models.customer import Customer
from app.models.deal import Deal, DealStatus
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole

logger = logging.getLogger(__name__)

CACHE_TTL = 60

MONTH_LABELS = {
    1: "دی",
    2: "بهمن",
    3: "اسفند",
    4: "فروردین",
    5: "اردیبهشت",
    6: "خرداد",
    7: "تیر",
    8: "مرداد",
    9: "شهریور",
    10: "مهر",
    11: "آبان",
    12: "آذر",
}


def _generate_recent_months(num_months: int = 6) -> List[tuple[str, str]]:
    """Return list of (period, label) tuples for the last num_months up to current month."""
    now = datetime.now(timezone.utc)
    months = []
    y = now.year
    m = now.month
    for _ in range(num_months):
        period = f"{y:04d}-{m:02d}"
        label = MONTH_LABELS.get(m, f"ماه {m}")
        months.append((period, label))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    months.reverse()
    return months


async def _cached_json(key: str) -> Any:
    try:
        from app.core.redis import get_redis

        redis = await get_redis()
        raw = await redis.get(key)
        return json.loads(raw) if raw else None
    except Exception:
        logger.warning("reporting cache read failed for %s", key, exc_info=True)
        return None


async def _store_json(key: str, payload: Any) -> None:
    try:
        from app.core.redis import get_redis

        redis = await get_redis()
        await redis.set(key, json.dumps(payload, default=str), ex=CACHE_TTL)
    except Exception:
        logger.warning("reporting cache write failed for %s", key, exc_info=True)


async def invalidate_reporting_cache() -> None:
    """Called after mutations that move KPI numbers (deal transitions, lead conversion)."""
    try:
        from app.core.redis import get_redis

        redis = await get_redis()
        await redis.delete("reporting:kpi:role=manager", "reporting:leaderboard:role=manager")
        if hasattr(redis, "keys"):
            try:
                keys = await redis.keys("reporting:kpi:*") + await redis.keys("reporting:leaderboard:*")
                if keys:
                    await redis.delete(*keys)
            except Exception:
                pass
    except Exception:
        logger.warning("reporting cache invalidation failed", exc_info=True)


class ReportingService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_manager_kpis(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        if from_date or to_date:
            f_str = from_date.isoformat() if from_date else ""
            t_str = to_date.isoformat() if to_date else ""
            cache_key = f"reporting:kpi:role=manager:from={f_str}:to={t_str}"
        else:
            cache_key = "reporting:kpi:role=manager"

        cached = await _cached_json(cache_key)
        if cached is not None:
            return cached

        if from_date or to_date:
            kpis = await self._compute_manager_kpis(from_date=from_date, to_date=to_date)
        else:
            kpis = await self._compute_manager_kpis()

        await _store_json(cache_key, kpis)
        return kpis

    async def _compute_manager_kpis(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        # 1. Total Won Revenue (bounded by date range if provided)
        won_rev_q = select(func.sum(Deal.value)).where(
            Deal.status == DealStatus.WON, Deal.deleted_at.is_(None)
        )
        if from_date:
            won_rev_q = won_rev_q.where(Deal.created_at >= from_date)
        if to_date:
            won_rev_q = won_rev_q.where(Deal.created_at <= to_date)

        won_rev_res = await self.db.execute(won_rev_q)
        total_won_revenue = float(won_rev_res.scalar() or 0)

        # 2. Total Open Pipeline Value (FR-012: strictly matches open deals on board, never date-filtered)
        open_rev_res = await self.db.execute(
            select(func.sum(Deal.value)).where(
                Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None)
            )
        )
        total_pipeline_value = float(open_rev_res.scalar() or 0)

        # 3. Won & Lost Deals for Win Rate
        won_deals_q = select(func.count(Deal.id)).where(
            Deal.status == DealStatus.WON, Deal.deleted_at.is_(None)
        )
        lost_deals_q = select(func.count(Deal.id)).where(
            Deal.status == DealStatus.LOST, Deal.deleted_at.is_(None)
        )
        if from_date:
            won_deals_q = won_deals_q.where(Deal.created_at >= from_date)
            lost_deals_q = lost_deals_q.where(Deal.created_at >= from_date)
        if to_date:
            won_deals_q = won_deals_q.where(Deal.created_at <= to_date)
            lost_deals_q = lost_deals_q.where(Deal.created_at <= to_date)

        won_deals_res = await self.db.execute(won_deals_q)
        won_count = won_deals_res.scalar() or 0

        lost_deals_res = await self.db.execute(lost_deals_q)
        lost_count = lost_deals_res.scalar() or 0

        total_closed = won_count + lost_count
        win_rate = round((won_count / total_closed * 100), 1) if total_closed > 0 else 0.0

        # 4. Active Leads
        leads_res = await self.db.execute(
            select(func.count(Lead.id)).where(
                Lead.deleted_at.is_(None), Lead.status != LeadStatus.CONVERTED
            )
        )
        active_leads = leads_res.scalar() or 0

        # 5. Total Customers
        cust_res = await self.db.execute(
            select(func.count(Customer.id)).where(Customer.deleted_at.is_(None))
        )
        total_customers = cust_res.scalar() or 0

        # 6. Monthly Trend (FR-016: 6-month sales trend aggregation of won deals)
        recent_months = _generate_recent_months(6)
        month_data = {
            period: {
                "period": period,
                "label": label,
                "won_revenue": 0.0,
                "won_deals_count": 0,
            }
            for period, label in recent_months
        }

        first_period = recent_months[0][0]  # e.g. "2026-06"
        trend_start = datetime.strptime(first_period + "-01", "%Y-%m-%d").replace(tzinfo=timezone.utc)
        trend_deals_res = await self.db.execute(
            select(Deal.value, Deal.created_at).where(
                Deal.status == DealStatus.WON,
                Deal.deleted_at.is_(None),
                Deal.created_at >= trend_start,
            )
        )
        for deal_val, deal_created in trend_deals_res.all():
            if deal_created:
                p = deal_created.strftime("%Y-%m")
                if p in month_data:
                    month_data[p]["won_revenue"] += float(deal_val or 0)
                    month_data[p]["won_deals_count"] += 1

        monthly_trend = list(month_data.values())

        return {
            "total_won_revenue": total_won_revenue,
            "total_pipeline_value": total_pipeline_value,
            "won_deals_count": won_count,
            "lost_deals_count": lost_count,
            "win_rate_percentage": win_rate,
            "active_leads_count": active_leads,
            "total_customers_count": total_customers,
            "date_range": {
                "from_date": from_date.isoformat() if from_date else None,
                "to_date": to_date.isoformat() if to_date else None,
            },
            "monthly_trend": monthly_trend,
        }

    async def get_agent_leaderboard(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
        hide_zero_activity: bool = False,
    ) -> List[Dict[str, Any]]:
        if from_date or to_date or hide_zero_activity:
            f_str = from_date.isoformat() if from_date else ""
            t_str = to_date.isoformat() if to_date else ""
            cache_key = f"reporting:leaderboard:role=manager:from={f_str}:to={t_str}:hide_zero={hide_zero_activity}"
        else:
            cache_key = "reporting:leaderboard:role=manager"

        cached = await _cached_json(cache_key)
        if cached is not None:
            return cached

        if from_date or to_date or hide_zero_activity:
            leaderboard = await self._compute_agent_leaderboard(
                from_date=from_date,
                to_date=to_date,
                hide_zero_activity=hide_zero_activity,
            )
        else:
            leaderboard = await self._compute_agent_leaderboard()

        await _store_json(cache_key, leaderboard)
        return leaderboard

    async def _compute_agent_leaderboard(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
        hide_zero_activity: bool = False,
    ) -> List[Dict[str, Any]]:
        agents_res = await self.db.execute(
            select(User).where(
                User.role == UserRole.SALES_AGENT,
                User.is_active == True,
                User.deleted_at.is_(None),
            )
        )
        agents = agents_res.scalars().all()
        if not agents:
            return []

        agent_ids = [agent.id for agent in agents]

        # Batch query 1: deals aggregated by owner_id and status
        deals_query = (
            select(
                Deal.owner_id,
                Deal.status,
                func.count(Deal.id),
                func.sum(Deal.value),
            )
            .where(
                Deal.owner_id.in_(agent_ids),
                Deal.deleted_at.is_(None),
            )
        )
        if from_date:
            deals_query = deals_query.where(Deal.created_at >= from_date)
        if to_date:
            deals_query = deals_query.where(Deal.created_at <= to_date)
        deals_query = deals_query.group_by(Deal.owner_id, Deal.status)
        deal_stats_res = await self.db.execute(deals_query)

        deals_by_agent = {}
        for owner_id, status, count, total in deal_stats_res.all():
            if owner_id not in deals_by_agent:
                deals_by_agent[owner_id] = {}
            deals_by_agent[owner_id][status] = (count or 0, float(total or 0))

        # Batch query 2: completed activities aggregated by assigned_to_id
        act_query = (
            select(
                Activity.assigned_to_id,
                func.count(Activity.id),
            )
            .where(
                Activity.assigned_to_id.in_(agent_ids),
                Activity.is_done == True,
                Activity.deleted_at.is_(None),
            )
        )
        if from_date:
            act_query = act_query.where(Activity.due_date >= from_date)
        if to_date:
            act_query = act_query.where(Activity.due_date <= to_date)
        act_query = act_query.group_by(Activity.assigned_to_id)
        act_stats_res = await self.db.execute(act_query)
        act_by_agent = dict(act_stats_res.all())

        leaderboard = []
        for agent in agents:
            agent_deals = deals_by_agent.get(agent.id, {})
            won_cnt, won_rev = agent_deals.get(DealStatus.WON, (0, 0.0))
            lost_cnt, _ = agent_deals.get(DealStatus.LOST, (0, 0.0))
            closed = won_cnt + lost_cnt
            win_pct = round((won_cnt / closed * 100), 1) if closed > 0 else 0.0
            completed_act = act_by_agent.get(agent.id, 0)

            if hide_zero_activity and won_cnt == 0 and completed_act == 0:
                continue

            leaderboard.append(
                {
                    "agent_id": str(agent.id),
                    "full_name": agent.full_name,
                    "phone": agent.phone,
                    "won_revenue": won_rev,
                    "won_deals_count": won_cnt,
                    "win_rate_percentage": win_pct,
                    "completed_activities_count": completed_act,
                }
            )

        # Sort by Won Revenue descending
        leaderboard.sort(key=lambda x: x["won_revenue"], reverse=True)
        return leaderboard
