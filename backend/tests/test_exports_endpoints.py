"""Real CSV export endpoints (replaces mirror suite test_exports_crash_fix.py, plan 010 Step 5)."""
import uuid as uuid_mod
from datetime import datetime, timezone

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_customers_export_bom_and_formula_name(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Formula-named customer is prefixed on export — sanitizer landed (plan 011)."""
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="=SUM(A1)" + suffix,  # formula metachar, must be neutralized
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.get("/api/v1/customers/export", headers=manager_headers)
    assert res.status_code == 200
    assert res.content.startswith(b"\xef\xbb\xbf")  # single utf-8-sig BOM
    assert not res.content.startswith(b"\xef\xbb\xbf\xef\xbb\xbf")
    assert ("'=SUM(A1)" + suffix).encode("utf-8") in res.content


@pytest.mark.asyncio
async def test_deals_export_status_label(client, db_session_commit, seeded_users, manager_headers, cleanup):
    """Deals export maps DealStatus to Persian labels (replaces lead-status mapping mirror)."""
    from app.models.customer import Customer
    from app.models.deal import Deal

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری صادرات " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.flush()  # id assigned at flush, not construction
    deal = Deal(
        title="معامله صادراتی " + suffix,
        customer_id=cust.id,
        owner_id=seeded_users["manager"].id,
        value=123456.0,
        status="open",
        last_activity_at=datetime.now(timezone.utc),
    )
    db_session_commit.add(deal)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    await db_session_commit.refresh(deal)
    cleanup(deal, cust)

    res = await client.get("/api/v1/deals/export", headers=manager_headers)
    assert res.status_code == 200
    assert res.content.startswith(b"\xef\xbb\xbf")
    assert "باز / در جریان".encode("utf-8") in res.content
    assert ("معامله صادراتی " + suffix).encode("utf-8") in res.content


@pytest.mark.asyncio
async def test_leads_export_lost_label(client, db_session_commit, seeded_users, manager_headers, cleanup):
    """Leads export includes the LOST Persian label (real endpoint, not stdlib encode)."""
    from app.models.lead import Lead

    suffix = uuid_mod.uuid4().hex[:8]
    lead = Lead(
        full_name="سرنخ ازدست‌رفته " + suffix,
        phone="0939" + suffix,
        status="lost",
        assigned_to_id=seeded_users["agent1"].id,
    )
    db_session_commit.add(lead)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead)
    cleanup(lead)

    res = await client.get("/api/v1/leads/export", headers=manager_headers)
    assert res.status_code == 200
    assert res.content.startswith(b"\xef\xbb\xbf")
    assert "رد شده / سوخته".encode("utf-8") in res.content
    assert ("سرنخ ازدست‌رفته " + suffix).encode("utf-8") in res.content


@pytest.mark.asyncio
async def test_export_blocks_sales_agent(
    client, db_session_commit, seeded_users, cleanup
):
    """Sales agent export returns 403 for both /customers/export and /leads/export (FR-046)."""
    from app.core.security import create_access_token

    token = create_access_token(data={"sub": str(seeded_users["agent1"].id), "role": "sales_agent"})
    headers = {"Authorization": f"Bearer {token}"}

    res_customers = await client.get("/api/v1/customers/export", headers=headers)
    assert res_customers.status_code == 403

    res_leads = await client.get("/api/v1/leads/export", headers=headers)
    assert res_leads.status_code == 403
