"""Unit tests for Admin User Management API and UserService (User Story 3, T043)."""
import uuid
import pytest
from fastapi import HTTPException

from app.api.auth import list_users_admin, update_user_admin
from app.models.user import User, UserRole
from app.schemas.auth import UserUpdateRequest
from app.services.user_service import UserService


def _make_user(role: UserRole, is_active: bool = True, user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09120000001",
        full_name="کاربر تست",
        email="test@peyvand.ir",
        role=role,
        is_active=is_active,
    )


@pytest.mark.asyncio
async def test_list_all_users_for_admin():
    """T043: Admin can list all users in the system."""
    admin = _make_user(UserRole.ADMIN)
    agent = _make_user(UserRole.SALES_AGENT, is_active=False)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalars(self):
                    class MockScalars:
                        def all(s):
                            return [admin, agent]
                    return MockScalars()
            return MockRes()

    svc = UserService(MockDB())
    users = await svc.get_all_users()
    assert len(users) == 2
    assert users[0].role == "admin"
    assert users[1].role == "sales_agent"
    assert users[1].is_active is False


@pytest.mark.asyncio
async def test_update_user_role_and_status():
    """T043: Admin can update another user's role and is_active status."""
    admin = _make_user(UserRole.ADMIN)
    target_user = _make_user(UserRole.SALES_AGENT, is_active=True)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return target_user
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    svc = UserService(MockDB())
    payload = UserUpdateRequest(role=UserRole.SALES_MANAGER, is_active=False)
    updated = await svc.update_user_role_and_status(target_user.id, payload, current_user=admin)

    assert updated.role == "sales_manager"
    assert updated.is_active is False
    assert target_user.role == UserRole.SALES_MANAGER
    assert target_user.is_active is False


@pytest.mark.asyncio
async def test_prevent_admin_self_deactivation():
    """T043 / T047: Admin attempting to deactivate their own account receives 400 Bad Request."""
    admin = _make_user(UserRole.ADMIN)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return admin
            return MockRes()

    svc = UserService(MockDB())
    payload = UserUpdateRequest(is_active=False)

    with pytest.raises(HTTPException) as exc:
        await svc.update_user_role_and_status(admin.id, payload, current_user=admin)

    assert exc.value.status_code == 400
    assert "امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد" in exc.value.detail


@pytest.mark.asyncio
async def test_prevent_admin_self_role_demotion():
    """T043 / T047: Admin attempting to demote their own role receives 400 Bad Request."""
    admin = _make_user(UserRole.ADMIN)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return admin
            return MockRes()

    svc = UserService(MockDB())
    payload = UserUpdateRequest(role=UserRole.SALES_AGENT)

    with pytest.raises(HTTPException) as exc:
        await svc.update_user_role_and_status(admin.id, payload, current_user=admin)

    assert exc.value.status_code == 400
    assert "امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد" in exc.value.detail


@pytest.mark.asyncio
async def test_update_user_not_found_404():
    """T043: Updating a non-existent user raises 404 Not Found."""
    admin = _make_user(UserRole.ADMIN)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return None
            return MockRes()

    svc = UserService(MockDB())
    payload = UserUpdateRequest(is_active=True)

    with pytest.raises(HTTPException) as exc:
        await svc.update_user_role_and_status(uuid.uuid4(), payload, current_user=admin)

    assert exc.value.status_code == 404
    assert "کاربر مورد نظر یافت نشد" in exc.value.detail
