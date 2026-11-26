"""Unit and regression tests for extracted service layers (User Story 8, T043-T046)."""
import uuid as uuid_mod
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.models.activity import Activity, ActivityType
from app.models.customer import Company, Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.activity import ActivityCreate, ActivityUpdate
from app.services.activity_service import ActivityService
from app.services.reporting_service import gregorian_to_jalali, jalali_to_gregorian
from app.services.trash_service import TrashService, _slice_windows


# -----------------------------------------------------------------------------
# ActivityService Tests (T043, T046)
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_activity_service_create_and_link_validation():
    db = AsyncMock()
    user_id = uuid_mod.uuid4()
    agent = User(id=user_id, phone="09120000003", full_name="کارشناس", role=UserRole.SALES_AGENT)

    # Mock customer lookup
    cust_id = uuid_mod.uuid4()
    mock_cust = Customer(id=cust_id, name="مشتری تست", phone="09121111111", owner_id=user_id)
    res_cust = MagicMock()
    res_cust.scalar_one_or_none.return_value = mock_cust

    # Mock activity reload
    act_id = uuid_mod.uuid4()
    now = datetime.now(timezone.utc)
    mock_act = Activity(
        id=act_id,
        title="جلسه معارفه",
        type=ActivityType.MEETING,
        assigned_to_id=user_id,
        customer_id=cust_id,
        is_done=False,
        due_date=now,
        created_at=now,
        updated_at=now,
    )
    res_act = MagicMock()
    res_act.scalar_one.return_value = mock_act

    db.execute = AsyncMock(side_effect=[res_cust, res_act])
    db.commit = AsyncMock()
    db.refresh = AsyncMock()

    service = ActivityService(db)
    payload = ActivityCreate(
        title="جلسه معارفه",
        type=ActivityType.MEETING,
        customer_id=cust_id,
        due_date=datetime.now(timezone.utc),
    )

    with patch("app.services.reporting_service.publish_reporting_event", new=AsyncMock()), \
         patch("app.services.automation_service.AutomationEngine.execute_event", new=AsyncMock()):
        result = await service.create_activity(payload, current_user=agent)

    assert result.title == "جلسه معارفه"
    assert result.type == ActivityType.MEETING
    assert db.commit.called


@pytest.mark.asyncio
async def test_activity_service_link_validation_forbidden_for_other_owner():
    db = AsyncMock()
    agent_id = uuid_mod.uuid4()
    other_id = uuid_mod.uuid4()
    agent = User(id=agent_id, phone="09120000003", full_name="کارشناس", role=UserRole.SALES_AGENT)

    mock_cust = Customer(id=uuid_mod.uuid4(), name="مشتری دیگر", phone="09121111111", owner_id=other_id)
    res_cust = MagicMock()
    res_cust.scalar_one_or_none.return_value = mock_cust
    db.execute = AsyncMock(return_value=res_cust)

    service = ActivityService(db)
    payload = ActivityCreate(
        title="تلفن پیگیری",
        type=ActivityType.CALL,
        customer_id=mock_cust.id,
        due_date=datetime.now(timezone.utc),
    )

    with pytest.raises(HTTPException) as exc_info:
        await service.create_activity(payload, current_user=agent)
    assert exc_info.value.status_code == 403


@pytest.mark.asyncio
async def test_activity_service_update_forbidden_for_non_owner():
    db = AsyncMock()
    agent_id = uuid_mod.uuid4()
    other_agent_id = uuid_mod.uuid4()
    agent = User(id=agent_id, phone="09120000003", full_name="کارشناس", role=UserRole.SALES_AGENT)

    act_id = uuid_mod.uuid4()
    mock_act = Activity(id=act_id, title="کار دیگری", type=ActivityType.TASK, assigned_to_id=other_agent_id)
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_act
    db.execute = AsyncMock(return_value=res_mock)

    service = ActivityService(db)
    payload = ActivityUpdate(is_done=True)

    with pytest.raises(HTTPException) as exc_info:
        await service.update_activity(act_id, payload, current_user=agent)
    assert exc_info.value.status_code == 403


@pytest.mark.asyncio
async def test_activity_service_delete_soft_delete():
    db = AsyncMock()
    user_id = uuid_mod.uuid4()
    agent = User(id=user_id, phone="09120000003", full_name="کارشناس", role=UserRole.SALES_AGENT)

    act_id = uuid_mod.uuid4()
    mock_act = Activity(id=act_id, title="تسک من", type=ActivityType.TASK, assigned_to_id=user_id, deleted_at=None)
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_act
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock()

    service = ActivityService(db)
    with patch("app.services.reporting_service.publish_reporting_event", new=AsyncMock()):
        await service.delete_activity(act_id, current_user=agent)

    assert mock_act.deleted_at is not None
    assert db.commit.called


# -----------------------------------------------------------------------------
# TrashService Tests (T044, T046)
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_trash_service_restore_integrity_error_raises_409():
    db = AsyncMock()
    lead_id = uuid_mod.uuid4()
    mock_lead = Lead(
        id=lead_id,
        full_name="سرنخ تست",
        phone="09120000000",
        deleted_at=datetime.now(timezone.utc),
    )
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_lead
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock(side_effect=IntegrityError("stmt", {}, Exception("ix_leads_phone_active")))
    db.rollback = AsyncMock()

    manager = User(id=uuid_mod.uuid4(), phone="09120000002", full_name="مدیر فروش", role=UserRole.SALES_MANAGER)
    service = TrashService(db)

    with pytest.raises(HTTPException) as exc_info:
        await service.restore_item("lead", lead_id, current_user=manager)

    assert exc_info.value.status_code == 409
    assert exc_info.value.detail == "این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است"
    assert db.rollback.called


@pytest.mark.asyncio
async def test_trash_service_purge_customer_with_active_deals_blocked():
    db = AsyncMock()
    cust_id = uuid_mod.uuid4()
    mock_cust = Customer(id=cust_id, name="مشتری با معامله", phone="09120000000", deleted_at=datetime.now(timezone.utc))

    res_cust = MagicMock()
    res_cust.scalar_one_or_none.return_value = mock_cust
    res_deals = MagicMock()
    res_deals.scalar.return_value = 2

    db.execute = AsyncMock(side_effect=[res_cust, res_deals])

    admin = User(id=uuid_mod.uuid4(), phone="09120000001", full_name="مدیر کل", role=UserRole.ADMIN)
    service = TrashService(db)

    with pytest.raises(HTTPException) as exc_info:
        await service.purge_item("customer", cust_id, current_user=admin)

    assert exc_info.value.status_code == 409
    assert "۲ معامله فعال دارد" in exc_info.value.detail or "2 معامله فعال دارد" in exc_info.value.detail


@pytest.mark.asyncio
async def test_trash_service_slice_windows_math():
    windows = _slice_windows(total_customers=10, total_leads=5, total_deals=3, total_companies=2, page=1, page_size=10)
    assert windows[0] == (0, 10)  # all customers take up page 1
    assert windows[1] == (0, 0)
    assert windows[2] == (0, 0)
    assert windows[3] == (0, 0)

    windows_p2 = _slice_windows(total_customers=10, total_leads=5, total_deals=3, total_companies=2, page=2, page_size=10)
    assert windows_p2[0] == (10, 0)
    assert windows_p2[1] == (0, 5)  # leads take 5
    assert windows_p2[2] == (0, 3)  # deals take 3
    assert windows_p2[3] == (0, 2)  # companies take 2


# -----------------------------------------------------------------------------
# Reporting Service Jalali Conversion Tests (T045, T046)
# -----------------------------------------------------------------------------

def test_jalali_gregorian_roundtrip():
    # Test Nowruz (Farvardin 1, 1403 = March 20, 2024)
    jy, jm, jd = gregorian_to_jalali(2024, 3, 20)
    assert jy == 1403
    assert jm == 1
    assert jd == 1

    gy, gm, gd = jalali_to_gregorian(1403, 1, 1)
    assert gy == 2024
    assert gm == 3
    assert gd == 20

    # Test Mehr 1, 1403 = September 22, 2024
    jy2, jm2, jd2 = gregorian_to_jalali(2024, 9, 22)
    assert jy2 == 1403
    assert jm2 == 7
    assert jd2 == 1

    gy2, gm2, gd2 = jalali_to_gregorian(1403, 7, 1)
    assert gy2 == 2024
    assert gm2 == 9
    assert gd2 == 22
