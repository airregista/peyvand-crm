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


@pytest.mark.asyncio
async def test_export_customers_streaming_and_bom():
    """T038 / T041: Streaming export customers CSV includes UTF-8 BOM and sanitized rows."""
    from datetime import datetime, timezone
    from app.api.customers import export_customers_csv
    from app.models.customer import Customer, Company
    from app.models.user import User, UserRole

    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    mock_company = Company(id=uuid.uuid4(), name="سازمان نمونه", owner_id=manager.id)
    now = datetime.now(timezone.utc)
    mock_cust = Customer(
        id=uuid.uuid4(),
        name="+cmd|' /C calc'!A0",
        phone="09129998877",
        email="cust@test.ir",
        source="معرفی دوستان",
        owner_id=manager.id,
        created_at=now,
        company=mock_company,
        owner=manager,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalars(self):
                    return type("MockScalars", (), {"all": lambda self: [mock_cust]})()
            return MockRes()

    response = await export_customers_csv(
        db=MockDB(),
        current_user=manager,
    )

    content_chunks = []
    async for chunk in response.body_iterator:
        content_chunks.append(chunk)

    full_content = "".join(content_chunks)
    assert full_content.startswith("\ufeff")  # UTF-8 BOM
    assert "'+cmd|' /C calc'!A0" in full_content  # Sanitized formula prefix (+)
    assert "09129998877" in full_content
    assert response.headers["content-disposition"] == 'attachment; filename="peyvand_customers.csv"'


@pytest.mark.asyncio
async def test_delete_customer_timeline_rbac_and_system_guard():
    """T045 / FR-043: DELETE /customers/{id}/timeline/{tl_id} blocks system types (400) and non-author agents (403)."""
    from app.api.customers import delete_timeline_interaction
    from app.models.customer import CustomerTimeline

    manager = _make_user(UserRole.SALES_MANAGER)
    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    cust = Customer(id=uuid.uuid4(), name="مشتری نمونه", phone="09121112233", owner_id=owner_agent.id)

    class MockDB:
        def __init__(self, tl):
            self.tl = tl
            self.deleted = []
            self.step = 0

        async def execute(self, q):
            self.step += 1
            if self.step == 1:
                return type("MockRes", (), {"scalar_one_or_none": lambda s: cust})()
            tl = self.tl
            return type("MockRes", (), {"scalar_one_or_none": lambda s: tl})()

        async def delete(self, obj):
            self.deleted.append(obj)

        async def commit(self):
            pass

    for sys_type in ("stage", "system", "audit", "conversion"):
        tl = CustomerTimeline(
            id=uuid.uuid4(),
            customer_id=cust.id,
            type=sys_type,
            title="رویداد سیستمی",
            detail="تغییر مرحله",
            author_id=manager.id,
        )
        with pytest.raises(HTTPException) as exc:
            await delete_timeline_interaction(
                customer_id=cust.id,
                timeline_id=tl.id,
                current_user=manager,
                service=CustomerService(MockDB(tl)),
            )
        assert exc.value.status_code == 400
        assert "سیستمی" in exc.value.detail

    # Agent cannot delete another author's manual event on their customer -> 403
    mgr_note = CustomerTimeline(
        id=uuid.uuid4(),
        customer_id=cust.id,
        type="note",
        title="یادداشت مدیر",
        detail="متن",
        author_id=manager.id,
    )
    with pytest.raises(HTTPException) as exc_403:
        await delete_timeline_interaction(
            customer_id=cust.id,
            timeline_id=mgr_note.id,
            current_user=owner_agent,
            service=CustomerService(MockDB(mgr_note)),
        )
    assert exc_403.value.status_code == 403

    # Other agent cannot access customer -> 403
    with pytest.raises(HTTPException) as exc_other:
        await delete_timeline_interaction(
            customer_id=cust.id,
            timeline_id=mgr_note.id,
            current_user=other_agent,
            service=CustomerService(MockDB(mgr_note)),
        )
    assert exc_other.value.status_code == 403

    # Manager can delete any manual note; agent can delete own manual note
    agent_note = CustomerTimeline(
        id=uuid.uuid4(),
        customer_id=cust.id,
        type="call",
        title="تماس",
        detail="جزئیات",
        author_id=owner_agent.id,
    )
    db_agent = MockDB(agent_note)
    res = await delete_timeline_interaction(
        customer_id=cust.id,
        timeline_id=agent_note.id,
        current_user=owner_agent,
        service=CustomerService(db_agent),
    )
    assert db_agent.deleted == [agent_note]
    assert "حذف شد" in res["message"]

