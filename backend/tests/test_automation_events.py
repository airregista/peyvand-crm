"""Customer/activity events fire end-to-end (plan 020, D4)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


class _RecorderPool:
    """Stands in for the ARQ pool; records enqueue_job calls (no real Redis)."""

    def __init__(self, log: list):
        self._log = log

    async def enqueue_job(self, name, *args):
        self._log.append((name, *args))


@pytest.mark.asyncio
async def test_get_automation_rule_detail(client, db_session_commit, seeded_users, cleanup):
    """GET /automations/{id} returns the rule with author_name; unknown id → 404 (contract §1)."""
    from app.models.automation import AutomationRule

    rule = AutomationRule(
        name="جزئیات قانون " + uuid_mod.uuid4().hex[:8],
        event_trigger="on_lead_created",
        conditions={"field": "source", "op": "==", "value": "وب‌سایت"},
        actions=[{"type": "send_sms", "message": "سلام {نام}"}],
        is_active=True,
        execution_count=3,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(rule)
    await db_session_commit.commit()
    cleanup(rule)

    from app.core.security import create_access_token

    headers = {"Authorization": "Bearer " + create_access_token(
        data={"sub": str(seeded_users["manager"].id), "role": "sales_manager"})}

    res = await client.get(f"/api/v1/automations/{rule.id}", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["id"] == str(rule.id)
    assert body["event_trigger"] == "on_lead_created"
    assert body["author_name"] == seeded_users["manager"].full_name

    missing = await client.get(f"/api/v1/automations/{uuid_mod.uuid4()}", headers=headers)
    assert missing.status_code == 404


@pytest.mark.asyncio
async def test_customer_created_fires_rule(db_session_commit, seeded_users, cleanup, monkeypatch):
    """Active rule on on_customer_created → creating a customer bumps
    execution_count and enqueues the send_sms job (recorder-patched pool)."""
    from app.models.automation import AutomationRule
    from app.services.customer_service import CustomerService
    from app.schemas.customer import CustomerCreate

    sent: list = []
    recorded = _RecorderPool(sent)

    async def _fake_pool():
        return recorded

    monkeypatch.setattr(
        "app.core.arq_pool.get_arq_pool",
        _fake_pool,
    )

    rule = AutomationRule(
        name="خوش‌آمدگویی " + uuid_mod.uuid4().hex[:8],
        event_trigger="on_customer_created",
        conditions={},
        actions=[{"type": "send_sms", "message": "خوش آمدید"}],
        is_active=True,
        execution_count=0,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(rule)
    await db_session_commit.commit()
    await db_session_commit.refresh(rule)
    cleanup(rule)

    suffix = str(uuid_mod.uuid4().int)[:7]
    payload = CustomerCreate(
        name="مشتری رویداد " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    created = await CustomerService(db_session_commit).create_customer(payload, seeded_users["manager"])

    # track for teardown: seeded_users cleanup deletes the manager (RESTRICT FK from customers)
    from app.models.customer import Customer as _C
    cust_row = await db_session_commit.get(_C, created.id)
    cleanup(cust_row)

    await db_session_commit.refresh(rule)
    assert rule.execution_count == 1
    assert len(sent) == 1
    assert sent[0][0] == "send_sms_task"
    assert sent[0][1] == "0936" + suffix  # customer phone → SMS recipient


@pytest.mark.asyncio
async def test_activity_toggle_done_fires_rule(client, db_session_commit, seeded_users, cleanup, monkeypatch):
    """PATCH is_done=True on an activity fires on_activity_completed →
    matching rule's execution_count bumps + SMS job recorded."""
    from app.models.activity import Activity, ActivityType
    from app.models.automation import AutomationRule

    sent: list = []
    recorded = _RecorderPool(sent)

    async def _fake_pool():
        return recorded

    monkeypatch.setattr(
        "app.core.arq_pool.get_arq_pool",
        _fake_pool,
    )

    rule = AutomationRule(
        name="انجام فعالیت " + uuid_mod.uuid4().hex[:8],
        event_trigger="on_activity_completed",
        conditions={},
        actions=[{"type": "send_sms", "message": "تبریک"}],
        is_active=True,
        execution_count=0,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(rule)
    await db_session_commit.commit()
    await db_session_commit.refresh(rule)
    cleanup(rule)

    from datetime import datetime, timedelta, timezone

    suffix = str(uuid_mod.uuid4().int)[:7]
    activity = Activity(
        title="تماس پیگیری " + suffix,
        type=ActivityType.CALL,
        due_date=datetime.now(timezone.utc) + timedelta(hours=1),
        is_done=False,
        assigned_to_id=seeded_users["manager"].id,
    )
    db_session_commit.add(activity)
    await db_session_commit.commit()
    await db_session_commit.refresh(activity)
    cleanup(activity)

    # done-toggle via the API (the fire site is the PATCH handler)
    from app.core.security import create_access_token

    token = create_access_token(
        data={"sub": str(seeded_users["manager"].id), "role": seeded_users["manager"].role.value}
    )
    res = await client.patch(
        f"/api/v1/activities/{activity.id}",
        json={"is_done": True},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 200

    await db_session_commit.refresh(rule)
    assert rule.execution_count == 1
    # recorder only saw our rule's send_sms dispatch (same payload → same rule)
    assert sent and all(call[0] == "send_sms_task" for call in sent)
    assert all(call[2] == "تبریک" for call in sent)