"""Unit tests for Reporting KPI, Leaderboard date filtering, hide_zero_activity, and CSV export (User Story 5, T069, T070)."""
from datetime import datetime, timezone
import io
import csv
import uuid
import pytest

from app.api.reporting import export_agent_performance_csv, get_agent_performance_leaderboard, get_kpi_dashboard
from app.models.activity import Activity
from app.models.deal import Deal, DealStatus
from app.models.user import User, UserRole
from app.services.reporting_service import ReportingService


def _make_user(role: UserRole, full_name: str = "کاربر تست", phone: str = "09120000001") -> User:
    return User(
        id=uuid.uuid4(),
        phone=phone,
        full_name=full_name,
        email="test@peyvand.ir",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_manager_kpis_date_range_and_monthly_trend(monkeypatch):
    """T069: Manager KPIs include date range and 6-month monthly trend aggregation."""
    now = datetime(2026, 11, 23, 12, 0, tzinfo=timezone.utc)
    from_date = datetime(2026, 11, 1, 0, 0, tzinfo=timezone.utc)
    to_date = datetime(2026, 11, 30, 23, 59, tzinfo=timezone.utc)

    class MockDB:
        def __init__(self):
            self.step = 0

        async def execute(self, q):
            self.step += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step

                def scalar(self):
                    if self.step == 1:
                        return 150_000_000.0  # won revenue
                    if self.step == 2:
                        return 80_000_000.0   # open pipeline value
                    if self.step == 3:
                        return 3              # won count
                    if self.step == 4:
                        return 1              # lost count
                    if self.step == 5:
                        return 10             # active leads
                    if self.step == 6:
                        return 50             # total customers
                    return 0

                def all(self):
                    # For monthly trend deals
                    return [(150_000_000.0, now)]

            return MockRes(self.step)

    # Disable redis caching for unit test
    async def fake_cached_json(key):
        return None

    async def fake_store_json(key, val):
        pass

    monkeypatch.setattr("app.services.reporting_service._cached_json", fake_cached_json)
    monkeypatch.setattr("app.services.reporting_service._store_json", fake_store_json)

    svc = ReportingService(MockDB())
    res = await svc.get_manager_kpis(from_date=from_date, to_date=to_date)

    assert res["total_won_revenue"] == 150_000_000.0
    assert res["total_pipeline_value"] == 80_000_000.0
    assert res["won_deals_count"] == 3
    assert res["lost_deals_count"] == 1
    assert res["win_rate_percentage"] == 75.0
    assert res["date_range"]["from_date"] == from_date.isoformat()
    assert res["date_range"]["to_date"] == to_date.isoformat()
    assert "monthly_trend" in res
    # FR-009: with an explicit range the trend series covers the range months (Nov 2026 → 1 month)
    assert len(res["monthly_trend"]) == 1
    # Period should be formatted as YYYY-MM
    assert res["monthly_trend"][-1]["period"] == "2026-11"
    assert res["monthly_trend"][-1]["label"] == "2026-11"


@pytest.mark.asyncio
async def test_agent_leaderboard_hide_zero_activity(monkeypatch):
    """T069: Leaderboard hide_zero_activity filters out inactive agents."""
    agent_active = _make_user(UserRole.SALES_AGENT, full_name="کارشناس فعال", phone="09121111111")
    agent_zero = _make_user(UserRole.SALES_AGENT, full_name="کارشناس بدون فعالیت", phone="09122222222")

    class MockDB:
        async def execute(self, q):
            sql_str = str(q).lower()
            class MockRes:
                def scalars(self):
                    class MockScalars:
                        def all(s):
                            return [agent_active, agent_zero]
                    return MockScalars()

                def all(self):
                    if "activities" in sql_str:
                        return [(agent_active.id, 5)]
                    if "deals" in sql_str:
                        return [(agent_active.id, DealStatus.WON, 2, 20_000_000.0)]
                    return []

            return MockRes()

    async def fake_cached_json(key):
        return None

    async def fake_store_json(key, val):
        pass

    monkeypatch.setattr("app.services.reporting_service._cached_json", fake_cached_json)
    monkeypatch.setattr("app.services.reporting_service._store_json", fake_store_json)

    svc = ReportingService(MockDB())

    # Without filter: both returned
    all_agents = await svc.get_agent_leaderboard(hide_zero_activity=False)
    assert len(all_agents) == 2

    # With hide_zero_activity=True: only active agent returned
    filtered_agents = await svc.get_agent_leaderboard(hide_zero_activity=True)
    assert len(filtered_agents) == 1
    assert filtered_agents[0]["agent_id"] == str(agent_active.id)
    assert filtered_agents[0]["won_revenue"] == 20_000_000.0
    assert filtered_agents[0]["completed_activities_count"] == 5


@pytest.mark.asyncio
async def test_export_agent_performance_csv(monkeypatch):
    """T070 / T072: GET /reporting/export returns utf-8-sig encoded CSV with correct headers and filename."""
    manager = _make_user(UserRole.SALES_MANAGER)

    class MockReportingService:
        async def get_agent_leaderboard(self, from_date=None, to_date=None, hide_zero_activity=False):
            return [
                {
                    "agent_id": str(uuid.uuid4()),
                    "full_name": "سارا محمدی",
                    "phone": "09123334455",
                    "won_revenue": 500_000_000.0,
                    "won_deals_count": 5,
                    "win_rate_percentage": 71.4,
                    "completed_activities_count": 18,
                }
            ]

    resp = await export_agent_performance_csv(
        from_date=None,
        to_date=None,
        current_user=manager,
        service=MockReportingService(),
    )

    assert resp.status_code == 200
    assert "text/csv" in resp.media_type
    assert 'filename="peyvand_performance_report.csv"' in resp.headers["Content-Disposition"]

    # Check decoded content
    content = resp.body.decode("utf-8-sig")
    reader = csv.reader(io.StringIO(content))
    rows = list(reader)
    assert len(rows) == 2
    assert rows[0] == ["نام کارشناس", "شماره تماس", "مبلغ فروش قطعی (تومان)", "تعداد معامله برنده", "نرخ برد (درصد)", "تعداد فعالیت‌های انجام‌شده"]
    assert rows[1][0] == "سارا محمدی"
    assert rows[1][1] == "09123334455"
    assert rows[1][2] == "500000000.0"
    assert rows[1][3] == "5"
    assert rows[1][4] == "71.4"
    assert rows[1][5] == "18"
