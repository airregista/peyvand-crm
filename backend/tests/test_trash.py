"""Tests for Trash restoration and partial-unique collision prevention (User Story 2, T014-T016)."""
import uuid as uuid_mod
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.api.trash import list_trash_items, purge_trash_item, restore_trash_item
from app.models.campaign import Campaign, CampaignChannel, CampaignStatus
from app.models.customer import Customer
from app.models.deal import Deal
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.services.trash_service import TrashService


# -----------------------------------------------------------------------------
# Unit Tests (Fast, Isolated, Mock DB)
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_restore_lead_phone_collision_raises_409_unit():
    """T014: Verifies restore_trash_item for lead catches IntegrityError and raises 409."""
    db = AsyncMock()
    lead_id = uuid_mod.uuid4()
    mock_lead = Lead(
        id=lead_id,
        full_name="سرنخ تست",
        phone="09123334455",
        status=LeadStatus.NEW,
        deleted_at=datetime.now(timezone.utc),
    )

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_lead
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock(side_effect=IntegrityError("statement", {}, Exception("ix_leads_phone_active")))
    db.rollback = AsyncMock()

    manager = User(
        id=uuid_mod.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )

    with pytest.raises(HTTPException) as exc_info:
        await restore_trash_item(
            entity_type="lead",
            item_id=lead_id,
            db=db,
            current_user=manager,
        )

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail == "این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است"
    assert db.rollback.called


@pytest.mark.asyncio
async def test_restore_customer_phone_collision_raises_409_unit():
    """T015: Verifies restore_trash_item for customer catches IntegrityError and raises 409."""
    db = AsyncMock()
    customer_id = uuid_mod.uuid4()
    mock_cust = Customer(
        id=customer_id,
        name="مشتری تست",
        phone="09127778899",
        deleted_at=datetime.now(timezone.utc),
    )

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_cust
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock(side_effect=IntegrityError("statement", {}, Exception("ix_customers_phone_active")))
    db.rollback = AsyncMock()

    manager = User(
        id=uuid_mod.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )

    with pytest.raises(HTTPException) as exc_info:
        await restore_trash_item(
            entity_type="customer",
            item_id=customer_id,
            db=db,
            current_user=manager,
        )

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail == "این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است"
    assert db.rollback.called


@pytest.mark.asyncio
async def test_restore_trash_success_unit():
    """Verifies successful restoration un-sets deleted_at and commits."""
    db = AsyncMock()
    deal_id = uuid_mod.uuid4()
    mock_deal = Deal(
        id=deal_id,
        title="معامله تست",
        deleted_at=datetime.now(timezone.utc),
    )

    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock()

    manager = User(
        id=uuid_mod.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )

    res = await restore_trash_item(
        entity_type="deal",
        item_id=deal_id,
        db=db,
        current_user=manager,
    )

    assert res["status"] == "success"
    assert mock_deal.deleted_at is None
    assert db.commit.called


# -----------------------------------------------------------------------------
# Integration Tests (PostgreSQL Database Required)
# -----------------------------------------------------------------------------

@pytest.mark.db
@pytest.mark.asyncio
async def test_restore_customer_phone_collision_returns_409(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Integration: Restoring customer with colliding active phone returns 409."""
    from tests.conftest import unique_digits

    phone_num = "0912" + unique_digits(7)
    manager = seeded_users["manager"]

    # 1. Create first customer and soft-delete it
    cust1 = Customer(
        name="مشتری اولیه " + phone_num,
        phone=phone_num,
        owner_id=manager.id,
        deleted_at=datetime.now(timezone.utc),
    )
    db_session_commit.add(cust1)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust1)
    cleanup(cust1)

    # 2. Create second active customer with same phone number
    cust2 = Customer(
        name="مشتری جدید فعال " + phone_num,
        phone=phone_num,
        owner_id=manager.id,
        deleted_at=None,
    )
    db_session_commit.add(cust2)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust2)
    cleanup(cust2)

    # 3. Attempt to restore cust1 from trash -> expect 409 Conflict
    res = await client.post(
        f"/api/v1/trash/customer/{cust1.id}/restore",
        headers=manager_headers,
    )
    assert res.status_code == 409
    assert res.json()["detail"] == "این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است"

    # Verify cust1 remains deleted
    await db_session_commit.refresh(cust1)
    assert cust1.deleted_at is not None


@pytest.mark.db
@pytest.mark.asyncio
async def test_restore_lead_phone_collision_returns_409(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Integration: Restoring lead with colliding active phone returns 409."""
    from tests.conftest import unique_digits

    phone_num = "0935" + unique_digits(7)
    manager = seeded_users["manager"]

    # 1. Create first lead and soft-delete it
    lead1 = Lead(
        full_name="سرنخ اول " + phone_num,
        phone=phone_num,
        assigned_to_id=manager.id,
        priority=LeadPriority.MEDIUM,
        deleted_at=datetime.now(timezone.utc),
    )
    db_session_commit.add(lead1)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead1)
    cleanup(lead1)

    # 2. Create second active lead with same phone
    lead2 = Lead(
        full_name="سرنخ دوم " + phone_num,
        phone=phone_num,
        assigned_to_id=manager.id,
        priority=LeadPriority.MEDIUM,
        deleted_at=None,
    )
    db_session_commit.add(lead2)
    await db_session_commit.commit()
    await db_session_commit.refresh(lead2)
    cleanup(lead2)

    # 3. Attempt restore -> expect 409 Conflict
    res = await client.post(
        f"/api/v1/trash/lead/{lead1.id}/restore",
        headers=manager_headers,
    )
    assert res.status_code == 409
    assert res.json()["detail"] == "این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است"

    # Verify lead1 remains deleted
    await db_session_commit.refresh(lead1)
    assert lead1.deleted_at is not None


# -----------------------------------------------------------------------------
# Spec 020: Campaign Trash, Full-DB Counts, days_remaining, and Purge FK Guard
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_list_trash_returns_full_db_counts_and_campaign_items():
    """T013 / T020: list_trash computes full-DB counts across all 5 entity types regardless of page_size."""
    manager = User(
        id=uuid_mod.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    now = datetime.now(timezone.utc)
    camp = Campaign(
        id=uuid_mod.uuid4(),
        title="کمپین حذف‌شده",
        channel=CampaignChannel.EMAIL,
        template_content="متن",
        status=CampaignStatus.COMPLETED,
        author_id=manager.id,
        deleted_at=now - timedelta(days=6),
    )

    # 5 count queries (customer=12, lead=8, deal=10, company=7, campaign=5) + 1 campaign slice query
    count_values = iter([12, 8, 10, 7, 5])

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar(inner_self):
                    return next(count_values)

                def scalars(inner_self):
                    class MockScalars:
                        def all(s):
                            return [camp]
                    return MockScalars()
            return MockRes()

    res = await list_trash_items(page=1, page_size=1, entity_type="campaign", db=MockDB(), current_user=manager)
    assert res["total"] == 5
    assert res["total_pages"] == 5
    assert res["counts"] == {
        "all": 42,
        "deal": 10,
        "customer": 12,
        "lead": 8,
        "company": 7,
        "campaign": 5,
    }
    assert len(res["items"]) == 1
    assert res["items"][0]["entity_type"] == "campaign"
    assert res["items"][0]["title"] == "کمپین حذف‌شده"
    assert "ایمیل" in res["items"][0]["detail"]
    assert res["items"][0]["days_remaining"] == 24


@pytest.mark.asyncio
async def test_trash_days_remaining_30_day_utc_calculation():
    """T024a / T036: days_remaining handles aware, naive, recent, and expired (>30d) deleted_at timestamps."""
    now = datetime.now(timezone.utc)
    d_today = Deal(id=uuid_mod.uuid4(), title="امروز", deleted_at=now)
    d_6d_aware = Deal(id=uuid_mod.uuid4(), title="۶ روز پیش", deleted_at=now - timedelta(days=6))
    d_6d_naive = Deal(id=uuid_mod.uuid4(), title="۶ روز پیش naive", deleted_at=(now - timedelta(days=6)).replace(tzinfo=None))
    d_45d = Deal(id=uuid_mod.uuid4(), title="۴۵ روز پیش", deleted_at=now - timedelta(days=45))

    count_values = iter([0, 0, 4, 0, 0])

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar(inner_self):
                    return next(count_values)

                def scalars(inner_self):
                    class MockScalars:
                        def all(s):
                            return [d_today, d_6d_aware, d_6d_naive, d_45d]
                    return MockScalars()
            return MockRes()

    svc = TrashService(MockDB())
    res = await svc.list_trash(page=1, page_size=50, entity_type="deal")
    days_by_title = {item["title"]: item["days_remaining"] for item in res["items"]}

    assert days_by_title["امروز"] == 30
    assert days_by_title["۶ روز پیش"] == 24
    assert days_by_title["۶ روز پیش naive"] == 24
    assert days_by_title["۴۵ روز پیش"] == 0


@pytest.mark.asyncio
async def test_restore_and_purge_campaign_and_fk_integrity_guard():
    """T020: Campaign restore/purge works and IntegrityError on purge raises Persian 409."""
    admin = User(
        id=uuid_mod.uuid4(),
        phone="09120000001",
        full_name="ادمین",
        role=UserRole.ADMIN,
    )
    camp = Campaign(
        id=uuid_mod.uuid4(),
        title="کمپین بازیابی",
        channel=CampaignChannel.SMS,
        template_content="متن",
        status=CampaignStatus.FAILED,
        author_id=admin.id,
        deleted_at=datetime.now(timezone.utc),
    )

    db = AsyncMock()
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = camp
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock()
    db.delete = AsyncMock()
    db.rollback = AsyncMock()

    restore_res = await restore_trash_item("campaign", camp.id, db=db, current_user=admin)
    assert restore_res["status"] == "success"
    assert camp.deleted_at is None

    # Purge succeeds
    await purge_trash_item("campaign", camp.id, db=db, current_user=admin)
    assert db.delete.called

    # Purge FK IntegrityError -> 409 Persian detail
    db.commit = AsyncMock(side_effect=IntegrityError("DELETE", {}, Exception("fk violation")))
    with pytest.raises(HTTPException) as exc:
        await purge_trash_item("campaign", camp.id, db=db, current_user=admin)
    assert exc.value.status_code == 409
    assert "حذف دائمی ممکن نیست" in exc.value.detail
    assert db.rollback.called
