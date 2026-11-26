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


@pytest.mark.asyncio
async def test_export_leads_streaming_and_bom():
    """T037 / T041: Streaming export leads CSV includes UTF-8 BOM and sanitized rows."""
    from app.api.leads import export_leads_csv
    from app.models.lead import Lead, LeadPriority, LeadStatus
    from app.models.user import User, UserRole

    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    now = datetime.now(timezone.utc)
    mock_lead = Lead(
        id=uuid.uuid4(),
        full_name="=1+1 تزریق فرمول",
        phone="09121234567",
        email="lead@test.ir",
        company_name="شرکت پیشرو",
        source="وب‌سایت",
        priority=LeadPriority.HIGH,
        status=LeadStatus.NEW,
        created_at=now,
        assigned_to_id=manager.id,
        assigned_to=manager,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalars(self):
                    return type("MockScalars", (), {"all": lambda self: [mock_lead]})()
            return MockRes()

    response = await export_leads_csv(
        db=MockDB(),
        current_user=manager,
    )

    content_chunks = []
    async for chunk in response.body_iterator:
        content_chunks.append(chunk)

    full_content = "".join(content_chunks)
    assert full_content.startswith("\ufeff")  # UTF-8 BOM
    assert "'=1+1 تزریق فرمول" in full_content  # Formula injection sanitized
    assert "09121234567" in full_content
    assert response.headers["content-disposition"] == 'attachment; filename="peyvand_leads.csv"'


@pytest.mark.asyncio
@pytest.mark.db
async def test_export_leads_source_filter(client, db_session_commit, seeded_users, manager_headers, cleanup):
    """T063 / US7 AC1: export honors ?source exactly like the list endpoint (free-string equality)."""
    suffix = uuid.uuid4().hex[:8]
    match_lead = Lead(
        full_name="سرنخ منبع وب " + suffix,
        phone="0939" + suffix,
        source="وب‌سایت-" + suffix,
        priority=LeadPriority.MEDIUM,
        status=LeadStatus.NEW,
        assigned_to_id=seeded_users["agent1"].id,
    )
    other_lead = Lead(
        full_name="سرنخ منبع کمپین " + suffix,
        phone="0938" + suffix,
        source="کمپین-" + suffix,
        priority=LeadPriority.MEDIUM,
        status=LeadStatus.NEW,
        assigned_to_id=seeded_users["agent1"].id,
    )
    db_session_commit.add_all([match_lead, other_lead])
    await db_session_commit.commit()
    await db_session_commit.refresh(match_lead)
    await db_session_commit.refresh(other_lead)
    cleanup(match_lead, other_lead)

    res = await client.get(
        "/api/v1/leads/export",
        params={"source": "وب‌سایت-" + suffix},
        headers=manager_headers,
    )
    assert res.status_code == 200
    body = res.content.decode("utf-8-sig")
    assert ("سرنخ منبع وب " + suffix) in body
    assert ("سرنخ منبع کمپین " + suffix) not in body


@pytest.mark.asyncio
async def test_list_activities_applies_lead_customer_deal_filters():
    """T013 / FR-006: GET /activities applies lead_id, customer_id, and deal_id in WHERE."""
    from app.api.activities import list_activities

    manager = _make_user(UserRole.SALES_MANAGER)
    lead_id = uuid.uuid4()
    customer_id = uuid.uuid4()
    deal_id = uuid.uuid4()
    seen_queries: list[str] = []

    class MockDB:
        async def execute(self, q):
            seen_queries.append(str(q).lower())

            class MockRes:
                def scalar(self):
                    return 0

                def scalars(self):
                    return type("MockScalars", (), {"all": lambda s: []})()

            return MockRes()

    res = await list_activities(
        page=1,
        page_size=50,
        from_date=None,
        to_date=None,
        is_done=None,
        activity_type=None,
        lead_id=lead_id,
        customer_id=customer_id,
        deal_id=deal_id,
        db=MockDB(),
        current_user=manager,
    )
    assert res.total == 0
    assert res.items == []
    assert seen_queries
    assert "activities.lead_id" in seen_queries[0]
    assert "activities.customer_id" in seen_queries[0]
    assert "activities.deal_id" in seen_queries[0]


@pytest.mark.asyncio
async def test_lead_csv_import_preserves_source_and_list_includes_assigned_to_name():
    """T013 / FR-008: CSV import preserves verbatim source string and list_leads populates assigned_to_name."""
    from app.api.leads import _leads_spec
    from app.services.csv_import import run_csv_import

    manager = _make_user(UserRole.SALES_MANAGER)
    manager.full_name = "زهرا کریمی"
    added_leads: list[Lead] = []

    class MockDB:
        def add(self, obj):
            if isinstance(obj, Lead):
                added_leads.append(obj)

        async def execute(self, q):
            class MockRes:
                def all(self):
                    return []

                def scalars(self):
                    return type("MockScalars", (), {"all": lambda s: []})()

            return MockRes()

        async def commit(self):
            pass

    csv_bytes = "full_name,phone,source,priority\nعلی محمدی,09125556677,نمایشگاه الکامپ,high\n".encode("utf-8")
    db = MockDB()
    svc = LeadService(db)
    spec = await _leads_spec(svc, manager)
    # Bypass reconcile_query network check in unit test by checking added ORM object directly
    spec.reconcile_query = lambda _db, phones: _async_return(set(phones))
    result = await run_csv_import(csv_bytes, db, spec, manager)

    assert result["imported_count"] == 1
    assert added_leads[0].source == "نمایشگاه الکامپ"

    # Verify list_leads populates assigned_to_name from assigned_to relation
    now = datetime.now(timezone.utc)
    lead = Lead(
        id=uuid.uuid4(),
        full_name="علی محمدی",
        phone="09125556677",
        source="نمایشگاه الکامپ",
        priority=LeadPriority.HIGH,
        status=LeadStatus.NEW,
        custom_fields={},
        assigned_to_id=manager.id,
        assigned_to=manager,
        created_at=now,
        updated_at=now,
    )

    class ListMockDB:
        async def execute(self, q):
            class MockRes:
                def scalar(self):
                    return 1

                def scalars(self):
                    return type("MockScalars", (), {"all": lambda s: [lead]})()

            return MockRes()

    listed = await LeadService(ListMockDB()).list_leads(current_user=manager)
    assert listed.items[0].assigned_to_name == "زهرا کریمی"


async def _async_return(val):
    return val


@pytest.mark.asyncio
async def test_soft_delete_lead_rbac_and_converted_guard(monkeypatch):
    """T045 / FR-039: DELETE /leads/{id} enforces agent ownership, blocks CONVERTED (409), and soft-deletes."""
    from app.api.leads import delete_lead

    async def noop_invalidate(scope="leads"):
        pass

    monkeypatch.setattr("app.services.reporting_service.invalidate_reporting_cache", noop_invalidate)

    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    manager = _make_user(UserRole.SALES_MANAGER)
    now = datetime.now(timezone.utc)

    def make_lead(status_val: LeadStatus):
        return Lead(
            id=uuid.uuid4(),
            full_name="سرنخ قابل حذف",
            phone="09120001122",
            source="وب‌سایت",
            status=status_val,
            priority=LeadPriority.MEDIUM,
            assigned_to_id=owner_agent.id,
            created_at=now,
            updated_at=now,
        )

    class MockDB:
        def __init__(self, target):
            self.target = target
            self.committed = False

        async def execute(self, q):
            t = self.target
            return type("MockRes", (), {"scalar_one_or_none": lambda s: t})()

        async def commit(self):
            self.committed = True

    # Other agent -> 403
    with pytest.raises(HTTPException) as exc_403:
        await delete_lead(lead_id=uuid.uuid4(), current_user=other_agent, service=LeadService(MockDB(make_lead(LeadStatus.NEW))))
    assert exc_403.value.status_code == 403

    # Converted lead -> 409 even for manager
    with pytest.raises(HTTPException) as exc_409:
        await delete_lead(lead_id=uuid.uuid4(), current_user=manager, service=LeadService(MockDB(make_lead(LeadStatus.CONVERTED))))
    assert exc_409.value.status_code == 409
    assert "تبدیل‌شده" in exc_409.value.detail

    # Owner agent deletes active non-converted lead
    own_lead = make_lead(LeadStatus.NEW)
    db_ok = MockDB(own_lead)
    res = await delete_lead(lead_id=own_lead.id, current_user=owner_agent, service=LeadService(db_ok))
    assert own_lead.deleted_at is not None
    assert db_ok.committed is True
    assert "سطل بازیافت" in res["message"]

