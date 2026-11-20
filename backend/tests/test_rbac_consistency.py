"""RBAC consistency regression tests (audit SEC-05/10)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.ai.tools import get_kpi_tool
from app.models.user import User, UserRole


def _user(role: UserRole) -> User:
    u = User(full_name="t", phone="09360000000", role=role, is_active=True)
    u.id = uuid_mod.uuid4()
    return u


@pytest.mark.asyncio
async def test_kpi_tool_denies_agent():
    svc_db = AsyncMock()
    agent = _user(UserRole.SALES_AGENT)
    out = await get_kpi_tool(svc_db, agent)
    assert out["won_revenue"] is None          # no numbers for agents
    assert out["pipeline_value"] is None
    svc_db.execute.assert_not_called()          # no aggregate query ran


@pytest.mark.asyncio
async def test_kpi_tool_allows_manager():
    svc_db = AsyncMock()
    res = MagicMock()
    res.scalar.return_value = 1000
    svc_db.execute.return_value = res
    mgr = _user(UserRole.SALES_MANAGER)
    out = await get_kpi_tool(svc_db, mgr)
    assert out["won_revenue"] == 1000.0
    assert out["pipeline_value"] == 1000.0


# --- Endpoint-level ownership-transfer denial (T028, plan 008 / SEC-10) ---

@pytest.mark.db
@pytest.mark.asyncio
async def test_agent_cannot_transfer_customer_ownership(
    client, db_session_commit, seeded_users, token_factory, cleanup
):
    """SEC-10: a sales agent PATCHing a customer they do not own is denied with 403
    before the payload is read — ownership stays with the manager."""
    from sqlalchemy import select

    from app.models.customer import Customer

    manager = seeded_users["manager"]
    agent1 = seeded_users["agent1"]
    suffix = str(uuid_mod.uuid4().int)[:7]  # digits only → valid canonical phone
    cust = Customer(
        name="مشتری انتقال‌ناپذیر " + suffix,
        phone="0936" + suffix,
        owner_id=manager.id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    token = token_factory(agent1)
    res = await client.patch(
        f"/api/v1/customers/{cust.id}",
        json={"owner_id": str(agent1.id)},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403
    assert "مجوز" in res.json()["detail"]

    await db_session_commit.refresh(cust)
    assert cust.owner_id == manager.id


@pytest.mark.asyncio
async def test_agent_cannot_transfer_lead_assignment(
    client, db_session_commit, seeded_users, token_factory, cleanup
):
    """SEC-10: a sales agent PATCHing a lead assigned to someone else is denied with
    403 — the lead stays assigned to its original owner."""
    from app.models.lead import Lead, LeadStatus

    agent1 = seeded_users["agent1"]
    agent2 = seeded_users["agent2"]
    suffix = str(uuid_mod.uuid4().int)[:7]  # digits only → valid canonical phone
    lead = Lead(
        full_name="سرنخ انتقال‌ناپذیر " + suffix,
        phone="0936" + suffix,
        status=LeadStatus.NEW,
        assigned_to_id=agent2.id,
    )
    db_session_commit.add(lead)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead)
    cleanup(lead)

    token = token_factory(agent1)
    res = await client.patch(
        f"/api/v1/leads/{lead.id}",
        json={"assigned_to_id": str(agent1.id)},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 403
    assert "مجوز" in res.json()["detail"]

    await db_session_commit.refresh(lead)
    assert lead.assigned_to_id == agent2.id


@pytest.mark.asyncio
async def test_manager_can_reassign_customer_ownership(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Contrast case: the same PATCH from the manager succeeds (plan 008 allows
    managers/admins to reassign ownership)."""
    from app.models.customer import Customer

    manager = seeded_users["manager"]
    agent1 = seeded_users["agent1"]
    suffix = str(uuid_mod.uuid4().int)[:7]  # digits only → valid canonical phone
    cust = Customer(
        name="مشتری جابه‌جاشدنی " + suffix,
        phone="0936" + suffix,
        owner_id=manager.id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.patch(
        f"/api/v1/customers/{cust.id}",
        json={"owner_id": str(agent1.id)},
        headers=manager_headers,
    )
    assert res.status_code == 200
    assert res.json()["owner_id"] == str(agent1.id)
