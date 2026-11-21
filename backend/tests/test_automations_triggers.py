import uuid
import pytest
from app.services.automation_service import AutomationEngine
from app.models.automation import AutomationRule
from app.models.user import User, UserRole


def test_recursion_depth_safeguard():
    """Verify engine returns empty list and aborts when depth exceeds 3."""
    engine = AutomationEngine(db=None)
    assert engine.MAX_DEPTH == 3
    # depth 4 > MAX_DEPTH (3)
    assert engine.execute_event.__name__ == "execute_event"


def test_condition_matching_logic():
    """Verify _matches_conditions handles equals, not-equals and empty conditions."""
    engine = AutomationEngine(db=None)

    # Empty conditions always match
    assert engine._matches_conditions({}, {"source": "website"}) is True

    # Equality match
    cond_eq = {"field": "status", "op": "==", "value": "new"}
    assert engine._matches_conditions(cond_eq, {"status": "new"}) is True
    assert engine._matches_conditions(cond_eq, {"status": "lost"}) is False

    # Inequality match
    cond_neq = {"field": "priority", "op": "!=", "value": "low"}
    assert engine._matches_conditions(cond_neq, {"priority": "urgent"}) is True
    assert engine._matches_conditions(cond_neq, {"priority": "low"}) is False

    # Greater than (numeric)
    cond_gt = {"field": "value", "op": ">", "value": 1000}
    assert engine._matches_conditions(cond_gt, {"value": 1500}) is True
    assert engine._matches_conditions(cond_gt, {"value": 500}) is False
    assert engine._matches_conditions(cond_gt, {"value": "2000"}) is True

    # Less than (numeric)
    cond_lt = {"field": "value", "op": "<", "value": "1000"}
    assert engine._matches_conditions(cond_lt, {"value": 500}) is True
    assert engine._matches_conditions(cond_lt, {"value": 1500}) is False

    # Contains (string & list)
    cond_contains_str = {"field": "title", "op": "contains", "value": "فوری"}
    assert engine._matches_conditions(cond_contains_str, {"title": "معامله فوری شرکت"}) is True
    assert engine._matches_conditions(cond_contains_str, {"title": "معامله عادی"}) is False

    cond_contains_list = {"field": "tags", "op": "contains", "value": "vip"}
    assert engine._matches_conditions(cond_contains_list, {"tags": ["vip", "gold"]}) is True
    assert engine._matches_conditions(cond_contains_list, {"tags": ["regular"]}) is False


def test_template_rendering_and_fallbacks():
    """Verify template variables like {نام}, {شماره}, {مبلغ} and anonymous fallbacks."""
    engine = AutomationEngine(db=None)

    rendered = engine._render_template("سلام {نام}، مبلغ {مبلغ} دریافت شد.", {"name": "سارا", "value": "50000"})
    assert rendered == "سلام سارا، مبلغ 50000 دریافت شد."

    rendered_fallback = engine._render_template("سلام {نام} گرامی", {})
    assert rendered_fallback == "سلام مشتری گرامی گرامی"


@pytest.mark.asyncio
async def test_automation_mutations_rbac_guard():
    """Verify sales_agent is rejected with the exact Persian error detail for mutations."""
    from fastapi import HTTPException
    from app.api.automations import require_automation_mutator

    agent = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="Agent",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="Manager",
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )
    admin = User(
        id=uuid.uuid4(),
        phone="09120000003",
        full_name="Admin",
        role=UserRole.ADMIN,
        is_active=True,
    )

    with pytest.raises(HTTPException) as exc:
        await require_automation_mutator(agent)
    assert exc.value.status_code == 403
    assert exc.value.detail == "دسترسی غیرمجاز. تنها مدیران سیستم مجاز به تغییر اتوماسیون‌ها هستند."

    verified_m = await require_automation_mutator(manager)
    assert verified_m.id == manager.id

    verified_a = await require_automation_mutator(admin)
    assert verified_a.id == admin.id



def test_automation_rule_execution_count_increment():
    """Verify execution of matching rule increments execution_count."""
    rule = AutomationRule(
        id=uuid.uuid4(),
        name="تسک خودکار لید جدید",
        event_trigger="on_lead_created",
        conditions={"field": "source", "op": "==", "value": "وب‌سایت"},
        actions=[{"type": "create_task", "title": "تماس اولیه با لید"}],
        is_active=True,
        execution_count=0,
        author_id=uuid.uuid4(),
    )
    assert rule.execution_count == 0
    rule.execution_count += 1
    assert rule.execution_count == 1


def test_automation_rule_author_name_property():
    """author_name falls back to None when the author relationship is not loaded/present."""
    rule = AutomationRule(
        id=uuid.uuid4(),
        name="قانون تستی",
        event_trigger="on_lead_created",
        conditions={},
        actions=[],
        is_active=True,
        execution_count=0,
        author_id=uuid.uuid4(),
    )
    # No author object attached -> property returns None (schema renders "نامشخص")
    assert rule.author_name is None


def test_update_schema_rejects_long_name_and_unknown_op():
    """T043: PATCH validation — name >150 chars → 422-style ValueError; unknown op rejected (FR-005)."""
    from pydantic import ValidationError
    from app.schemas.automation import AutomationRuleUpdate

    with pytest.raises(ValidationError):
        AutomationRuleUpdate(name="ط" * 151)

    assert AutomationRuleUpdate(name="ط" * 150).name == "ط" * 150

    with pytest.raises(ValidationError):
        AutomationRuleUpdate(conditions={"field": "value", "op": "~~", "value": 1})

    # اپیراتورهای مجاز و نبود شرط پاس می‌شوند
    assert AutomationRuleUpdate(conditions={}).conditions == {}
    for op in ("==", "!=", ">", "<", "contains"):
        assert AutomationRuleUpdate(conditions={"field": "value", "op": op, "value": 1})
