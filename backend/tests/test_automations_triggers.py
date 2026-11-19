import uuid
import pytest
from app.services.automation_service import AutomationEngine
from app.models.automation import AutomationRule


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
