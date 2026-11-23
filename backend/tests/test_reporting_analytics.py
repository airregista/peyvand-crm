"""Tests for Role-Based Analytics Endpoints, Calculations, and RBAC Guards (T014, T021, T029b, T034b)."""
from datetime import datetime, timedelta, timezone
import uuid
import pytest
from fastapi import HTTPException

from app.api.reporting import (
    get_admin_executive,
    get_lead_sources,
    get_lost_reasons,
    get_my_activity_breakdown,
    get_personal_target,
    get_pipeline_funnel,
    get_pipeline_health,
    get_team_performance,
    update_user_quota,
)
from app.models.activity import Activity, ActivityType
from app.models.deal import Deal, DealStatus, Pipeline, PipelineStage
from app.models.lead import Lead, LeadStatus
from app.models.user import User, UserRole
from app.schemas.reporting import UserQuotaUpdateRequest
from app.services.reporting_service import ReportingService, ensure_utc, gregorian_to_jalali, jalali_to_gregorian


def _make_user(role: UserRole, user_id: uuid.UUID | None = None, full_name: str = "کاربر تست", quota: float | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09121111111",
        full_name=full_name,
        email="test@peyvand.ir",
        role=role,
        is_active=True,
        monthly_quota=quota,
    )


def _make_pipeline_with_stages():
    p = Pipeline(id=uuid.uuid4(), title="کاریز تستی", is_default=True)
    s1 = PipelineStage(id=uuid.uuid4(), pipeline_id=p.id, title="تماس اولیه", order_index=0, rotten_days=7)
    s2 = PipelineStage(id=uuid.uuid4(), pipeline_id=p.id, title="مذاکره", order_index=1, rotten_days=5)
    s3 = PipelineStage(id=uuid.uuid4(), pipeline_id=p.id, title="بسته شده برنده", order_index=2, rotten_days=0)
    p.stages = [s1, s2, s3]
    return p, [s1, s2, s3]


@pytest.mark.asyncio
async def test_funnel_calculation():
    """T015: Funnel calculates pass-through rate, drop-off rate, and conversion accurately."""
    p, (s1, s2, s3) = _make_pipeline_with_stages()
    now = datetime.now(timezone.utc)

    # 10 deals in s1, 6 in s2, 3 in s3
    d1 = [Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s1.id, value=1000.0, status=DealStatus.OPEN, created_at=now) for _ in range(10)]
    d2 = [Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s2.id, value=2000.0, status=DealStatus.OPEN, created_at=now) for _ in range(6)]
    d3 = [Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s3.id, value=3000.0, status=DealStatus.WON, created_at=now) for _ in range(3)]
    all_deals = d1 + d2 + d3

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(s):
                    return p
                def scalars(s):
                    class MockScalars:
                        def all(ss):
                            return all_deals
                    return MockScalars()
            return MockRes()

    svc = ReportingService(MockDB())
    funnel = await svc.get_pipeline_funnel(pipeline_id=p.id)

    assert funnel.total_deals == 19
    assert len(funnel.stages) == 3
    # Stage 1: 10 deals, pass to stage 2 (6 deals) -> 60% pass, 40% drop
    assert funnel.stages[0].deals_count == 10
    assert funnel.stages[0].pass_through_rate == 60.0
    assert funnel.stages[0].drop_off_rate == 40.0
    # Stage 2: 6 deals, pass to stage 3 (3 deals) -> 50% pass, 50% drop
    assert funnel.stages[1].deals_count == 6
    assert funnel.stages[1].pass_through_rate == 50.0
    assert funnel.stages[1].drop_off_rate == 50.0
    # Stage 3: last stage -> 100% pass, 0% drop
    assert funnel.stages[2].deals_count == 3
    assert funnel.stages[2].pass_through_rate == 100.0
    assert funnel.stages[2].drop_off_rate == 0.0
    # Overall conversion: 3 / 10 * 100 = 30.0%
    assert funnel.overall_conversion_rate == 30.0


@pytest.mark.asyncio
async def test_pipeline_health_rotting_calculation():
    """T016: Pipeline health identifies rotten deals based on stage.rotten_days threshold."""
    p, (s1, s2, s3) = _make_pipeline_with_stages()
    now = datetime.now(timezone.utc)

    # s1 has rotten_days=7. Create 1 fresh deal (2 days old) and 1 rotten deal (10 days old)
    fresh_deal = Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s1.id, value=100000.0, status=DealStatus.OPEN, last_activity_at=now - timedelta(days=2))
    rotten_deal = Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s1.id, value=250000.0, status=DealStatus.OPEN, last_activity_at=now - timedelta(days=10))
    # s3 has rotten_days=0 (rotten analysis disabled)
    disabled_deal = Deal(id=uuid.uuid4(), pipeline_id=p.id, stage_id=s3.id, value=50000.0, status=DealStatus.OPEN, last_activity_at=now - timedelta(days=30))

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(s):
                    return p
                def scalars(s):
                    class MockScalars:
                        def all(ss):
                            return [fresh_deal, rotten_deal, disabled_deal]
                    return MockScalars()
            return MockRes()

    svc = ReportingService(MockDB())
    health = await svc.get_pipeline_health(pipeline_id=p.id)

    assert health.total_open_deals == 3
    assert health.total_rotten_deals == 1
    assert health.total_rotten_value == 250000.0
    # Stage 1 health
    s1_metric = health.stages[0]
    assert s1_metric.total_deals == 2
    assert s1_metric.rotten_deals_count == 1
    assert s1_metric.healthy_deals_count == 1
    assert s1_metric.rotting_percentage == 50.0
    # Stage 3 health (disabled)
    s3_metric = health.stages[2]
    assert s3_metric.total_deals == 1
    assert s3_metric.rotten_deals_count == 0
    assert s3_metric.rotting_percentage == 0.0


@pytest.mark.asyncio
async def test_personal_target_with_fallback_and_status(monkeypatch):
    """T021, T022: Personal target falls back to default quota and computes deterministic status."""
    agent = _make_user(UserRole.SALES_AGENT, quota=None)  # None quota -> fallback to 50M
    now = datetime.now(timezone.utc)

    # Agent won 35,000,000 this month
    won_deal = Deal(id=uuid.uuid4(), owner_id=agent.id, value=35_000_000.0, status=DealStatus.WON, created_at=now)

    class MockDB:
        def __init__(self):
            self.count = 0
        async def execute(self, q):
            self.count += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step
                def scalar_one_or_none(s):
                    return agent
                def scalars(s):
                    class MockScalars:
                        def all(ss):
                            return [won_deal]
                    return MockScalars()
            return MockRes(self.count)

    svc = ReportingService(MockDB())

    async def mock_quota():
        return 50_000_000.0

    monkeypatch.setattr("app.services.system_setting_service.SystemSettingService.get_default_monthly_quota", lambda s: mock_quota())

    target = await svc.get_personal_target(user_id=agent.id)

    assert target.monthly_quota == 50_000_000.0
    assert target.is_custom_quota is False
    assert target.won_revenue == 35_000_000.0
    assert target.won_deals_count == 1
    assert target.target_progress_percentage == 70.0
    assert target.status in ["achieved", "on_track", "behind"]


@pytest.mark.asyncio
async def test_update_user_quota_rbac_and_boundaries():
    """T021, T025: Manager can only update sales_agent quota; updating admin/manager rejected with 403."""
    manager = _make_user(UserRole.SALES_MANAGER)
    admin = _make_user(UserRole.ADMIN)
    agent = _make_user(UserRole.SALES_AGENT)

    # 1. Manager updating Admin quota -> 403 Forbidden
    class MockDB1:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(s):
                    return admin
            return MockRes()

    payload = UserQuotaUpdateRequest(monthly_quota=80000000.0)
    with pytest.raises(HTTPException) as exc_info:
        await update_user_quota(user_id=admin.id, payload=payload, current_user=manager, db=MockDB1())  # type: ignore

    assert exc_info.value.status_code == 403
    assert "مدیر فروش صرفاً مجاز به تعیین سهمیه کارشناسان فروش است" in exc_info.value.detail

    # 2. Manager updating Sales Agent quota -> Success 200
    committed = False
    class MockDB2:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(s):
                    return agent
            return MockRes()
        async def commit(self):
            nonlocal committed
            committed = True
        async def refresh(self, obj):
            pass

    res = await update_user_quota(user_id=agent.id, payload=payload, current_user=manager, db=MockDB2())  # type: ignore
    assert committed is True
    assert res.monthly_quota == 80000000.0
    assert res.user_id == agent.id


@pytest.mark.asyncio
async def test_lost_reasons_and_lead_sources():
    """T030, T031: Lost reasons breakdown and lead sources conversion distribution."""
    now = datetime.now(timezone.utc)
    d1 = Deal(id=uuid.uuid4(), status=DealStatus.LOST, lost_reason_category="قیمت بالا", value=1000.0, created_at=now)
    d2 = Deal(id=uuid.uuid4(), status=DealStatus.LOST, lost_reason_category="قیمت بالا", value=2000.0, created_at=now)
    d3 = Deal(id=uuid.uuid4(), status=DealStatus.LOST, lost_reason_category="خرید از رقیب", value=3000.0, created_at=now)

    l1 = Lead(id=uuid.uuid4(), source="وب‌سایت", status=LeadStatus.CONVERTED, created_at=now)
    l2 = Lead(id=uuid.uuid4(), source="وب‌سایت", status=LeadStatus.NEW, created_at=now)
    l3 = Lead(id=uuid.uuid4(), source="نمایشگاه", status=LeadStatus.NEW, created_at=now)

    class MockDB:
        def __init__(self):
            self.step = 0
        async def execute(self, q):
            self.step += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step
                def scalars(s):
                    class MockScalars:
                        def all(ss):
                            if s.step == 1:
                                return [d1, d2, d3]
                            return [l1, l2, l3]
                    return MockScalars()
            return MockRes(self.step)

    svc = ReportingService(MockDB())
    lost_reasons = await svc.get_lost_reasons_breakdown()
    assert len(lost_reasons) == 2
    assert lost_reasons[0].reason == "قیمت بالا"
    assert lost_reasons[0].count == 2
    assert lost_reasons[0].total_lost_value == 3000.0
    assert lost_reasons[0].percentage == 66.7

    lead_sources = await svc.get_lead_sources_distribution()
    assert len(lead_sources) == 2
    web_source = next(s for s in lead_sources if s.source == "وب‌سایت")
    assert web_source.total_leads == 2
    assert web_source.converted_leads == 1
    assert web_source.conversion_rate_percentage == 50.0


@pytest.mark.asyncio
async def test_admin_executive_metrics():
    """T035: Admin executive metrics calculate YTD revenue, open value, and platform health status."""
    now = datetime.now(timezone.utc)
    agent = _make_user(UserRole.SALES_AGENT)
    won_deal = Deal(id=uuid.uuid4(), status=DealStatus.WON, value=500_000_000.0, created_at=now)
    open_deal = Deal(id=uuid.uuid4(), status=DealStatus.OPEN, value=800_000_000.0, created_at=now, last_activity_at=now)
    activity = Activity(id=uuid.uuid4(), assigned_to_id=agent.id, created_at=now, updated_at=now)

    class MockDB:
        def __init__(self):
            self.step = 0
        async def execute(self, q):
            self.step += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step
                def scalars(s):
                    class MockScalars:
                        def all(ss):
                            if s.step == 1:
                                return [won_deal]  # won deals ytd
                            if s.step == 2:
                                return [open_deal]  # open deals
                            if s.step == 3:
                                return [activity]   # recent activities
                            if s.step == 4:
                                return [agent]      # user objects
                            return []
                    return MockScalars()
            return MockRes(self.step)

    svc = ReportingService(MockDB())
    metrics = await svc.get_admin_executive_metrics()

    assert metrics.total_won_revenue_ytd == 500_000_000.0
    assert metrics.total_open_pipeline_value == 800_000_000.0
    assert metrics.active_users_7d_count == 1
    assert metrics.system_health_status == "healthy"
    assert len(metrics.monthly_trends) >= 1
    assert len(metrics.user_adoption) == 1
    assert metrics.user_adoption[0].actions_count_7d == 1
