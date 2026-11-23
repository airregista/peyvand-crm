"""Tests for System Settings API and SystemSettingService (Phase 2, T010, T013, T021)."""
from datetime import datetime, timezone
import uuid
import pytest
from fastapi import HTTPException

from app.api.system_settings import list_system_settings, update_system_setting
from app.models.system_setting import SystemSetting
from app.models.user import User, UserRole
from app.schemas.system_setting import SystemSettingUpdateRequest
from app.services.system_setting_service import SystemSettingService


def _make_user(role: UserRole) -> User:
    return User(
        id=uuid.uuid4(),
        phone="09121111111",
        full_name="کاربر تست",
        email="test@peyvand.ir",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_system_setting_service_default_fallback():
    """T010: SystemSettingService falls back to default 50,000,000 when DB and cache have no record."""
    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return None
            return MockRes()

    svc = SystemSettingService(MockDB())
    async def _mock_none(*args, **kwargs):
        return None
    svc._get_cached_setting = _mock_none  # type: ignore

    quota = await svc.get_default_monthly_quota()
    assert quota == 50_000_000.0


@pytest.mark.asyncio
async def test_system_setting_service_read_from_db():
    """T010: SystemSettingService reads setting from DB if present."""
    setting = SystemSetting(
        id=uuid.uuid4(),
        key="default_monthly_quota",
        value={"amount": 75000000.0, "currency": "toman"},
        description="سهمیه پیش‌فرض تستی",
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return setting
            return MockRes()

    svc = SystemSettingService(MockDB())
    async def _mock_none(*args, **kwargs):
        return None
    svc._get_cached_setting = _mock_none  # type: ignore
    svc._set_cached_setting = _mock_none  # type: ignore

    quota = await svc.get_default_monthly_quota()
    assert quota == 75_000_000.0


@pytest.mark.asyncio
async def test_system_setting_service_update_not_found():
    """T010: Updating a non-existent setting raises 404 with Persian detail."""
    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return None
            return MockRes()

    svc = SystemSettingService(MockDB())
    with pytest.raises(HTTPException) as exc_info:
        await svc.update_setting("non_existent_key", value={"test": 1})

    assert exc_info.value.status_code == 404
    assert "تنظیمات سیستمی مورد نظر یافت نشد" in exc_info.value.detail


@pytest.mark.asyncio
async def test_system_setting_service_update_success(monkeypatch):
    """T010: Updating setting updates value, commits, invalidates cache, and publishes event."""
    setting = SystemSetting(
        id=uuid.uuid4(),
        key="default_monthly_quota",
        value={"amount": 50000000.0, "currency": "toman"},
    )
    committed = False

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return setting
            return MockRes()

        async def commit(self):
            nonlocal committed
            committed = True

        async def refresh(self, obj):
            pass

    published_events = []

    async def mock_publish(scope: str):
        published_events.append(scope)

    monkeypatch.setattr("app.services.reporting_service.publish_reporting_event", mock_publish)

    svc = SystemSettingService(MockDB())
    async def _mock_none(*args, **kwargs):
        return None
    svc._invalidate_cached_setting = _mock_none  # type: ignore

    updated = await svc.update_setting(
        key="default_monthly_quota",
        value={"amount": 60000000.0, "currency": "toman"},
        description="توضیح جدید",
    )

    assert committed is True
    assert updated.value["amount"] == 60000000.0
    assert updated.description == "توضیح جدید"
    assert "settings" in published_events


@pytest.mark.asyncio
async def test_system_settings_api_admin_list():
    """T013: Admin can list system settings."""
    admin = _make_user(UserRole.ADMIN)
    setting = SystemSetting(
        id=uuid.uuid4(),
        key="default_monthly_quota",
        value={"amount": 50000000.0, "currency": "toman"},
        description="سهمیه پیش‌فرض",
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    class MockService:
        async def get_all_settings(self):
            return [setting]

    res = await list_system_settings(current_user=admin, service=MockService())  # type: ignore
    assert len(res) == 1
    assert res[0].key == "default_monthly_quota"


@pytest.mark.asyncio
async def test_system_settings_api_admin_update():
    """T013: Admin can update system setting via PUT."""
    admin = _make_user(UserRole.ADMIN)
    setting = SystemSetting(
        id=uuid.uuid4(),
        key="default_monthly_quota",
        value={"amount": 50000000.0, "currency": "toman"},
        description="سهمیه پیش‌فرض",
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    class MockService:
        async def get_setting(self, key):
            return setting if key == "default_monthly_quota" else None

        async def update_setting(self, key, value, description, updated_by_id):
            setting.value = value
            setting.description = description
            return setting

    payload = SystemSettingUpdateRequest(
        value={"amount": 80000000.0, "currency": "toman"},
        description="مقدار به‌روز",
    )
    res = await update_system_setting(
        key="default_monthly_quota",
        payload=payload,
        current_user=admin,
        service=MockService(),  # type: ignore
    )
    assert res.value["amount"] == 80000000.0
