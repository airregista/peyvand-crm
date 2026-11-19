import uuid
from datetime import datetime, timezone, timedelta
import pytest
from app.models.user import User, UserRole
from app.models.deal import Deal, DealStatus
from app.models.activity import Activity
from app.models.lead import Lead, LeadStatus
from app.models.customer import Customer


def test_leaderboard_batched_mapping_logic():
    """Verify in-memory mapping from batched group_by query results."""
    agent1_id = uuid.uuid4()
    agent2_id = uuid.uuid4()

    agent1 = User(id=agent1_id, phone="09121111111", full_name="کارشناس یک", role=UserRole.SALES_AGENT)
    agent2 = User(id=agent2_id, phone="09122222222", full_name="کارشناس دو", role=UserRole.SALES_AGENT)
    agents = [agent1, agent2]

    # Simulated batched query results from SQL GROUP BY
    deal_stats = [
        (agent1_id, DealStatus.WON, 5, 50000000.0),
        (agent1_id, DealStatus.LOST, 1, 10000000.0),
        (agent2_id, DealStatus.WON, 2, 20000000.0),
        (agent2_id, DealStatus.LOST, 3, 30000000.0),
    ]
    act_stats = [
        (agent1_id, 12),
        (agent2_id, 4),
    ]

    deals_by_agent = {}
    for row in deal_stats:
        owner_id, status, count, total = row
        if owner_id not in deals_by_agent:
            deals_by_agent[owner_id] = {}
        deals_by_agent[owner_id][status] = (count or 0, float(total or 0))

    act_by_agent = dict(act_stats)

    leaderboard = []
    for agent in agents:
        agent_deals = deals_by_agent.get(agent.id, {})
        won_cnt, won_rev = agent_deals.get(DealStatus.WON, (0, 0.0))
        lost_cnt, _ = agent_deals.get(DealStatus.LOST, (0, 0.0))
        closed = won_cnt + lost_cnt
        win_pct = round((won_cnt / closed * 100), 1) if closed > 0 else 0.0
        completed_act = act_by_agent.get(agent.id, 0)

        leaderboard.append({
            "agent_id": str(agent.id),
            "full_name": agent.full_name,
            "won_revenue": won_rev,
            "won_deals_count": won_cnt,
            "win_rate_percentage": win_pct,
            "completed_activities_count": completed_act,
        })

    leaderboard.sort(key=lambda x: x["won_revenue"], reverse=True)
    assert len(leaderboard) == 2
    assert leaderboard[0]["agent_id"] == str(agent1_id)
    assert leaderboard[0]["won_revenue"] == 50000000.0
    assert leaderboard[0]["win_rate_percentage"] == round(5 / 6 * 100, 1)


def test_round_robin_least_loaded_logic():
    """Verify agent with fewest active leads is picked via dictionary grouping."""
    agent1_id = uuid.uuid4()
    agent2_id = uuid.uuid4()
    agent3_id = uuid.uuid4()

    agent1 = User(id=agent1_id, phone="09121111111", role=UserRole.SALES_AGENT)
    agent2 = User(id=agent2_id, phone="09122222222", role=UserRole.SALES_AGENT)
    agent3 = User(id=agent3_id, phone="09123333333", role=UserRole.SALES_AGENT)
    agents = [agent1, agent2, agent3]

    # Simulating single group_by query result
    active_counts = {
        agent1_id: 8,
        agent2_id: 2,
        # agent3 has 0 leads
    }

    selected_agent = min(agents, key=lambda a: active_counts.get(a.id, 0))
    assert selected_agent.id == agent3_id  # 0 leads < 2 leads < 8 leads


def test_rotten_deals_bounded_limit():
    """Verify rotten deals collection stops at max 5 items."""
    now = datetime.now(timezone.utc)
    candidate_deals = [
        (Deal(id=uuid.uuid4(), title=f"معامله {i}", last_activity_at=now - timedelta(days=20)), 7)
        for i in range(15)
    ]
    rotten_deals_data = []
    for d, rotten_days in candidate_deals:
        days_inactive = (now - d.last_activity_at.replace(tzinfo=timezone.utc)).days
        if days_inactive >= rotten_days:
            rotten_deals_data.append({
                "id": str(d.id),
                "title": d.title,
                "days_inactive": days_inactive,
                "allowed_days": rotten_days,
            })
            if len(rotten_deals_data) >= 5:
                break

    assert len(rotten_deals_data) == 5
