"""Real ReportingService.get_agent_leaderboard + rotten-deals cap
(replaces remaining mirrors from test_query_optimizations.py, plan 010 Step 9)."""
import uuid as uuid_mod
from datetime import datetime, timedelta, timezone

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_leaderboard_orders_by_won_revenue(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Real get_agent_leaderboard: agent1 with higher won revenue ranks first;
    fields match the API contract."""
    from sqlalchemy import select

    from app.models.customer import Customer
    from app.models.deal import Deal
    from app.services.reporting_service import ReportingService

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری لیدربورد " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.flush()

    now = datetime.now(timezone.utc)
    deals = [
        Deal(  # agent1: 1 won @ 50M, 1 lost @ 10M → win rate 50%
            title="برد کارشناس یک",
            customer_id=cust.id,
            owner_id=seeded_users["agent1"].id,
            value=50_000_000.0,
            status="won",
            last_activity_at=now,
        ),
        Deal(
            title="باخت کارشناس یک",
            customer_id=cust.id,
            owner_id=seeded_users["agent1"].id,
            value=10_000_000.0,
            status="lost",
            last_activity_at=now,
        ),
        Deal(  # agent2: 1 won @ 20M
            title="برد کارشناس دو",
            customer_id=cust.id,
            owner_id=seeded_users["agent2"].id,
            value=20_000_000.0,
            status="won",
            last_activity_at=now,
        ),
    ]
    db_session_commit.add_all(deals)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    for d in deals:
        await db_session_commit.refresh(d)
    cleanup(cust, *deals)

    board = await ReportingService(db_session_commit).get_agent_leaderboard()
    mine = [row for row in board if row["agent_id"] in {
        str(seeded_users["agent1"].id), str(seeded_users["agent2"].id)
    }]
    assert len(mine) == 2

    a1 = next(r for r in mine if r["agent_id"] == str(seeded_users["agent1"].id))
    a2 = next(r for r in mine if r["agent_id"] == str(seeded_users["agent2"].id))
    assert a1["won_revenue"] == 50_000_000.0
    assert a1["won_deals_count"] == 1
    assert a1["win_rate_percentage"] == 50.0
    assert a2["won_revenue"] == 20_000_000.0
    # global sort by won_revenue desc: agent1 above agent2
    ids = [r["agent_id"] for r in board]
    assert ids.index(a1["agent_id"]) < ids.index(a2["agent_id"])


@pytest.mark.asyncio
async def test_reporting_rbac_manager_200_agent_403(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """T014/T029b/T034b: the six analytics endpoints return 200 for manager/admin
    and strictly 403 Forbidden for sales_agent (real HTTP, real require_role)."""
    from app.core.security import create_access_token
    from app.models.user import User

    suffix = uuid_mod.uuid4().hex[:8]
    admin = User(
        phone="0936" + suffix + "4",
        full_name="مدیر سیستم تست " + suffix,
        role="admin",
        is_active=True,
    )
    db_session_commit.add(admin)
    await db_session_commit.commit()
    await db_session_commit.refresh(admin)
    cleanup(admin)
    admin_headers = {
        "Authorization": "Bearer "
        + create_access_token(data={"sub": str(admin.id), "role": "admin"})
    }

    manager_admin_endpoints = [
        "/api/v1/reporting/funnel",
        "/api/v1/reporting/pipeline-health",
        "/api/v1/reporting/team-performance",
        "/api/v1/reporting/lost-reasons",
        "/api/v1/reporting/lead-sources",
    ]
    admin_only_endpoints = ["/api/v1/reporting/admin-executive"]

    # Manager -> 200 on manager endpoints, 403 on admin-only
    for url in manager_admin_endpoints:
        res = await client.get(url, headers=manager_headers)
        assert res.status_code == 200, f"manager {url}: {res.status_code} {res.text}"
    for url in admin_only_endpoints:
        res = await client.get(url, headers=manager_headers)
        assert res.status_code == 403, f"manager {url}: {res.status_code} {res.text}"

    # Admin -> 200 everywhere
    for url in manager_admin_endpoints + admin_only_endpoints:
        res = await client.get(url, headers=admin_headers)
        assert res.status_code == 200, f"admin {url}: {res.status_code} {res.text}"

    # Sales agent -> 403 everywhere
    agent_token = create_access_token(
        data={"sub": str(seeded_users["agent1"].id), "role": "sales_agent"}
    )
    agent_headers = {"Authorization": f"Bearer {agent_token}"}
    for url in manager_admin_endpoints + admin_only_endpoints:
        res = await client.get(url, headers=agent_headers)
        assert res.status_code == 403, f"agent {url}: {res.status_code} {res.text}"
        assert "مجوز" in res.json()["detail"]


@pytest.mark.asyncio
async def test_rotten_deals_capped_at_five(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Real /notifications/poll endpoint: at most 5 rotten deals surface even when
    more candidates exist (cap lives in notifications.py:82)."""
    from sqlalchemy import func, select

    from app.models.customer import Customer
    from app.models.deal import Deal, PipelineStage
    from app.services.deal_service import ensure_utc

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری فاسد " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.flush()

    # first existing stage (dev DB default pipeline has 4 stages, rotten_days=7)
    stage_id = (
        await db_session_commit.execute(select(PipelineStage.id).limit(1))
    ).scalar_one()

    oldest_activity = (
        await db_session_commit.execute(
            select(func.min(Deal.last_activity_at)).where(
                Deal.deleted_at.is_(None), Deal.status == "open"
            )
        )
    ).scalar_one_or_none()
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)
    stale = (
        min(thirty_days_ago, ensure_utc(oldest_activity) - timedelta(days=1))
        if oldest_activity
        else thirty_days_ago
    )
    deals = [
        Deal(
            title=f"معامله فاسد {suffix} {i}",
            customer_id=cust.id,
            owner_id=seeded_users["agent1"].id,
            stage_id=stage_id,
            value=1000.0,
            status="open",
            last_activity_at=stale,
        )
        for i in range(8)  # 8 rotten candidates → only 5 may surface
    ]
    db_session_commit.add_all(deals)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    for d in deals:
        await db_session_commit.refresh(d)
    cleanup(cust, *deals)

    res = await client.get("/api/v1/notifications/poll", headers=manager_headers)
    assert res.status_code == 200, res.text
    rotten = res.json()["rotten_deals"]
    assert len(rotten) <= 5
    seeded_titles = {f"معامله فاسد {suffix} {i}" for i in range(8)}
    surfaced = {r["title"] for r in rotten}
    assert len(surfaced & seeded_titles) == 5
