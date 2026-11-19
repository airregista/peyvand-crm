"""RBAC consistency regression tests (audit SEC-05/10)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.ai.tools import get_kpi_tool
from app.models.user import User, UserRole


def _user(role: UserRole) -> User:
    u = User(full_name="t", phone="09360000000", role=role, is_active=True)
    u.id = uuid_mod.uuid4()
    return u


@pytest.mark.asyncio
async def test_kpi_tool_denies_agent():
    svc_db = AsyncMock()
    agent = _user(UserRole.SALES_AGENT)
    out = await get_kpi_tool(svc_db, agent)
    assert out["won_revenue"] is None          # no numbers for agents
    assert out["pipeline_value"] is None
    svc_db.execute.assert_not_called()          # no aggregate query ran


@pytest.mark.asyncio
async def test_kpi_tool_allows_manager():
    svc_db = AsyncMock()
    res = MagicMock()
    res.scalar.return_value = 1000
    svc_db.execute.return_value = res
    mgr = _user(UserRole.SALES_MANAGER)
    out = await get_kpi_tool(svc_db, mgr)
    assert out["won_revenue"] == 1000.0
    assert out["pipeline_value"] == 1000.0
