"""Unit tests for duplicate phone 409 Conflict standardization in Customer and Lead services (User Story 2, T024)."""
import uuid
import pytest
from fastapi import HTTPException

from app.models.customer import Customer
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole
from app.schemas.customer import CustomerCreate, CustomerUpdate
from app.schemas.lead import LeadCreate
from app.services.customer_service import CustomerService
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
async def test_create_customer_duplicate_phone_409():
    """T024: Creating a customer with an existing active phone raises 409 Conflict."""
    agent = _make_user(UserRole.SALES_AGENT)
    existing_customer = Customer(
        id=uuid.uuid4(),
        name="مشتری قدیم",
        phone="09123456789",
        owner_id=agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return existing_customer
            return MockRes()

    svc = CustomerService(MockDB())
    payload = CustomerCreate(
        name="مشتری جدید",
        phone="09123456789",
    )

    with pytest.raises(HTTPException) as exc:
        await svc.create_customer(payload, current_user=agent)

    assert exc.value.status_code == 409
    assert "از قبل در سامانه ثبت شده است" in exc.value.detail


@pytest.mark.asyncio
async def test_update_customer_duplicate_phone_409():
    """T024: Updating a customer's phone to another active customer's phone raises 409 Conflict."""
    agent = _make_user(UserRole.SALES_AGENT)
    customer_to_update = Customer(
        id=uuid.uuid4(),
        name="مشتری اول",
        phone="09121111111",
        owner_id=agent.id,
    )
    conflicting_customer = Customer(
        id=uuid.uuid4(),
        name="مشتری دوم",
        phone="09122222222",
        owner_id=agent.id,
    )

    class MockDB:
        def __init__(self):
            self.first_call = True

        async def execute(self, q):
            class MockRes:
                def __init__(self, is_first):
                    self.is_first = is_first
                def scalar_one_or_none(self):
                    if self.is_first:
                        return customer_to_update
                    return conflicting_customer
            res = MockRes(self.first_call)
            self.first_call = False
            return res

    svc = CustomerService(MockDB())
    payload = CustomerUpdate(phone="09122222222")

    with pytest.raises(HTTPException) as exc:
        await svc.update_customer(customer_to_update.id, payload, current_user=agent)

    assert exc.value.status_code == 409
    assert "متعلق به مشتری دیگری است" in exc.value.detail


@pytest.mark.asyncio
async def test_create_lead_duplicate_phone_of_customer_409():
    """T024: Creating a lead with a phone that belongs to an active customer raises 409 Conflict."""
    agent = _make_user(UserRole.SALES_AGENT)
    existing_customer = Customer(
        id=uuid.uuid4(),
        name="مشتری موجود",
        phone="09123333333",
        owner_id=agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return existing_customer
            return MockRes()

    svc = LeadService(MockDB())
    payload = LeadCreate(
        full_name="سرنخ جدید",
        phone="09123333333",
        source="وب‌سایت",
    )

    with pytest.raises(HTTPException) as exc:
        await svc.create_lead(payload, current_user=agent)

    assert exc.value.status_code == 409
    detail = exc.value.detail
    if isinstance(detail, dict):
        assert detail.get("code") == "PHONE_EXISTS_AS_CUSTOMER"
    else:
        assert "مشتری" in str(detail)


@pytest.mark.asyncio
async def test_create_lead_duplicate_phone_of_active_lead_409():
    """T024: Creating a lead with a phone that belongs to another active lead raises 409 Conflict."""
    agent = _make_user(UserRole.SALES_AGENT)
    existing_lead = Lead(
        id=uuid.uuid4(),
        full_name="سرنخ فعال",
        phone="09124444444",
        status=LeadStatus.NEW,
    )

    class MockDB:
        def __init__(self):
            self.step = 0

        async def execute(self, q):
            self.step += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step
                def scalar_one_or_none(self):
                    if self.step == 1:
                        # step 1: customer check -> None
                        return None
                    # step 2: active lead check -> existing_lead
                    return existing_lead
            return MockRes(self.step)

    svc = LeadService(MockDB())
    payload = LeadCreate(
        full_name="سرنخ تکراری",
        phone="09124444444",
        source="نمایشگاه",
    )

    with pytest.raises(HTTPException) as exc:
        await svc.create_lead(payload, current_user=agent)

    assert exc.value.status_code == 409
    assert "از قبل در چرخه پیگیری قرار دارد" in exc.value.detail
