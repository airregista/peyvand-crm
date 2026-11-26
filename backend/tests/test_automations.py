"""Tests for delayed automation execution and entity state re-check (User Story 9, T047, T048, T050)."""
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch
import uuid as uuid_mod

import pytest
from fastapi import HTTPException

from app.api.automations import get_automation_logs
from app.models.automation import AutomationLog, AutomationRule
from app.models.deal import Deal
from app.models.user import User, UserRole
from app.schemas.automation import ActionType, AutomationActionSchema, AutomationRuleCreate
from app.services.automation_service import AutomationEngine
from app.workers.tasks import execute_delayed_action_task


# -----------------------------------------------------------------------------
# T047: Schema & Delay Validation
# -----------------------------------------------------------------------------

def test_automation_action_schema_defaults_and_validation():
    schema = AutomationActionSchema(
        type="send_email",
        delay_offset_seconds=120,
        subject="پیگیری",
        message="سلام {نام}",
    )
    assert schema.action_type == ActionType.SEND_EMAIL
    assert schema.delay_offset_seconds == 120
    assert schema.subject == "پیگیری"

    # Default delay_offset_seconds is 0
    schema_default = AutomationActionSchema(type="send_sms", message="سلام")
    assert schema_default.delay_offset_seconds == 0
    assert schema_default.action_type == ActionType.SEND_SMS

    # Rule schema validates actions array with delay_offset_seconds
    rule = AutomationRuleCreate(
        name="تست تأخیر",
        event_trigger="on_deal_stage_changed",
        actions=[
            {"type": "send_sms", "delay_offset_seconds": 60, "message": "پیامک ۱"},
            AutomationActionSchema(type="send_email", delay_offset_seconds=300, message="ایمیل ۱"),
        ],
    )
    assert len(rule.actions) == 2
    assert rule.actions[0]["delay_offset_seconds"] == 60
    assert rule.actions[1]["delay_offset_seconds"] == 300


# -----------------------------------------------------------------------------
# T048 / T050: Engine Enqueue with _defer_by
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_delayed_action_enqueues_with_defer_by():
    db = AsyncMock()
    deal_id = uuid_mod.uuid4()
    stage_id = uuid_mod.uuid4()

    rule = AutomationRule(
        id=uuid_mod.uuid4(),
        name="ارسال پیامک با تأخیر ۱۰ دقیقه",
        event_trigger="on_deal_stage_changed",
        conditions={},
        actions=[{
            "action_type": "send_sms",
            "type": "send_sms",
            "delay_offset_seconds": 600,
            "message": "سلام {نام}، مرحله شما تغییر یافت.",
        }],
        is_active=True,
        execution_count=0,
    )
    res_mock = MagicMock()
    res_mock.scalars().all.return_value = [rule]
    db.execute = AsyncMock(return_value=res_mock)
    db.commit = AsyncMock()

    mock_arq_pool = AsyncMock()
    mock_arq_pool.enqueue_job = AsyncMock()

    engine = AutomationEngine(db)
    entity_data = {
        "id": str(deal_id),
        "deal_id": str(deal_id),
        "stage_id": str(stage_id),
        "name": "معامله تستی",
        "phone": "09123334455",
    }

    with patch("app.core.arq_pool.get_arq_pool", new=AsyncMock(return_value=mock_arq_pool)):
        results = await engine.execute_event("on_deal_stage_changed", entity_data)

    assert len(results) == 1
    assert "delayed_send_sms" in results[0]["actions"]
    assert mock_arq_pool.enqueue_job.called

    call_args = mock_arq_pool.enqueue_job.call_args
    job_name = call_args[0][0]
    kwargs = call_args[1]

    assert job_name == "execute_delayed_action_task"
    assert kwargs.get("_defer_by") == timedelta(seconds=600)
    assert kwargs.get("initial_stage_id") == str(stage_id)
    # rule_id در payload حمل می‌شود تا لغوها در تاریخچه قابل ردیابی باشند (T059)
    assert kwargs.get("action", {}).get("rule_id") == str(rule.id)


# -----------------------------------------------------------------------------
# T048 / T050: Worker Re-check Cancellation Tests
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_delayed_action_cancelled_if_entity_deleted():
    deal_id = uuid_mod.uuid4()
    stage_id = uuid_mod.uuid4()

    # Deal is soft-deleted
    mock_deal = Deal(
        id=deal_id,
        title="معامله حذف شده",
        stage_id=stage_id,
        deleted_at=datetime.now(timezone.utc),
    )

    mock_db = AsyncMock()
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    mock_db.execute = AsyncMock(return_value=res_mock)

    action = {"type": "send_sms", "message": "سلام"}
    entity_data = {"id": str(deal_id), "stage_id": str(stage_id), "phone": "09123334455"}

    with patch("app.core.database.AsyncSessionLocal") as mock_session_ctx:
        mock_session_ctx.return_value.__aenter__.return_value = mock_db
        with patch("app.services.providers.send_sms", new=AsyncMock()) as mock_sms:
            result = await execute_delayed_action_task(
                ctx={},
                action=action,
                entity_data=entity_data,
                initial_stage_id=str(stage_id),
            )

    assert result["status"] == "cancelled"
    assert result["reason"] == "entity deleted"
    assert not mock_sms.called
    # لغو باید در تاریخچه اتومیشن ثبت شود (spec 019 US9/AC3)
    mock_db.add.assert_called_once()
    log_row = mock_db.add.call_args[0][0]
    assert isinstance(log_row, AutomationLog)
    assert log_row.status == "cancelled"
    assert log_row.reason == "entity deleted"
    assert log_row.entity_id == deal_id
    mock_db.commit.assert_called_once()


@pytest.mark.asyncio
async def test_delayed_action_cancelled_if_deal_stage_changed():
    deal_id = uuid_mod.uuid4()
    initial_stage_id = uuid_mod.uuid4()
    new_stage_id = uuid_mod.uuid4()

    # Deal stage was moved during the delay period
    mock_deal = Deal(
        id=deal_id,
        title="معامله مرحله تغییریافته",
        stage_id=new_stage_id,  # Changed!
        deleted_at=None,
    )

    mock_db = AsyncMock()
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    mock_db.execute = AsyncMock(return_value=res_mock)

    action = {"type": "send_sms", "message": "سلام"}
    entity_data = {"id": str(deal_id), "stage_id": str(initial_stage_id), "phone": "09123334455"}

    with patch("app.core.database.AsyncSessionLocal") as mock_session_ctx:
        mock_session_ctx.return_value.__aenter__.return_value = mock_db
        with patch("app.services.providers.send_sms", new=AsyncMock()) as mock_sms:
            result = await execute_delayed_action_task(
                ctx={},
                action=action,
                entity_data=entity_data,
                initial_stage_id=str(initial_stage_id),
            )

    assert result["status"] == "cancelled"
    assert result["reason"] == "deal stage changed"
    assert not mock_sms.called
    mock_db.add.assert_called_once()
    log_row = mock_db.add.call_args[0][0]
    assert isinstance(log_row, AutomationLog)
    assert log_row.status == "cancelled"
    assert log_row.reason == "deal stage changed"
    assert log_row.entity_id == deal_id
    mock_db.commit.assert_called_once()


@pytest.mark.asyncio
async def test_delayed_action_executes_when_state_valid():
    deal_id = uuid_mod.uuid4()
    stage_id = uuid_mod.uuid4()

    mock_deal = Deal(
        id=deal_id,
        title="معامله معتبر",
        stage_id=stage_id,
        deleted_at=None,
    )

    mock_db = AsyncMock()
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    mock_db.execute = AsyncMock(return_value=res_mock)

    action = {"type": "send_sms", "message": "سلام {نام}"}
    entity_data = {
        "id": str(deal_id),
        "stage_id": str(stage_id),
        "name": "محمدرضا",
        "phone": "09123334455",
    }

    mock_sms_res = MagicMock(ok=True)

    with patch("app.core.database.AsyncSessionLocal") as mock_session_ctx:
        mock_session_ctx.return_value.__aenter__.return_value = mock_db
        with patch("app.services.providers.send_sms", new=AsyncMock(return_value=mock_sms_res)) as mock_sms:
            result = await execute_delayed_action_task(
                ctx={},
                action=action,
                entity_data=entity_data,
                initial_stage_id=str(stage_id),
            )

    assert result["status"] == "executed"
    assert result["action_type"] == "send_sms"
    assert mock_sms.called
    assert mock_sms.call_args[0][0] == "09123334455"
    assert "محمدرضا" in mock_sms.call_args[0][1]
    mock_db.add.assert_called_once()
    log_row = mock_db.add.call_args[0][0]
    assert isinstance(log_row, AutomationLog)
    assert log_row.status == "executed"
    assert log_row.action_type == "send_sms"


# -----------------------------------------------------------------------------
# T045 / T051: Immediate & Delayed AutomationLog Persistence + GET /logs
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_execute_event_persists_executed_and_failed_logs():
    """T051 / FR-041: AutomationEngine.execute_event persists executed and failed AutomationLog rows."""
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()

    rule_id = uuid_mod.uuid4()
    entity_id = uuid_mod.uuid4()
    rule = AutomationRule(
        id=rule_id,
        name="قانون تست لاگ",
        event_trigger="on_deal_created",
        conditions={},
        actions=[
            {"action_type": "send_sms", "delay_offset_seconds": 0, "message": "خوش آمدید"},
            {"action_type": "change_stage", "delay_offset_seconds": 0},  # missing stage_id -> failed
        ],
        is_active=True,
        execution_count=0,
    )
    res_mock = MagicMock()
    res_mock.scalars().all.return_value = [rule]
    db.execute = AsyncMock(return_value=res_mock)

    mock_arq_pool = AsyncMock()
    mock_arq_pool.enqueue_job = AsyncMock()

    engine = AutomationEngine(db)
    with patch("app.core.arq_pool.get_arq_pool", new=AsyncMock(return_value=mock_arq_pool)):
        await engine.execute_event(
            "on_deal_created",
            {"id": str(entity_id), "phone": "09123334455"},
        )

    logs = [call[0][0] for call in db.add.call_args_list if isinstance(call[0][0], AutomationLog)]
    assert len(logs) == 2
    assert logs[0].status == "executed"
    assert logs[0].action_type == "send_sms"
    assert logs[0].rule_id == rule_id
    assert logs[0].entity_id == entity_id

    assert logs[1].status == "failed"
    assert logs[1].action_type == "change_stage"
    assert logs[1].reason is not None
    assert len(logs[1].reason) <= 255
    assert db.commit.called


@pytest.mark.asyncio
async def test_delayed_action_logs_failed_with_truncated_reason():
    """T051 / FR-041: Delayed action failure persists AutomationLog(status='failed') with truncated reason."""
    deal_id = uuid_mod.uuid4()
    stage_id = uuid_mod.uuid4()
    rule_id = uuid_mod.uuid4()

    mock_deal = Deal(id=deal_id, title="معامله", stage_id=stage_id, deleted_at=None)
    mock_db = AsyncMock()
    mock_db.add = MagicMock()
    res_mock = MagicMock()
    res_mock.scalar_one_or_none.return_value = mock_deal
    mock_db.execute = AsyncMock(return_value=res_mock)

    long_error = "E" * 400
    action = {"type": "send_sms", "message": "سلام", "rule_id": str(rule_id)}
    entity_data = {"id": str(deal_id), "stage_id": str(stage_id), "phone": "09123334455"}

    with patch("app.core.database.AsyncSessionLocal") as mock_session_ctx:
        mock_session_ctx.return_value.__aenter__.return_value = mock_db
        with patch("app.services.providers.send_sms", new=AsyncMock(return_value=MagicMock(ok=False, error=long_error))):
            result = await execute_delayed_action_task(
                ctx={},
                action=action,
                entity_data=entity_data,
                initial_stage_id=str(stage_id),
            )

    assert result["status"] == "failed"
    log_row = mock_db.add.call_args[0][0]
    assert isinstance(log_row, AutomationLog)
    assert log_row.status == "failed"
    assert log_row.rule_id == rule_id
    assert len(log_row.reason) == 255


@pytest.mark.asyncio
async def test_get_automation_logs_endpoint():
    """T045 / T051: GET /automations/{rule_id}/logs returns paginated logs and 404 when missing."""
    manager = User(
        id=uuid_mod.uuid4(),
        phone="09120000002",
        full_name="مدیر فروش",
        role=UserRole.SALES_MANAGER,
    )
    rule_id = uuid_mod.uuid4()
    rule = AutomationRule(id=rule_id, name="قانون", event_trigger="on_lead_created", author_id=manager.id)
    log_entry = AutomationLog(
        id=uuid_mod.uuid4(),
        rule_id=rule_id,
        entity_id=uuid_mod.uuid4(),
        action_type="send_sms",
        status="failed",
        reason="خطای تست",
        created_at=datetime.now(timezone.utc),
    )

    res_rule = MagicMock()
    res_rule.scalar_one_or_none.return_value = rule
    res_count = MagicMock()
    res_count.scalar.return_value = 1
    res_logs = MagicMock()
    res_logs.scalars.return_value.all.return_value = [log_entry]

    db = AsyncMock()
    db.execute = AsyncMock(side_effect=[res_rule, res_count, res_logs])

    page_res = await get_automation_logs(
        rule_id=rule_id,
        page=1,
        page_size=20,
        status="failed",
        db=db,
        current_user=manager,
    )
    assert page_res.total == 1
    assert page_res.total_pages == 1
    assert len(page_res.items) == 1
    assert page_res.items[0].status == "failed"
    assert page_res.items[0].reason == "خطای تست"

    # Missing rule -> 404
    res_missing = MagicMock()
    res_missing.scalar_one_or_none.return_value = None
    db_missing = AsyncMock()
    db_missing.execute = AsyncMock(return_value=res_missing)
    with pytest.raises(HTTPException) as exc:
        await get_automation_logs(rule_id=uuid_mod.uuid4(), db=db_missing, current_user=manager)
    assert exc.value.status_code == 404
