"""Unit tests for Lead conversion ownership, status guards, and rejection (User Story 1, T008)."""
import uuid
from datetime import datetime, timezone
import pytest
from fastapi import HTTPException

from app.models.customer import Customer
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.schemas.lead import LeadConvertRequest, LeadRejectRequest
from app.services.lead_service import LeadService


def _make_user(role: UserRole, user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09120000001",
        full_name="کاربر تست",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_convert_lead_ownership_guard_403_for_other_agent():
    """T008: sales_agent attempting to convert another agent's lead must get 403 Forbidden."""
    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)

    lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ تست دیگران",
        phone="09121111111",
        source="وب‌سایت",
        priority=LeadPriority.MEDIUM,
        custom_fields={},
        created_at=now,
        updated_at=now,
        status=LeadStatus.NEW,
        assigned_to_id=owner_agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return lead
            return MockRes()

    svc = LeadService(MockDB())
    req = LeadConvertRequest(create_deal=False)

    with pytest.raises(HTTPException) as exc:
        await svc.convert_lead_to_customer(lead.id, req, current_user=other_agent)

    assert exc.value.status_code == 403
    assert "شما مجوز تبدیل این سرنخ را ندارید" in exc.value.detail


@pytest.mark.asyncio
async def test_convert_lead_already_converted_guard_400():
    """T008: Attempting to convert an already-converted lead must raise 400 Bad Request."""
    agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)

    lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ از قبل تبدیل شده",
        phone="09121111112",
        source="وب‌سایت",
        priority=LeadPriority.MEDIUM,
        custom_fields={},
        created_at=now,
        updated_at=now,
        status=LeadStatus.CONVERTED,
        assigned_to_id=agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return lead
            return MockRes()

    svc = LeadService(MockDB())
    req = LeadConvertRequest(create_deal=False)

    with pytest.raises(HTTPException) as exc:
        await svc.convert_lead_to_customer(lead.id, req, current_user=agent)

    assert exc.value.status_code == 400
    assert "این سرنخ قبلاً به مشتری تبدیل شده است" in exc.value.detail


@pytest.mark.asyncio
async def test_convert_lead_happy_path_for_owner_agent():
    """T008: Assigned agent can convert their own lead successfully."""
    agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)

    lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ تست خود کارشناس",
        phone="09121111113",
        source="وب‌سایت",
        priority=LeadPriority.MEDIUM,
        custom_fields={},
        created_at=now,
        updated_at=now,
        status=LeadStatus.QUALIFIED,
        assigned_to_id=agent.id,
    )

    class MockDB:
        def __init__(self):
            self.added = []

        def add(self, obj):
            self.added.append(obj)

        async def flush(self):
            pass

        async def commit(self):
            pass

        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return lead
            return MockRes()

    svc = LeadService(MockDB())
    req = LeadConvertRequest(create_deal=False)

    result = await svc.convert_lead_to_customer(lead.id, req, current_user=agent)
    assert result["status"] == "success"
    assert "customer_id" in result
    assert lead.status == LeadStatus.CONVERTED


@pytest.mark.asyncio
async def test_reject_lead_ownership_and_happy_path():
    """Verify reject_lead checks ownership for agents and updates status to LOST."""
    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)

    lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ تست رد",
        phone="09121111114",
        source="وب‌سایت",
        priority=LeadPriority.MEDIUM,
        custom_fields={},
        created_at=now,
        updated_at=now,
        status=LeadStatus.NEW,
        assigned_to_id=owner_agent.id,
    )

    class MockDB:
        def __init__(self):
            self.added = []

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return lead
                def scalar_one(self):
                    return lead
            return MockRes()

    svc = LeadService(MockDB())
    req = LeadRejectRequest(lost_reason="قیمت بالا", notes="بودجه کافی نداشت")

    # Other agent gets 403
    with pytest.raises(HTTPException) as exc:
        await svc.reject_lead(lead.id, req, current_user=other_agent)
    assert exc.value.status_code == 403

    # Owner agent succeeds
    resp = await svc.reject_lead(lead.id, req, current_user=owner_agent)
    assert lead.status == LeadStatus.LOST
    assert lead.lost_reason == "قیمت بالا"


@pytest.mark.asyncio
async def test_reject_lead_already_converted_guard_400():
    """T055: Attempting to reject an already converted lead raises 400 Bad Request."""
    owner_agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)
    lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ تبدیل‌شده",
        phone="09121111115",
        source="وب‌سایت",
        priority=LeadPriority.MEDIUM,
        custom_fields={},
        created_at=now,
        updated_at=now,
        status=LeadStatus.CONVERTED,
        assigned_to_id=owner_agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return lead
            return MockRes()

    svc = LeadService(MockDB())
    req = LeadRejectRequest(lost_reason="انصراف", notes="تغییر تصمیم")

    with pytest.raises(HTTPException) as exc:
        await svc.reject_lead(lead.id, req, current_user=owner_agent)

    assert exc.value.status_code == 400
    assert "امکان رد سرنخ تبدیل‌شده وجود ندارد" in exc.value.detail
