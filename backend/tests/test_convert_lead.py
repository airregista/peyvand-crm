"""Lead→deal conversion — the core CRM mutation (audit TEST-04, plan 010 Step 4).

Covers convert_lead_to_customer happy path, idempotency guard, and the real
round-robin assignment query (replaces the mirror in test_query_optimizations.py).
"""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_convert_lead_happy_path(db_session_commit, seeded_users, cleanup):
    from fastapi import HTTPException
    from sqlalchemy import select

    from app.models.customer import Customer
    from app.models.lead import Lead, LeadStatus
    from app.schemas.lead import LeadConvertRequest
    from app.services.lead_service import LeadService

    manager = seeded_users["manager"]
    suffix = uuid_mod.uuid4().hex[:8]
    lead = Lead(
        full_name="سرنخ تبدیل‌شدنی " + suffix,
        phone="0936" + suffix,
        status=LeadStatus.NEW,
        assigned_to_id=seeded_users["agent1"].id,
    )
    db_session_commit.add(lead)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead)
    cleanup(lead)

    svc = LeadService(db_session_commit)
    result = await svc.convert_lead_to_customer(
        lead.id, LeadConvertRequest(create_deal=True), manager
    )

    assert result["status"] == "success"
    assert result["deal"] is not None

    cust = await db_session_commit.get(Customer, lead.converted_customer_id)
    assert cust is not None
    assert cust.phone == lead.phone

    await db_session_commit.refresh(lead)
    assert lead.status == LeadStatus.CONVERTED
    assert lead.converted_customer_id is not None

    from app.models.deal import Deal

    deal = await db_session_commit.get(Deal, uuid_mod.UUID(result["deal"]["id"]))
    assert deal is not None
    assert deal.customer_id == cust.id
    assert deal.stage_id is not None  # lands on default pipeline's first stage

    # endpoint-created rows must go before seeded users (RESTRICT FKs on owner_id);
    # track order matters: cleanup deletes in reverse — deal before customer
    cleanup(cust, deal)


@pytest.mark.asyncio
async def test_convert_lead_idempotency_400(db_session_commit, seeded_users, cleanup):
    from fastapi import HTTPException

    from app.models.lead import Lead, LeadStatus
    from app.schemas.lead import LeadConvertRequest
    from app.services.lead_service import LeadService

    manager = seeded_users["manager"]
    suffix = uuid_mod.uuid4().hex[:8]
    lead = Lead(
        full_name="سرنخ دوباره‌تبدیل " + suffix,
        phone="0936" + suffix,
        status=LeadStatus.CONVERTED,
        converted_customer_id=None,
        assigned_to_id=seeded_users["agent1"].id,
    )
    db_session_commit.add(lead)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead)
    cleanup(lead)

    svc = LeadService(db_session_commit)
    with pytest.raises(HTTPException) as exc:
        await svc.convert_lead_to_customer(
            lead.id, LeadConvertRequest(create_deal=False), manager
        )
    assert exc.value.status_code == 400
    # production string: «این سرنخ قبلاً به مشتری تبدیل شده است.» (plan said «قبلاً تبدیل»)
    assert "قبلاً به مشتری تبدیل" in exc.value.detail


@pytest.mark.asyncio
async def test_round_robin_picks_least_loaded_agent(db_session_commit, seeded_users, cleanup):
    """Real get_next_round_robin_agent query (replaces mirror test_round_robin_least_loaded_logic).

    The dev DB may hold other agents, so the invariant checked is: the picked agent
    has the global minimum count of active leads (agent1 is seeded clearly overloaded).
    """
    from sqlalchemy import func, select

    from app.models.lead import Lead
    from app.services.lead_service import LeadService

    suffix = uuid_mod.uuid4().hex[:8]
    # agent1 gets 2 fresh active leads → clearly not the minimum
    leads = [
        Lead(
            full_name=f"سرنخ چرخشی {suffix} {i}",
            phone=f"0937{suffix}{i}",
            status="new",
            assigned_to_id=seeded_users["agent1"].id,
        )
        for i in range(2)
    ]
    db_session_commit.add_all(leads)
    await db_session_commit.commit()
    cleanup(*leads)

    picked = await LeadService(db_session_commit).get_next_round_robin_agent()
    assert picked is not None
    assert picked != seeded_users["agent1"].id

    # picked must be a globally least-loaded active agent (0 leads = absent from GROUP BY)
    counts_res = await db_session_commit.execute(
        select(Lead.assigned_to_id, func.count(Lead.id))
        .where(Lead.deleted_at.is_(None), Lead.status != "converted")
        .group_by(Lead.assigned_to_id)
    )
    counts = dict(counts_res.all())
    assert counts.get(picked, 0) <= min(counts.values(), default=0)
