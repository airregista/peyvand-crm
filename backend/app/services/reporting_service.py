import uuid
from typing import Any, Dict, List
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import Activity
from app.models.customer import Customer
from app.models.deal import Deal, DealStatus
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole


class ReportingService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_manager_kpis(self) -> Dict[str, Any]:
        # 1. Total Won Revenue
        won_rev_res = await self.db.execute(
            select(func.sum(Deal.value)).where(
                Deal.status == DealStatus.WON, Deal.deleted_at.is_(None)
            )
        )
        total_won_revenue = float(won_rev_res.scalar() or 0)

        # 2. Total Open Pipeline Value
        open_rev_res = await self.db.execute(
            select(func.sum(Deal.value)).where(
                Deal.status == DealStatus.OPEN, Deal.deleted_at.is_(None)
            )
        )
        total_pipeline_value = float(open_rev_res.scalar() or 0)

        # 3. Won & Lost Deals for Win Rate
        won_deals_res = await self.db.execute(
            select(func.count(Deal.id)).where(
                Deal.status == DealStatus.WON, Deal.deleted_at.is_(None)
            )
        )
        won_count = won_deals_res.scalar() or 0

        lost_deals_res = await self.db.execute(
            select(func.count(Deal.id)).where(
                Deal.status == DealStatus.LOST, Deal.deleted_at.is_(None)
            )
        )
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

        return {
            "total_won_revenue": total_won_revenue,
            "total_pipeline_value": total_pipeline_value,
            "won_deals_count": won_count,
            "lost_deals_count": lost_count,
            "win_rate_percentage": win_rate,
            "active_leads_count": active_leads,
            "total_customers_count": total_customers,
        }

    async def get_agent_leaderboard(self) -> List[Dict[str, Any]]:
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
        deal_stats_res = await self.db.execute(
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
            .group_by(Deal.owner_id, Deal.status)
        )
        deals_by_agent = {}
        for owner_id, status, count, total in deal_stats_res.all():
            if owner_id not in deals_by_agent:
                deals_by_agent[owner_id] = {}
            deals_by_agent[owner_id][status] = (count or 0, float(total or 0))

        # Batch query 2: completed activities aggregated by assigned_to_id
        act_stats_res = await self.db.execute(
            select(
                Activity.assigned_to_id,
                func.count(Activity.id),
            )
            .where(
                Activity.assigned_to_id.in_(agent_ids),
                Activity.is_done == True,
                Activity.deleted_at.is_(None),
            )
            .group_by(Activity.assigned_to_id)
        )
        act_by_agent = dict(act_stats_res.all())

        leaderboard = []
        for agent in agents:
            agent_deals = deals_by_agent.get(agent.id, {})
            won_cnt, won_rev = agent_deals.get(DealStatus.WON, (0, 0.0))
            lost_cnt, _ = agent_deals.get(DealStatus.LOST, (0, 0.0))
            closed = won_cnt + lost_cnt
            win_pct = round((won_cnt / closed * 100), 1) if closed > 0 else 0.0
            completed_act = act_by_agent.get(agent.id, 0)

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
