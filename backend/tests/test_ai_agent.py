"""AI agent contract: fallback matcher unchanged; LangGraph narration path
returns the {text, widget, data} dict (plan 020). No real key, no network."""
import uuid as uuid_mod
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from app.ai.agent import CrmAiAgent
from app.models.user import User, UserRole


def _user():
    u = User(full_name="t", phone="09360000000", role=UserRole.SALES_MANAGER, is_active=True)
    u.id = uuid_mod.uuid4()
    return u


def _mock_db():
    """Mock db whose execute() result provides a sync scalar() → None (KPI sums → 0)."""
    db = AsyncMock()
    res = SimpleNamespace(scalar=lambda *_: None)
    db.execute = AsyncMock(return_value=res)
    return db


@pytest.mark.asyncio
async def test_contract_shape_fallback():
    agent = CrmAiAgent(_mock_db(), _user())
    out = await agent.process_message("سلام")
    assert set(out.keys()) == {"text", "widget", "data"}


@pytest.mark.asyncio
async def test_graph_narration_used_when_provider_set():
    agent = CrmAiAgent(_mock_db(), _user())
    with patch("app.ai.graph._llm") as mock_llm, \
         patch("app.ai.graph._resolve_provider", return_value=("gemini", "test-key")):
        mock_llm.return_value.ainvoke = AsyncMock(
            return_value=SimpleNamespace(text=lambda: "پاسخ مدل زبانی")
        )
        out = await agent.process_message("آمار فروش")
    assert out["text"] == "پاسخ مدل زبانی"


@pytest.mark.asyncio
async def test_no_provider_falls_back_to_matcher_text():
    """No configured provider → narrate returns the matcher's canned text."""
    agent = CrmAiAgent(_mock_db(), _user())
    with patch("app.ai.graph._resolve_provider", return_value=None):
        out = await agent.process_message("آمار فروش")
    assert "شاخص‌های مالی" in out["text"]
    assert out["widget"] == "PIPELINE_METRIC"
    assert out["data"] is not None


@pytest.mark.asyncio
async def test_llm_failure_falls_back():
    """LLM raising → matcher fallback text, contract intact (error boundary)."""
    agent = CrmAiAgent(_mock_db(), _user())
    with patch("app.ai.graph._llm", side_effect=RuntimeError("boom")), \
         patch("app.ai.graph._resolve_provider", return_value=("openai", "test-key")):
        out = await agent.process_message("سلام")
    assert "دستیار هوش مصنوعی پیوند" in out["text"]
    assert set(out.keys()) == {"text", "widget", "data"}


def test_resolve_provider_explicit_and_defaults():
    from app.core.config import settings
    from app.ai.agent import _resolve_provider

    with patch.object(settings, "LLM_PROVIDER", "openai"), \
         patch.object(settings, "OPENAI_API_KEY", "k1"), \
         patch.object(settings, "GEMINI_API_KEY", ""):
        assert _resolve_provider() == ("openai", "k1")

    with patch.object(settings, "LLM_PROVIDER", None), \
         patch.object(settings, "OPENAI_API_KEY", ""), \
         patch.object(settings, "GEMINI_API_KEY", "g1"):
        assert _resolve_provider() == ("gemini", "g1")

    with patch.object(settings, "LLM_PROVIDER", None), \
         patch.object(settings, "OPENAI_API_KEY", ""), \
         patch.object(settings, "GEMINI_API_KEY", ""):
        assert _resolve_provider() is None
