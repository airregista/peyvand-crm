"""Regression: stage transition must not reset WON/LOST status (audit CORRECTNESS-01)."""
from uuid import uuid4

from app.schemas.deal import DealStageTransition


def test_transition_payload_defaults_to_none_status():
    payload = DealStageTransition(stage_id=uuid4())
    assert payload.status is None


def test_transition_payload_accepts_explicit_status():
    from app.models.deal import DealStatus
    payload = DealStageTransition(stage_id=uuid4(), status=DealStatus.WON)
    assert payload.status == DealStatus.WON
