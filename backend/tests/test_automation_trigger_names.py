"""Automation triggers created by the UI must match engine-fired events (audit CORRECTNESS-07/TECH-02)."""
from pathlib import Path
import pytest
from pydantic import ValidationError

from app.schemas.automation import AutomationRuleCreate, ALLOWED_AUTOMATION_EVENTS


def test_ui_style_trigger_rejected():
    with pytest.raises(ValidationError):
        AutomationRuleCreate(name="r", event_trigger="lead.created", actions=[])


def test_engine_style_trigger_accepted():
    rule = AutomationRuleCreate(name="r", event_trigger="on_lead_created", actions=[])
    assert rule.event_trigger == "on_lead_created"


def test_create_rejects_unknown_condition_op():
    # T046: اعتبارسنجی op باید روی مسیر create هم اعمال شود، نه فقط PATCH (FR-005)
    with pytest.raises(ValidationError):
        AutomationRuleCreate(
            name="r", event_trigger="on_lead_created",
            conditions={"field": "source", "op": "starts_with", "value": "web"},
        )


def test_all_allowed_events_have_fire_sites():
    # Each allowed event must actually be fired somewhere in services/api routers
    backend_root = Path(__file__).resolve().parent.parent
    src = ""
    for p in [
        "app/services/lead_service.py",
        "app/services/deal_service.py",
        "app/services/customer_service.py",
        "app/services/activity_service.py",
        "app/api/activities.py",
    ]:
        filepath = backend_root / p
        if filepath.exists():
            with open(filepath, encoding="utf-8") as f:
                src += f.read()
    for ev in ALLOWED_AUTOMATION_EVENTS:
        assert f'"{ev}"' in src, f"event {ev} allowed by schema but never fired"
