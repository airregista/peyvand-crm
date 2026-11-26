"""Unit tests for Admin User Management API and UserService (User Story 3, T043)."""
import uuid
import pytest
from fastapi import HTTPException

from app.api.auth import (
    approve_user,
    create_user_admin,
    delete_user_admin,
    list_users_admin,
    update_user_admin,
)
from app.models.user import User, UserRole
from app.schemas.auth import UserApprovalRequest, UserCreateRequest, UserUpdateRequest
from app.services.user_service import UserService


def _make_user(
    role: UserRole,
    is_active: bool = True,
    user_id: uuid.UUID | None = None,
    phone: str = "09120000001",
) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone=phone,
        full_name="کاربر تست",
        email="test@peyvand.ir",
        role=role,
        is_active=is_active,
    )


@pytest.mark.asyncio
async def test_list_all_users_for_admin():
    """T043 / T046: Admin gets paginated users with active/pending counts."""
    admin = _make_user(UserRole.ADMIN, is_active=True, phone="09120000001")
    agent = _make_user(UserRole.SALES_AGENT, is_active=False, phone="09120000002")

    class MockDB:
        def __init__(self):
            self.step = 0

        async def execute(self, q):
            self.step += 1
            step = self.step

            class MockRes:
                def scalar(self):
                    return 2

                def scalars(self):
                    class MockScalars:
                        def all(s):
                            return [admin, agent]
                    return MockScalars()

                def one(self):
                    assert step == 3
                    return (1, 1)

            return MockRes()

    svc = UserService(MockDB())
    res = await svc.list_users(page=1, page_size=20)
    assert res.total == 2
    assert res.page == 1
    assert res.page_size == 20
    assert res.total_pages == 1
    assert res.counts.active == 1
    assert res.counts.pending == 1
    assert len(res.items) == 2
    assert res.items[0].role == "admin"
    assert res.items[1].role == "sales_agent"
    assert res.items[1].is_active is False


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


@pytest.mark.asyncio
async def test_approve_user_with_role_and_404_missing():
    """T005 / FR-001: approve_user filters deleted_at IS NULL, updates role + is_active, and 404s when missing."""
    admin = _make_user(UserRole.ADMIN)
    pending = _make_user(UserRole.SALES_AGENT, is_active=False, phone="09120000099")
    captured_sql: list[str] = []

    class MockDB:
        def __init__(self, target):
            self.target = target

        async def execute(self, q):
            captured_sql.append(str(q).lower())
            target = self.target

            class MockRes:
                def scalar_one_or_none(self):
                    return target
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    res = await approve_user(
        user_id=pending.id,
        payload=UserApprovalRequest(is_active=True, role=UserRole.SALES_MANAGER),
        db=MockDB(pending),
        current_user=admin,
    )
    assert res.is_active is True
    assert res.role == "sales_manager"
    assert "deleted_at is null" in captured_sql[0]

    with pytest.raises(HTTPException) as exc:
        await approve_user(
            user_id=uuid.uuid4(),
            payload=UserApprovalRequest(is_active=True),
            db=MockDB(None),
            current_user=admin,
        )
    assert exc.value.status_code == 404
    assert exc.value.detail == "کاربر یافت نشد"


@pytest.mark.asyncio
async def test_create_user_admin_success_and_409_duplicate():
    """T045 / FR-037: POST /auth/users creates active user or raises 409 on duplicate phone."""
    admin = _make_user(UserRole.ADMIN)

    class MockDB:
        def __init__(self, existing=None):
            self.existing = existing
            self.added = []

        def add(self, obj):
            obj.id = uuid.uuid4()
            self.added.append(obj)

        async def execute(self, q):
            existing = self.existing

            class MockRes:
                def scalar_one_or_none(self):
                    return existing
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    payload = UserCreateRequest(phone="09127778899", full_name="کاربر جدید", role=UserRole.SALES_MANAGER)
    created = await create_user_admin(payload=payload, db=MockDB(None), current_user=admin)
    assert created.is_active is True
    assert created.role == "sales_manager"
    assert created.phone == "09127778899"

    with pytest.raises(HTTPException) as exc:
        await create_user_admin(payload=payload, db=MockDB(_make_user(UserRole.SALES_AGENT)), current_user=admin)
    assert exc.value.status_code == 409
    assert "قبلاً ثبت شده است" in exc.value.detail


@pytest.mark.asyncio
async def test_delete_user_self_deps_409_and_hard_delete():
    """T045 / FR-036: DELETE /auth/users blocks self (400), blocks any of 7 deps (409), hard-deletes 0-dep users."""
    admin = _make_user(UserRole.ADMIN)
    target = _make_user(UserRole.SALES_AGENT, is_active=False, phone="09128889900")

    class MockDB:
        def __init__(self, found_user, dep_counts):
            self.found_user = found_user
            self.dep_counts = dep_counts
            self.deleted = []
            self.step = 0

        async def execute(self, q):
            self.step += 1
            if self.step == 1:
                u = self.found_user
                return type("MockRes", (), {"scalar_one_or_none": lambda s: u})()
            counts = self.dep_counts
            return type("MockRes", (), {"one": lambda s: counts})()

        async def delete(self, obj):
            self.deleted.append(obj)

        async def commit(self):
            pass

    # 1. Self-delete -> 400
    with pytest.raises(HTTPException) as self_exc:
        await delete_user_admin(user_id=admin.id, db=MockDB(admin, (0, 0, 0, 0, 0, 0, 0)), current_user=admin)
    assert self_exc.value.status_code == 400

    # 2. Has dependencies across 7 tables -> 409 with Persian counts
    with pytest.raises(HTTPException) as dep_exc:
        await delete_user_admin(user_id=target.id, db=MockDB(target, (2, 1, 0, 3, 4, 1, 2)), current_user=admin)
    assert dep_exc.value.status_code == 409
    for label in ("2 سرنخ", "1 مشتری", "3 معامله", "4 فعالیت", "1 قانون اتومیشن", "2 کمپین"):
        assert label in dep_exc.value.detail

    # 3. Zero dependencies -> hard delete
    db_zero = MockDB(target, (0, 0, 0, 0, 0, 0, 0))
    res = await delete_user_admin(user_id=target.id, db=db_zero, current_user=admin)
    assert db_zero.deleted == [target]
    assert "حذف شد" in res["message"]
