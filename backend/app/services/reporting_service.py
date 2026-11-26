from datetime import datetime, timedelta, timezone
import json
import logging
from typing import Any, Dict, List, Optional
import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

try:
    import jdatetime
except ImportError:  # pragma: no cover
    jdatetime = None

from app.models.activity import Activity, ActivityType
from app.models.customer import Customer
from app.models.deal import Deal, DealStatus, Pipeline, PipelineStage
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole
from app.schemas.reporting import (
    AdminExecutiveResponse,
    AgentActivityBreakdownResponse,
    AgentPerformanceMetric,
    FunnelStageResponse,
    LeadSourceMetric,
    LostReasonMetric,
    MonthlyTrendMetric,
    PersonalTargetResponse,
    PipelineFunnelResponse,
    PipelineHealthResponse,
    StageHealthMetric,
    UserAdoptionMetric,
)

logger = logging.getLogger(__name__)

CACHE_TTL = 60


def ensure_utc(dt: Optional[datetime]) -> datetime:
    """Normalize naive/aware timestamps to UTC without .replace() offset corruption."""
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def gregorian_to_jalali(gy: int, gm: int, gd: int) -> tuple[int, int, int]:
    """Convert Gregorian date to Jalali (jy, jm, jd). Uses jdatetime when available (FR-027, T045)."""
    if jdatetime is not None:
        jdate = jdatetime.date.fromgregorian(year=gy, month=gm, day=gd)
        return jdate.year, jdate.month, jdate.day
    # shortcut: approximates Jalali month boundaries from UTC timestamps, upgrade if cross-decade reporting needed
    g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
    gy2 = gy + 1 if (gm > 2) else gy
    days = 355666 + (365 * gy) + ((gy2 + 3) // 4) - ((gy2 + 99) // 100) + ((gy2 + 399) // 400) + gd + g_d_m[gm - 1]
    jy = -1595 + (33 * (days // 12053))
    days %= 12053
    jy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        jy += (days - 1) // 365
        days = (days - 1) % 365
    if days < 186:
        jm = 1 + (days // 31)
        jd = 1 + (days % 31)
    else:
        jm = 7 + ((days - 186) // 30)
        jd = 1 + ((days - 186) % 30)
    return jy, jm, jd


def jalali_to_gregorian(jy: int, jm: int, jd: int) -> tuple[int, int, int]:
    """Convert Jalali date to Gregorian (gy, gm, gd). Uses jdatetime when available (FR-027, T045)."""
    if jdatetime is not None:
        gdate = jdatetime.date(jy, jm, jd).togregorian()
        return gdate.year, gdate.month, gdate.day
    # shortcut: approximates Jalali month boundaries from UTC timestamps, upgrade if cross-decade reporting needed
    jy += 1595
    days = -355668 + (365 * jy) + ((jy // 33) * 8) + (((jy % 33) + 3) // 4) + jd + ((jm - 1) * 31 if jm < 7 else ((jm - 7) * 30) + 186)
    gy = 400 * (days // 146097)
    days %= 146097
    if days > 36524:
        days -= 1
        gy += 100 * (days // 36524)
        days %= 36524
        if days >= 365:
            days += 1
    gy += 4 * (days // 1461)
    days %= 1461
    if days > 365:
        gy += (days - 1) // 365
        days = (days - 1) % 365
    gd = days + 1
    sal_a = [0, 31, 29 if ((gy % 4 == 0 and gy % 100 != 0) or gy % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    gm = 0
    while gm < 13 and gd > sal_a[gm]:
        gd -= sal_a[gm]
        gm += 1
    return gy, gm, gd


JALALI_MONTH_NAMES = {
    1: "فروردین",
    2: "اردیبهشت",
    3: "خرداد",
    4: "تیر",
    5: "مرداد",
    6: "شهریور",
    7: "مهر",
    8: "آبان",
    9: "آذر",
    10: "دی",
    11: "بهمن",
    12: "اسفند",
}

def _generate_recent_months(num_months: int = 6) -> List[tuple[str, str]]:
    """Return list of (period, label) tuples for the last num_months Jalali months up to the current Jalali month (FR-027)."""
    now = datetime.now(timezone.utc)
    jy, jm, _ = gregorian_to_jalali(now.year, now.month, now.day)
    months = []
    for _ in range(num_months):
        months.append((f"{jy}-{jm:02d}", JALALI_MONTH_NAMES.get(jm, f"ماه {jm}")))
        jm -= 1
        if jm == 0:
            jm = 12
            jy -= 1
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


async def publish_reporting_event(scope: str = "deals") -> None:
    """Publish a reporting_updated event to Redis Pub/Sub channel 'reporting:events'.
    Fault-isolated: Redis connection issues will log a warning and never raise."""
    try:
        from app.core.redis import get_redis

        redis = await get_redis()
        event_data = {
            "type": "reporting_updated",
            "scope": scope,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        await redis.publish("reporting:events", json.dumps(event_data))
    except Exception:
        logger.warning("reporting event publish failed for scope=%s", scope, exc_info=True)


async def invalidate_reporting_cache(scope: str = "deals") -> None:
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

    await publish_reporting_event(scope=scope)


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

        # 4. New Leads (FR-007)
        leads_res = await self.db.execute(
            select(func.count(Lead.id)).where(
                Lead.deleted_at.is_(None), Lead.status == LeadStatus.NEW
            )
        )
        active_leads = leads_res.scalar() or 0

        # 5. Total Customers
        cust_res = await self.db.execute(
            select(func.count(Customer.id)).where(Customer.deleted_at.is_(None))
        )
        total_customers = cust_res.scalar() or 0

        # 6. Monthly Trend (FR-016: 6-month sales trend aggregation of won deals).
        # FR-009: with an explicit date range, the series follows the selected range;
        # without one, it stays the trailing 6-month window.
        if from_date or to_date:
            months_in_range: list[tuple[str, str]] = []
            start_jy, start_jm, _ = gregorian_to_jalali(
                (from_date or to_date).year, (from_date or to_date).month, (from_date or to_date).day
            )
            end_ref = to_date or datetime.now(timezone.utc)
            end_jy, end_jm, _ = gregorian_to_jalali(end_ref.year, end_ref.month, end_ref.day)
            jy, jm = start_jy, start_jm
            while (jy, jm) <= (end_jy, end_jm):
                months_in_range.append((f"{jy}-{jm:02d}", JALALI_MONTH_NAMES.get(jm, f"ماه {jm}")))
                jm = jm % 12 + 1
                if jm == 1:
                    jy += 1
            month_data = {
                period: {
                    "period": period,
                    "label": label,
                    "won_revenue": 0.0,
                    "won_deals_count": 0,
                }
                for period, label in months_in_range
            }
            gy, gm, gd = jalali_to_gregorian(start_jy, start_jm, 1)
            trend_start = datetime(gy, gm, gd, tzinfo=timezone.utc)
        else:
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
            first_jy, first_jm = (int(x) for x in recent_months[0][0].split("-"))
            gy, gm, gd = jalali_to_gregorian(first_jy, first_jm, 1)
            trend_start = datetime(gy, gm, gd, tzinfo=timezone.utc)
        trend_deals_res = await self.db.execute(
            select(Deal.value, Deal.created_at).where(
                Deal.status == DealStatus.WON,
                Deal.deleted_at.is_(None),
                Deal.created_at >= trend_start,
            )
        )
        for deal_val, deal_created in trend_deals_res.all():
            if deal_created:
                created = ensure_utc(deal_created)
                djy, djm, _ = gregorian_to_jalali(created.year, created.month, created.day)
                p = f"{djy}-{djm:02d}"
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
            "new_leads_count": active_leads,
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

    async def get_pipeline_funnel(
        self,
        pipeline_id: Optional[uuid.UUID] = None,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> PipelineFunnelResponse:
        if pipeline_id:
            res = await self.db.execute(
                select(Pipeline)
                .where(Pipeline.id == pipeline_id, Pipeline.deleted_at.is_(None))
                .options(selectinload(Pipeline.stages))
            )
            pipeline = res.scalar_one_or_none()
            if not pipeline:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاریز مورد نظر یافت نشد")
        else:
            res = await self.db.execute(
                select(Pipeline)
                .where(Pipeline.deleted_at.is_(None))
                .order_by(Pipeline.is_default.desc(), Pipeline.id.asc())
                .options(selectinload(Pipeline.stages))
            )
            pipelines = res.scalars().all()
            pipeline = pipelines[0] if pipelines else None
            if not pipeline:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاریز مورد نظر یافت نشد")

        stages = sorted(pipeline.stages, key=lambda s: s.order_index)

        deal_query = select(Deal).where(
            Deal.pipeline_id == pipeline.id,
            Deal.deleted_at.is_(None),
        )
        if from_date:
            deal_query = deal_query.where(Deal.created_at >= ensure_utc(from_date))
        if to_date:
            deal_query = deal_query.where(Deal.created_at <= ensure_utc(to_date))

        deal_res = await self.db.execute(deal_query)
        deals = deal_res.scalars().all()

        deals_by_stage: Dict[uuid.UUID, List[Deal]] = {s.id: [] for s in stages}
        for d in deals:
            if d.stage_id in deals_by_stage:
                deals_by_stage[d.stage_id].append(d)

        stage_responses: List[FunnelStageResponse] = []
        n_stages = len(stages)
        for i, s in enumerate(stages):
            stage_deals = deals_by_stage[s.id]
            d_count = len(stage_deals)
            t_val = sum(float(d.value or 0) for d in stage_deals)

            if i < n_stages - 1:
                next_stage = stages[i + 1]
                next_count = len(deals_by_stage[next_stage.id])
                if d_count > 0:
                    pass_rate = min(100.0, round((next_count / d_count) * 100.0, 1))
                else:
                    pass_rate = 0.0
                drop_rate = round(100.0 - pass_rate, 1)
            else:
                pass_rate = 100.0
                drop_rate = 0.0

            stage_responses.append(
                FunnelStageResponse(
                    stage_id=s.id,
                    stage_name=s.title,
                    order=s.order_index + 1,
                    deals_count=d_count,
                    total_value=t_val,
                    pass_through_rate=pass_rate,
                    drop_off_rate=drop_rate,
                )
            )

        total_deals = sum(s.deals_count for s in stage_responses)
        total_pipeline_value = sum(s.total_value for s in stage_responses)
        first_stage_count = stage_responses[0].deals_count if stage_responses else 0
        last_stage_count = stage_responses[-1].deals_count if stage_responses else 0
        overall_conversion = (
            min(100.0, round((last_stage_count / first_stage_count) * 100.0, 1))
            if first_stage_count > 0
            else 0.0
        )

        return PipelineFunnelResponse(
            pipeline_id=pipeline.id,
            pipeline_name=pipeline.title,
            total_deals=total_deals,
            total_pipeline_value=total_pipeline_value,
            overall_conversion_rate=overall_conversion,
            stages=stage_responses,
        )

    async def get_pipeline_health(
        self,
        pipeline_id: Optional[uuid.UUID] = None,
    ) -> PipelineHealthResponse:
        if pipeline_id:
            res = await self.db.execute(
                select(Pipeline)
                .where(Pipeline.id == pipeline_id, Pipeline.deleted_at.is_(None))
                .options(selectinload(Pipeline.stages))
            )
            pipeline = res.scalar_one_or_none()
            if not pipeline:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاریز مورد نظر یافت نشد")
        else:
            res = await self.db.execute(
                select(Pipeline)
                .where(Pipeline.deleted_at.is_(None))
                .order_by(Pipeline.is_default.desc(), Pipeline.id.asc())
                .options(selectinload(Pipeline.stages))
            )
            pipelines = res.scalars().all()
            pipeline = pipelines[0] if pipelines else None
            if not pipeline:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاریز مورد نظر یافت نشد")

        stages = sorted(pipeline.stages, key=lambda s: s.order_index)
        now = ensure_utc(datetime.now(timezone.utc))

        deal_res = await self.db.execute(
            select(Deal).where(
                Deal.pipeline_id == pipeline.id,
                Deal.status == DealStatus.OPEN,
                Deal.deleted_at.is_(None),
            )
        )
        open_deals = deal_res.scalars().all()

        deals_by_stage: Dict[uuid.UUID, List[Deal]] = {s.id: [] for s in stages}
        for d in open_deals:
            if d.stage_id in deals_by_stage:
                deals_by_stage[d.stage_id].append(d)

        stage_metrics: List[StageHealthMetric] = []
        for s in stages:
            s_deals = deals_by_stage[s.id]
            t_deals = len(s_deals)
            threshold = s.rotten_days or 0

            if threshold <= 0:
                rotten_cnt = 0
                rotten_val = 0.0
                healthy_cnt = t_deals
                healthy_val = sum(float(d.value or 0) for d in s_deals)
                rotting_pct = 0.0
            else:
                rotten_deals = []
                healthy_deals = []
                cutoff = now - timedelta(days=threshold)
                for d in s_deals:
                    last_active = ensure_utc(d.last_activity_at or d.created_at)
                    if last_active < cutoff:
                        rotten_deals.append(d)
                    else:
                        healthy_deals.append(d)

                rotten_cnt = len(rotten_deals)
                rotten_val = sum(float(d.value or 0) for d in rotten_deals)
                healthy_cnt = len(healthy_deals)
                healthy_val = sum(float(d.value or 0) for d in healthy_deals)
                rotting_pct = round((rotten_cnt / t_deals) * 100.0, 1) if t_deals > 0 else 0.0

            stage_metrics.append(
                StageHealthMetric(
                    stage_id=s.id,
                    stage_name=s.title,
                    rotten_days_threshold=threshold,
                    total_deals=t_deals,
                    rotten_deals_count=rotten_cnt,
                    rotten_deals_value=rotten_val,
                    healthy_deals_count=healthy_cnt,
                    healthy_deals_value=healthy_val,
                    rotting_percentage=rotting_pct,
                )
            )

        total_open = sum(m.total_deals for m in stage_metrics)
        total_rotten = sum(m.rotten_deals_count for m in stage_metrics)
        total_rotten_val = sum(m.rotten_deals_value for m in stage_metrics)

        return PipelineHealthResponse(
            total_open_deals=total_open,
            total_rotten_deals=total_rotten,
            total_rotten_value=total_rotten_val,
            stages=stage_metrics,
        )

    async def get_team_performance(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> List[AgentPerformanceMetric]:
        from app.services.system_setting_service import SystemSettingService

        user_res = await self.db.execute(
            select(User).where(
                User.role.in_([UserRole.SALES_AGENT, UserRole.SALES_MANAGER]),
                User.deleted_at.is_(None),
            ).order_by(User.full_name)
        )
        agents = user_res.scalars().all()
        if not agents:
            return []

        agent_ids = [a.id for a in agents]
        setting_svc = SystemSettingService(self.db)
        default_quota = await setting_svc.get_default_monthly_quota()

        deals_q = select(Deal).where(
            Deal.owner_id.in_(agent_ids),
            Deal.status == DealStatus.WON,
            Deal.deleted_at.is_(None),
        )
        if from_date:
            deals_q = deals_q.where(Deal.created_at >= ensure_utc(from_date))
        if to_date:
            deals_q = deals_q.where(Deal.created_at <= ensure_utc(to_date))

        deal_res = await self.db.execute(deals_q)
        won_deals = deal_res.scalars().all()

        deals_by_agent: Dict[uuid.UUID, List[Deal]] = {a.id: [] for a in agents}
        for d in won_deals:
            if d.owner_id in deals_by_agent:
                deals_by_agent[d.owner_id].append(d)

        act_q = select(Activity).where(
            Activity.assigned_to_id.in_(agent_ids),
            Activity.deleted_at.is_(None),
        )
        if from_date:
            act_q = act_q.where(Activity.due_date >= ensure_utc(from_date))
        if to_date:
            act_q = act_q.where(Activity.due_date <= ensure_utc(to_date))

        act_res = await self.db.execute(act_q)
        activities = act_res.scalars().all()

        act_by_agent: Dict[uuid.UUID, int] = {a.id: 0 for a in agents}
        for a in activities:
            if a.assigned_to_id in act_by_agent:
                act_by_agent[a.assigned_to_id] += 1

        metrics: List[AgentPerformanceMetric] = []
        for agent in agents:
            a_deals = deals_by_agent[agent.id]
            won_rev = sum(float(d.value or 0) for d in a_deals)
            won_cnt = len(a_deals)
            act_cnt = act_by_agent[agent.id]
            quota = float(agent.monthly_quota) if agent.monthly_quota is not None else default_quota
            target_pct = round((won_rev / quota) * 100.0, 1) if quota > 0 else 0.0

            metrics.append(
                AgentPerformanceMetric(
                    user_id=agent.id,
                    full_name=agent.full_name,
                    won_revenue=won_rev,
                    won_deals_count=won_cnt,
                    activities_count=act_cnt,
                    monthly_quota=quota,
                    target_progress_percentage=target_pct,
                )
            )

        metrics.sort(key=lambda m: m.won_revenue, reverse=True)
        return metrics

    async def get_personal_target(self, user_id: uuid.UUID) -> PersonalTargetResponse:
        from app.services.system_setting_service import SystemSettingService

        res = await self.db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاربر مورد نظر یافت نشد")

        setting_svc = SystemSettingService(self.db)
        default_quota = await setting_svc.get_default_monthly_quota()
        is_custom = user.monthly_quota is not None
        quota = float(user.monthly_quota) if is_custom else default_quota

        now = ensure_utc(datetime.now(timezone.utc))
        jy, jm, jd = gregorian_to_jalali(now.year, now.month, now.day)
        days_in_month = 31 if jm <= 6 else (30 if jm <= 11 else 29)
        if jdatetime is not None and jm == 12:
            try:
                days_in_month = 30 if jdatetime.date(jy, 1, 1).isleap() else 29
            except Exception:
                pass

        start_gy, start_gm, start_gd = jalali_to_gregorian(jy, jm, 1)
        end_gy, end_gm, end_gd = jalali_to_gregorian(jy, jm, days_in_month)
        start_of_month = datetime(start_gy, start_gm, start_gd, 0, 0, 0, tzinfo=timezone.utc)
        end_of_month = datetime(end_gy, end_gm, end_gd, 23, 59, 59, 999999, tzinfo=timezone.utc)

        deal_res = await self.db.execute(
            select(Deal).where(
                Deal.owner_id == user_id,
                Deal.status == DealStatus.WON,
                Deal.deleted_at.is_(None),
                Deal.created_at >= start_of_month,
                Deal.created_at <= end_of_month,
            )
        )
        won_deals = deal_res.scalars().all()
        won_revenue = sum(float(d.value or 0) for d in won_deals)
        won_count = len(won_deals)

        progress_pct = round((won_revenue / quota) * 100.0, 1) if quota > 0 else 0.0
        days_passed = max(1, min(jd, days_in_month))
        days_remaining = max(0, days_in_month - days_passed)

        if won_revenue >= quota:
            target_status = "achieved"
        elif progress_pct >= (days_passed / days_in_month) * 100.0:
            target_status = "on_track"
        else:
            target_status = "behind"

        return PersonalTargetResponse(
            user_id=user.id,
            full_name=user.full_name,
            monthly_quota=quota,
            is_custom_quota=is_custom,
            won_revenue=won_revenue,
            won_deals_count=won_count,
            target_progress_percentage=progress_pct,
            days_remaining=days_remaining,
            status=target_status,
        )

    async def get_agent_activity_breakdown(
        self,
        user_id: uuid.UUID,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> AgentActivityBreakdownResponse:
        res = await self.db.execute(
            select(User).where(User.id == user_id, User.deleted_at.is_(None))
        )
        user = res.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاربر مورد نظر یافت نشد")

        now = ensure_utc(datetime.now(timezone.utc))
        if not from_date:
            jy, jm, _ = gregorian_to_jalali(now.year, now.month, now.day)
            start_gy, start_gm, start_gd = jalali_to_gregorian(jy, jm, 1)
            from_date = datetime(start_gy, start_gm, start_gd, 0, 0, 0, tzinfo=timezone.utc)
        else:
            from_date = ensure_utc(from_date)

        if to_date:
            to_date = ensure_utc(to_date)

        act_q = select(Activity).where(
            Activity.assigned_to_id == user_id,
            Activity.deleted_at.is_(None),
            Activity.created_at >= from_date,
        )
        if to_date:
            act_q = act_q.where(Activity.created_at <= to_date)

        act_res = await self.db.execute(act_q)
        activities = act_res.scalars().all()

        calls = sum(1 for a in activities if a.type == ActivityType.CALL)
        meetings = sum(1 for a in activities if a.type == ActivityType.MEETING)
        tasks = sum(1 for a in activities if a.type == ActivityType.TASK)
        notes = sum(1 for a in activities if a.type == ActivityType.NOTE)
        completed = sum(1 for a in activities if a.is_done)
        overdue = sum(1 for a in activities if not a.is_done and a.due_date and ensure_utc(a.due_date) < now)

        return AgentActivityBreakdownResponse(
            user_id=user.id,
            full_name=user.full_name,
            calls_count=calls,
            meetings_count=meetings,
            tasks_count=tasks,
            notes_count=notes,
            total_completed=completed,
            total_overdue=overdue,
        )

    async def get_lost_reasons_breakdown(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> List[LostReasonMetric]:
        deal_q = select(Deal).where(
            Deal.status == DealStatus.LOST,
            Deal.deleted_at.is_(None),
        )
        if from_date:
            deal_q = deal_q.where(Deal.created_at >= ensure_utc(from_date))
        if to_date:
            deal_q = deal_q.where(Deal.created_at <= ensure_utc(to_date))

        res = await self.db.execute(deal_q)
        lost_deals = res.scalars().all()
        if not lost_deals:
            return []

        reasons_map: Dict[str, List[Deal]] = {}
        for d in lost_deals:
            reason = d.lost_reason_category or getattr(d, "lost_reason", None) or "سایر"
            reasons_map.setdefault(reason, []).append(d)

        total_lost_count = len(lost_deals)
        results: List[LostReasonMetric] = []
        for reason, d_list in reasons_map.items():
            cnt = len(d_list)
            val = sum(float(d.value or 0) for d in d_list)
            pct = round((cnt / total_lost_count) * 100.0, 1)
            results.append(
                LostReasonMetric(
                    reason=reason,
                    count=cnt,
                    total_lost_value=val,
                    percentage=pct,
                )
            )

        results.sort(key=lambda x: x.count, reverse=True)
        return results

    async def get_lead_sources_distribution(
        self,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
    ) -> List[LeadSourceMetric]:
        lead_q = select(Lead).where(
            Lead.deleted_at.is_(None),
        )
        if from_date:
            lead_q = lead_q.where(Lead.created_at >= ensure_utc(from_date))
        if to_date:
            lead_q = lead_q.where(Lead.created_at <= ensure_utc(to_date))

        res = await self.db.execute(lead_q)
        leads = res.scalars().all()
        if not leads:
            return []

        sources_map: Dict[str, List[Lead]] = {}
        for l in leads:
            src = l.source or "نامشخص"
            sources_map.setdefault(src, []).append(l)

        results: List[LeadSourceMetric] = []
        for src, l_list in sources_map.items():
            t_leads = len(l_list)
            conv_leads = sum(1 for l in l_list if l.status == LeadStatus.CONVERTED or getattr(l, "customer_id", None) is not None)
            conv_pct = round((conv_leads / t_leads) * 100.0, 1) if t_leads > 0 else 0.0
            results.append(
                LeadSourceMetric(
                    source=src,
                    total_leads=t_leads,
                    converted_leads=conv_leads,
                    conversion_rate_percentage=conv_pct,
                )
            )

        results.sort(key=lambda x: x.total_leads, reverse=True)
        return results

    async def get_admin_executive_metrics(self) -> AdminExecutiveResponse:
        now = ensure_utc(datetime.now(timezone.utc))
        jy, current_jm, _ = gregorian_to_jalali(now.year, now.month, now.day)

        start_gy, start_gm, start_gd = jalali_to_gregorian(jy, 1, 1)
        start_of_year = datetime(start_gy, start_gm, start_gd, 0, 0, 0, tzinfo=timezone.utc)

        won_deals_res = await self.db.execute(
            select(Deal).where(
                Deal.status == DealStatus.WON,
                Deal.deleted_at.is_(None),
                Deal.created_at >= start_of_year,
            )
        )
        won_deals_ytd = won_deals_res.scalars().all()
        total_won_revenue_ytd = sum(float(d.value or 0) for d in won_deals_ytd)

        open_deals_res = await self.db.execute(
            select(Deal).where(
                Deal.status == DealStatus.OPEN,
                Deal.deleted_at.is_(None),
            )
        )
        open_deals = open_deals_res.scalars().all()
        total_open_pipeline_value = sum(float(d.value or 0) for d in open_deals)

        seven_days_ago = now - timedelta(days=7)
        act_res = await self.db.execute(
            select(Activity).where(
                Activity.deleted_at.is_(None),
                Activity.created_at >= seven_days_ago,
            )
        )
        recent_acts = act_res.scalars().all()

        user_actions: Dict[uuid.UUID, int] = {}
        user_last_active: Dict[uuid.UUID, datetime] = {}
        for a in recent_acts:
            if a.assigned_to_id:
                user_actions[a.assigned_to_id] = user_actions.get(a.assigned_to_id, 0) + 1
                act_time = ensure_utc(a.updated_at or a.created_at)
                if a.assigned_to_id not in user_last_active or act_time > user_last_active[a.assigned_to_id]:
                    user_last_active[a.assigned_to_id] = act_time

        active_users_7d_count = len(user_actions)

        total_open_deals_count = len(open_deals)
        rotten_open_deals_count = 0
        for d in open_deals:
            last_act = ensure_utc(d.last_activity_at or d.created_at)
            if (now - last_act).days > 7:
                rotten_open_deals_count += 1

        rotting_ratio = (
            (rotten_open_deals_count / total_open_deals_count) * 100.0
            if total_open_deals_count > 0
            else 0.0
        )

        if active_users_7d_count == 0 or rotting_ratio > 30.0:
            health_status = "critical"
        elif 15.0 <= rotting_ratio <= 30.0:
            health_status = "warning"
        else:
            health_status = "healthy"

        monthly_trends: List[MonthlyTrendMetric] = []
        cumulative_rev = 0.0
        for m in range(1, current_jm + 1):
            m_days = 31 if m <= 6 else (30 if m <= 11 else 29)
            if jdatetime is not None and m == 12:
                try:
                    m_days = 30 if jdatetime.date(jy, 1, 1).isleap() else 29
                except Exception:
                    pass
            m_start_gy, m_start_gm, m_start_gd = jalali_to_gregorian(jy, m, 1)
            m_end_gy, m_end_gm, m_end_gd = jalali_to_gregorian(jy, m, m_days)
            m_start = datetime(m_start_gy, m_start_gm, m_start_gd, 0, 0, 0, tzinfo=timezone.utc)
            m_end = datetime(m_end_gy, m_end_gm, m_end_gd, 23, 59, 59, 999999, tzinfo=timezone.utc)

            m_deals = [d for d in won_deals_ytd if m_start <= ensure_utc(d.created_at) <= m_end]
            m_rev = sum(float(d.value or 0) for d in m_deals)
            cumulative_rev += m_rev
            month_name = JALALI_MONTH_NAMES.get(m, f"ماه {m}")
            year_month = f"{jy}-{m:02d}"

            monthly_trends.append(
                MonthlyTrendMetric(
                    month_name=month_name,
                    year_month=year_month,
                    revenue=m_rev,
                    cumulative_revenue=cumulative_rev,
                    deals_count=len(m_deals),
                )
            )

        user_res = await self.db.execute(
            select(User).where(User.id.in_(list(user_actions.keys())))
        ) if user_actions else None
        active_user_objs = user_res.scalars().all() if user_res else []
        active_user_dict = {u.id: u for u in active_user_objs}

        user_adoption: List[UserAdoptionMetric] = []
        for uid, count in sorted(user_actions.items(), key=lambda item: item[1], reverse=True):
            u = active_user_dict.get(uid)
            if u:
                user_adoption.append(
                    UserAdoptionMetric(
                        user_id=u.id,
                        full_name=u.full_name,
                        role=u.role.value if hasattr(u.role, "value") else str(u.role),
                        actions_count_7d=count,
                        last_active_at=user_last_active.get(uid),
                    )
                )

        return AdminExecutiveResponse(
            total_won_revenue_ytd=total_won_revenue_ytd,
            total_open_pipeline_value=total_open_pipeline_value,
            active_users_7d_count=active_users_7d_count,
            system_health_status=health_status,
            monthly_trends=monthly_trends,
            user_adoption=user_adoption,
        )
