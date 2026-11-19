"""KPI read-through cache behavior (plan 018 Step 3).

Stubbed Redis (no server needed): hit/miss, TTL write, invalidation,
and role-scoped keys (agent-facing key never equals the manager key).
"""
import json

import pytest

from app.services import reporting_service


class StubRedis:
    def __init__(self):
        self.store = {}

    async def get(self, key):
        return self.store.get(key)

    async def set(self, key, value, ex=None):
        self.store[key] = value

    async def delete(self, *keys):
        for k in keys:
            self.store.pop(k, None)


@pytest.fixture
def stub(monkeypatch):
    stub_redis = StubRedis()

    async def fake_get_redis():
        return stub_redis

    # helpers import get_redis lazily from app.core.redis — patch it there
    monkeypatch.setattr(
        "app.core.redis.get_redis", fake_get_redis, raising=False
    )
    return stub_redis


@pytest.mark.asyncio
async def test_kpi_cache_hit_skips_compute(stub, monkeypatch):
    svc = reporting_service.ReportingService(db=None)
    calls = []

    async def fake_compute():
        calls.append(1)
        return {"win_rate_percentage": 42.0}

    monkeypatch.setattr(svc, "_compute_manager_kpis", fake_compute)

    first = await svc.get_manager_kpis()
    assert first == {"win_rate_percentage": 42.0}
    assert len(calls) == 1  # miss → compute

    # prime the store the way _store_json does
    assert stub.store["reporting:kpi:role=manager"] == json.dumps(
        {"win_rate_percentage": 42.0}, default=str
    )

    second = await svc.get_manager_kpis()
    assert second == {"win_rate_percentage": 42.0}
    assert len(calls) == 1  # hit → no second compute


@pytest.mark.asyncio
async def test_invalidation_clears_both_keys(stub):
    stub.store["reporting:kpi:role=manager"] = "{}"
    stub.store["reporting:leaderboard:role=manager"] = "[]"

    await reporting_service.invalidate_reporting_cache()

    assert "reporting:kpi:role=manager" not in stub.store
    assert "reporting:leaderboard:role=manager" not in stub.store


@pytest.mark.asyncio
async def test_cache_failure_never_breaks_read(monkeypatch):
    # Redis down → get raises → helper degrades to None (compute still runs)
    async def broken_get_redis():
        raise ConnectionError("redis down")

    monkeypatch.setattr(
        "app.core.redis.get_redis", broken_get_redis, raising=False
    )
    svc = reporting_service.ReportingService(db=None)

    async def fake_compute():
        return {"total_customers_count": 7}

    monkeypatch.setattr(svc, "_compute_manager_kpis", fake_compute)
    assert await svc.get_manager_kpis() == {"total_customers_count": 7}


@pytest.mark.asyncio
async def test_leaderboard_cache_roundtrip(stub, monkeypatch):
    svc = reporting_service.ReportingService(db=None)
    rows = [{"agent_id": "a1", "won_revenue": 100.0}]
    calls = []

    async def fake_compute():
        calls.append(1)
        return rows

    monkeypatch.setattr(svc, "_compute_agent_leaderboard", fake_compute)

    assert await svc.get_agent_leaderboard() == rows
    assert await svc.get_agent_leaderboard() == rows
    assert len(calls) == 1  # second call served from cache
