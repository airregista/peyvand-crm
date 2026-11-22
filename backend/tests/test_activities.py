"""Unit tests for Activity edit, delete, entity linking, and serialization (User Story 4, T056, T059)."""
from datetime import datetime, timezone
import uuid
import pytest
from fastapi import HTTPException

from app.api.activities import delete_activity, update_activity
from app.models.activity import Activity, ActivityType
from app.models.user import User, UserRole
from app.schemas.activity import ActivityResponse, ActivityUpdate


def _make_user(role: UserRole, user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09120000001",
        full_name="کاربر تست",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_update_activity_success():
    """T056: Assigned agent can update activity title, due date, note, and is_done."""
    agent = _make_user(UserRole.SALES_AGENT)
    now = datetime(2026, 11, 23, 14, 30, tzinfo=timezone.utc)
    activity = Activity(
        id=uuid.uuid4(),
        title="جلسه اولیه",
        type=ActivityType.MEETING,
        due_date=now,
        is_done=False,
        assigned_to_id=agent.id,
        note="بررسی نیازها",
        created_at=now,
        updated_at=now,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return activity
                def scalar_one(self):
                    return activity
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    payload = ActivityUpdate(title="جلسه نهایی", is_done=True, note="توافق حاصل شد")
    res = await update_activity(activity.id, payload, db=MockDB(), current_user=agent)

    assert res.title == "جلسه نهایی"
    assert res.is_done is True
    assert res.note == "توافق حاصل شد"


@pytest.mark.asyncio
async def test_update_activity_unauthorized_agent_403():
    """T056: Agent cannot edit another agent's activity."""
    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)
    activity = Activity(
        id=uuid.uuid4(),
        title="تماس پیگیری",
        type=ActivityType.CALL,
        due_date=now,
        assigned_to_id=owner_agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return activity
            return MockRes()

    payload = ActivityUpdate(title="تغییر غیرمجاز")
    with pytest.raises(HTTPException) as exc:
        await update_activity(activity.id, payload, db=MockDB(), current_user=other_agent)

    assert exc.value.status_code == 403


@pytest.mark.asyncio
async def test_delete_activity_success_and_guard():
    """T056: Agent can delete own activity, blocked from deleting others'."""
    owner_agent = _make_user(UserRole.SALES_AGENT)
    other_agent = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)
    activity = Activity(
        id=uuid.uuid4(),
        title="وظیفه تست",
        type=ActivityType.TASK,
        due_date=now,
        assigned_to_id=owner_agent.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return activity
            return MockRes()

        async def commit(self):
            pass

    # Other agent gets 403
    with pytest.raises(HTTPException) as exc:
        await delete_activity(activity.id, db=MockDB(), current_user=other_agent)
    assert exc.value.status_code == 403

    # Owner succeeds
    await delete_activity(activity.id, db=MockDB(), current_user=owner_agent)
    assert activity.deleted_at is not None


def test_activity_serialization_due_time_and_linked_summary():
    """T059: ActivityResponse automatically formats due_time (HH:MM) and linked_entity_summary."""
    now = datetime(2026, 11, 23, 16, 45, tzinfo=timezone.utc)
    deal_id = uuid.uuid4()
    activity = Activity(
        id=uuid.uuid4(),
        title="ارسال پیش‌فاکتور",
        type=ActivityType.TASK,
        due_date=now,
        is_done=False,
        assigned_to_id=uuid.uuid4(),
        deal_id=deal_id,
        created_at=now,
        updated_at=now,
    )

    resp = ActivityResponse.model_validate(activity)
    assert resp.due_time == "16:45"
    assert "معامله" in str(resp.linked_entity_summary)
    assert str(deal_id)[:8] in str(resp.linked_entity_summary)
