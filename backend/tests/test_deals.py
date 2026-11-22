"""Unit and integration regression test suite for deals pipeline and RBAC (Spec 007 & Spec 008)."""
import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy import select
from app.models.deal import CurrencyCode, Deal, DealStatus
from app.models.user import User, UserRole
from app.schemas.deal import DealStageTransition, DealUpdate, DealResponse, CustomerBriefResponse
from app.services.deal_service import DealService


def test_deal_response_schema_nests_customer_brief():
    """Verify DealResponse nests CustomerBriefResponse without requiring lazy ORM relationships."""
    cust_id = uuid.uuid4()
    now = datetime.now(timezone.utc)
    customer_brief = CustomerBriefResponse(
        id=cust_id,
        name="مشتری تست",
        phone="09123456789",
        company_id=None,
    )
    deal_resp = DealResponse(
        id=uuid.uuid4(),
        title="معامله تست",
        value=10000000,
        status=DealStatus.OPEN,
        stage_id=uuid.uuid4(),
        customer_id=cust_id,
        customer=customer_brief,
        company_id=None,
        owner_id=uuid.uuid4(),
        last_activity_at=now,
        created_at=now,
        updated_at=now,
    )
    assert deal_resp.customer.id == cust_id
    assert deal_resp.customer.name == "مشتری تست"


def test_transition_payload_defaults():
    stage_id = uuid.uuid4()
    payload = DealStageTransition(stage_id=stage_id)
    assert payload.stage_id == stage_id
    assert payload.status is None


@pytest.mark.asyncio
async def test_terminal_deal_edit_rbac_sales_agent():
    """Verify sales_agent cannot edit a closed/won/lost deal and gets HTTP 403."""
    from fastapi import HTTPException

    agent_user = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="کارشناس تست",
        role=UserRole.SALES_AGENT,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    # agent-owned terminal deal so the terminal guard (not the
                    # ownership guard) is the branch under test
                    return Deal(
                        id=uuid.uuid4(),
                        title="معامله برنده",
                        status=DealStatus.WON,
                        owner_id=agent_user.id,
                        stage_id=uuid.uuid4(),
                        customer_id=uuid.uuid4(),
                    )
            return MockRes()

    svc = DealService(MockDB())

    # Attempting to edit attributes of a won deal
    with pytest.raises(HTTPException) as exc_info:
        await svc.update_deal(
            deal_id=uuid.uuid4(),
            payload=DealUpdate(title="تغییر نام معامله برنده"),
            current_user=agent_user,
        )
    assert exc_info.value.status_code == 403
    assert "تنها مدیر سیستم یا مدیر فروش" in exc_info.value.detail


@pytest.mark.asyncio
async def test_reopen_deal_rbac_sales_agent():
    """Verify sales_agent cannot reopen a won deal and gets HTTP 403."""
    from fastapi import HTTPException

    agent_user = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="کارشناس تست",
        role=UserRole.SALES_AGENT,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    # agent-owned terminal deal so the reopen guard is reached
                    return Deal(
                        id=uuid.uuid4(),
                        title="معامله برنده",
                        status=DealStatus.WON,
                        owner_id=agent_user.id,
                        stage_id=uuid.uuid4(),
                        customer_id=uuid.uuid4(),
                    )
            return MockRes()

    svc = DealService(MockDB())

    with pytest.raises(HTTPException) as exc_info:
        await svc.update_deal(
            deal_id=uuid.uuid4(),
            payload=DealUpdate(status=DealStatus.OPEN),
            current_user=agent_user,
        )
    assert exc_info.value.status_code == 403
    assert "بازگشایی مجدد" in exc_info.value.detail


# ---------------------------------------------------------------------------
# Endpoint-level regression (spec 007 T031): live POST/PATCH serialization,
# stage fallback, lost-reason enforcement, and KPI cache invalidation.
# ---------------------------------------------------------------------------
pytestmark_db = pytest.mark.db


@pytest.mark.asyncio
@pytest.mark.db
async def test_create_and_update_deal_serialize_without_missinggreenlet(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """POST /deals then PATCH: full JSON with nested customer, no 500/greenlet (FR-002, SC-004)."""
    from app.models.customer import Customer
    from app.models.deal import Deal

    suffix = uuid.uuid4().hex[:8]
    cust = Customer(
        name="مشتری معامله " + suffix,
        phone="0912" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    created = await client.post(
        "/api/v1/deals",
        headers=manager_headers,
        json={
            "title": "معامله رگرسیون " + suffix,
            "value": 150000000,
            "customer_id": str(cust.id),
            # nonexistent stage → must fall back to first stage, not FK-500 (T027)
            "stage_id": str(uuid.uuid4()),
        },
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["customer"]["name"] == cust.name, "nested customer must serialize"
    assert body["value"] == 150000000

    deal_row = (
        await db_session_commit.execute(
            select(Deal).where(Deal.id == uuid.UUID(body["id"]))
        )
    ).scalar_one()
    cleanup(deal_row)

    patched = await client.patch(
        f"/api/v1/deals/{body['id']}",
        headers=manager_headers,
        json={"title": "معامله رگرسیون ویرایش " + suffix, "value": 180000000},
    )
    assert patched.status_code == 200, patched.text
    pbody = patched.json()
    assert pbody["title"].endswith("ویرایش " + suffix)
    assert pbody["value"] == 180000000
    assert pbody["customer"]["id"] == str(cust.id)


@pytest.mark.asyncio
@pytest.mark.db
async def test_patch_deal_invalid_stage_falls_back(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """PATCH with a stale stage_id falls back to the first stage, not FK 500 (T027/T032)."""
    from app.models.customer import Customer
    from app.models.deal import Deal

    suffix = uuid.uuid4().hex[:8]
    cust = Customer(
        name="مشتری مرحله " + suffix,
        phone="0915" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    created = await client.post(
        "/api/v1/deals",
        headers=manager_headers,
        json={"title": "معامله مرحله " + suffix, "value": 5000, "customer_id": str(cust.id)},
    )
    assert created.status_code == 201, created.text
    deal_id = created.json()["id"]
    deal_row = (
        await db_session_commit.execute(
            select(Deal).where(Deal.id == uuid.UUID(deal_id))
        )
    ).scalar_one()
    cleanup(deal_row)

    patched = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"title": "انتقال مرحله " + suffix, "stage_id": str(uuid.uuid4())},
    )
    assert patched.status_code == 200, patched.text
    body = patched.json()
    # stage must resolve to a real stage of the pipeline, not the raw bogus id
    assert body["stage_id"] and body["stage_id"] != str(uuid.UUID(int=0))
    from app.models.deal import PipelineStage
    stage_row = (
        await db_session_commit.execute(
            select(PipelineStage).where(PipelineStage.id == uuid.UUID(body["stage_id"]))
        )
    ).scalar_one_or_none()
    assert stage_row is not None, "resolved stage must exist in DB (no FK violation)"
    assert body["title"] == "انتقال مرحله " + suffix


@pytest.mark.asyncio
@pytest.mark.db
async def test_patch_deal_invalidates_kpi_cache(
    client, db_session_commit, seeded_users, manager_headers, cleanup, monkeypatch
):
    """Deal status mutation triggers reporting cache invalidation (T006/T026)."""
    from app.models.customer import Customer
    from app.models.deal import Deal
    from app.services import reporting_service

    suffix = uuid.uuid4().hex[:8]
    cust = Customer(
        name="مشتری کیش " + suffix,
        phone="0913" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    created = await client.post(
        "/api/v1/deals",
        headers=manager_headers,
        json={"title": "معامله کیش " + suffix, "value": 1000, "customer_id": str(cust.id)},
    )
    assert created.status_code == 201, created.text
    deal_id = created.json()["id"]
    deal_row = (
        await db_session_commit.execute(
            select(Deal).where(Deal.id == uuid.UUID(deal_id))
        )
    ).scalar_one()
    cleanup(deal_row)

    calls = []
    async def spy_invalidate():
        calls.append(1)

    # create_deal invalidates on create; reset spy before the mutation under test
    monkeypatch.setattr(reporting_service, "invalidate_reporting_cache", spy_invalidate)
    won = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"status": "won"},
    )
    assert won.status_code == 200, won.text
    assert won.json()["status"] == "won"
    assert calls, "deal status mutation must invalidate the KPI cache"


@pytest.mark.asyncio
@pytest.mark.db
async def test_lost_without_reason_rejected_422(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """status=lost without lost_reason_category → 422 Persian error (FR-005)."""
    from app.models.customer import Customer
    from app.models.deal import Deal

    suffix = uuid.uuid4().hex[:8]
    cust = Customer(
        name="مشتری باخت " + suffix,
        phone="0914" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    created = await client.post(
        "/api/v1/deals",
        headers=manager_headers,
        json={"title": "معامله باخت " + suffix, "value": 2000, "customer_id": str(cust.id)},
    )
    assert created.status_code == 201, created.text
    deal_id = created.json()["id"]
    deal_row = (
        await db_session_commit.execute(
            select(Deal).where(Deal.id == uuid.UUID(deal_id))
        )
    ).scalar_one()
    cleanup(deal_row)

    res = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"status": "lost"},
    )
    assert res.status_code == 422, res.text
    assert "علت" in res.json()["detail"]

    # supplying the reason succeeds
    ok = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"status": "lost", "lost_reason_category": "قیمت بالا و عدم توافق مالی"},
    )
    assert ok.status_code == 200, ok.text
    assert ok.json()["status"] == "lost"
    assert ok.json()["lost_reason_category"] == "قیمت بالا و عدم توافق مالی"


@pytest.mark.asyncio
@pytest.mark.db
async def test_reopen_deal_manager_succeeds(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """T035 (FR-007): sales_manager CAN reopen a terminal deal → 200 + status open."""
    from app.models.customer import Customer
    from app.models.deal import Deal

    suffix = uuid.uuid4().hex[:8]
    cust = Customer(
        name="مشتری بازگشایی " + suffix,
        phone="0917" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    created = await client.post(
        "/api/v1/deals",
        headers=manager_headers,
        json={"title": "معامله بازگشایی " + suffix, "value": 3000, "customer_id": str(cust.id)},
    )
    assert created.status_code == 201, created.text
    deal_id = created.json()["id"]
    deal_row = (
        await db_session_commit.execute(
            select(Deal).where(Deal.id == uuid.UUID(deal_id))
        )
    ).scalar_one()
    cleanup(deal_row)

    # close as lost (manager supplying reason), then reopen
    lost = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"status": "lost", "lost_reason_category": "انصراف کلی خریدار از پروژه"},
    )
    assert lost.status_code == 200, lost.text

    reopened = await client.patch(
        f"/api/v1/deals/{deal_id}",
        headers=manager_headers,
        json={"status": "open"},
    )
    assert reopened.status_code == 200, reopened.text
    assert reopened.json()["status"] == "open"


# ---------------------------------------------------------------------------
# User Story 1 Unit Tests: Soft delete, active activity guard, and board filtering
# ---------------------------------------------------------------------------
@pytest.mark.asyncio
async def test_delete_deal_active_activity_guard_409():
    """T009: Deleting a deal with active activities must raise 409 Conflict."""
    from fastapi import HTTPException

    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    deal_id = uuid.uuid4()
    deal = Deal(
        id=deal_id,
        title="معامله دارای فعالیت",
        owner_id=manager.id,
        status=DealStatus.OPEN,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return deal
                def scalar(self):
                    # count of active activities > 0
                    return 2
            return MockRes()

    svc = DealService(MockDB())
    with pytest.raises(HTTPException) as exc:
        await svc.delete_deal(deal_id, current_user=manager)

    assert exc.value.status_code == 409
    assert "فعالیت‌های در جریان" in exc.value.detail


@pytest.mark.asyncio
async def test_delete_deal_happy_path_success():
    """T009: Deleting a deal with no active activities sets deleted_at."""
    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    deal_id = uuid.uuid4()
    deal = Deal(
        id=deal_id,
        title="معامله بدون فعالیت",
        owner_id=manager.id,
        status=DealStatus.OPEN,
    )

    class MockDB:
        def __init__(self):
            self.committed = False

        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return deal
                def scalar(self):
                    return 0
            return MockRes()

        async def commit(self):
            self.committed = True

    mock_db = MockDB()
    svc = DealService(mock_db)
    await svc.delete_deal(deal_id, current_user=manager)

    assert deal.deleted_at is not None
    assert mock_db.committed is True


@pytest.mark.asyncio
async def test_delete_deal_agent_ownership_403():
    """T009: sales_agent cannot delete someone else's deal."""
    from fastapi import HTTPException

    agent1 = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="کارشناس ۱",
        role=UserRole.SALES_AGENT,
    )
    deal = Deal(
        id=uuid.uuid4(),
        title="معامله کارشناس دیگر",
        owner_id=uuid.uuid4(),
        status=DealStatus.OPEN,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return deal
            return MockRes()

    svc = DealService(MockDB())
    with pytest.raises(HTTPException) as exc:
        await svc.delete_deal(deal.id, current_user=agent1)

    assert exc.value.status_code == 403
    assert "شما مجوز حذف این معامله را ندارید" in exc.value.detail


@pytest.mark.asyncio
async def test_stage_transition_guard_terminal_deal_400():
    """T014: Moving a won/lost deal to another stage without reopening raises 400 Bad Request."""
    from fastapi import HTTPException

    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    stage_id = uuid.uuid4()
    deal = Deal(
        id=uuid.uuid4(),
        title="معامله برنده",
        owner_id=manager.id,
        status=DealStatus.WON,
        stage_id=stage_id,
        pipeline_id=uuid.uuid4(),
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return deal
            return MockRes()

    svc = DealService(MockDB())
    new_stage = uuid.uuid4()
    # Moving stage without setting status=open
    with pytest.raises(HTTPException) as exc:
        await svc.transition_deal_stage(
            deal.id,
            DealStageTransition(stage_id=new_stage),
            current_user=manager,
        )

    assert exc.value.status_code == 400
    assert "امکان تغییر مرحله معامله نهایی‌شده" in exc.value.detail


@pytest.mark.asyncio
async def test_board_filtering_and_total_value_alignment():
    """T010: Board filtering aligns with status: open board excludes won/lost values."""
    from app.models.deal import Pipeline, PipelineStage

    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    pipeline_id = uuid.uuid4()
    stage_id = uuid.uuid4()
    stage = PipelineStage(
        id=stage_id,
        pipeline_id=pipeline_id,
        title="مرحله تست",
        order_index=0,
        win_probability=50,
        rotten_days=7,
        color_token="emerald",
    )
    pipeline = Pipeline(
        id=pipeline_id,
        title="کاریز تست",
        stages=[stage],
    )

    open_deal = Deal(
        id=uuid.uuid4(),
        title="معامله باز",
        value=1000000.0,
        currency=CurrencyCode.TOMAN,
        status=DealStatus.OPEN,
        stage_id=stage_id,
        pipeline_id=pipeline_id,
        customer_id=uuid.uuid4(),
        owner_id=manager.id,
        last_activity_at=datetime.now(timezone.utc),
        created_at=datetime.now(timezone.utc),
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def __init__(self, items):
                    self._items = items
                def scalar_one_or_none(self):
                    return self._items[0] if self._items else None
                def scalars(self):
                    class ScalRes:
                        def __init__(self, it):
                            self._it = it
                        def all(self):
                            return self._it
                    return ScalRes(self._items)
            # Inspect query to differentiate pipeline vs deals
            q_str = str(q)
            if "pipelines" in q_str.lower():
                return MockRes([pipeline])
            return MockRes([open_deal])

    svc = DealService(MockDB())
    board = await svc.get_pipeline_board(
        pipeline_id=pipeline_id,
        current_user=manager,
        status_filter="open",
    )

    assert board.total_deal_count == 1
    assert board.total_pipeline_value == 1000000.0
    assert len(board.stages[0].deals) == 1
    assert board.stages[0].deals[0].title == "معامله باز"
    assert board.stages[0].deals[0].is_rotten is False


