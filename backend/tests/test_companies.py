"""Unit tests for Company CRUD, search, contact dependency check, and trash operations (User Story 2, T023)."""
from datetime import datetime, timezone
import uuid
import pytest
from fastapi import HTTPException

from app.api.trash import list_trash_items, purge_trash_item, restore_trash_item
from app.models.customer import Company, Customer
from app.models.user import User, UserRole
from app.schemas.customer import CompanyUpdate
from app.services.customer_service import CustomerService


def _make_user(role: UserRole, user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09120000001",
        full_name="کاربر تست",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_update_company_by_owner_or_manager():
    """T023: Company owner or sales manager can update company details."""
    owner = _make_user(UserRole.SALES_AGENT)
    now = datetime.now(timezone.utc)
    company = Company(
        id=uuid.uuid4(),
        name="شرکت رایانش ابری پایتخت",
        industry="فناوری اطلاعات",
        phone="02188776655",
        website="https://rayanesh.ir",
        address="تهران",
        owner_id=owner.id,
        created_at=now,
        updated_at=now,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return company
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    svc = CustomerService(MockDB())
    payload = CompanyUpdate(name="شرکت بین‌المللی رایانش ابری پایتخت", industry="زیرساخت ابری")
    updated = await svc.update_company(company.id, payload, current_user=owner)

    assert updated.name == "شرکت بین‌المللی رایانش ابری پایتخت"
    assert updated.industry == "زیرساخت ابری"


@pytest.mark.asyncio
async def test_update_company_by_unauthorized_agent_403():
    """T023: An agent attempting to update another agent's company gets 403 Forbidden."""
    owner = _make_user(UserRole.SALES_AGENT)
    other = _make_user(UserRole.SALES_AGENT)
    company = Company(
        id=uuid.uuid4(),
        name="شرکت تست",
        owner_id=owner.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return company
            return MockRes()

    svc = CustomerService(MockDB())
    payload = CompanyUpdate(name="تغییر نام")

    with pytest.raises(HTTPException) as exc:
        await svc.update_company(company.id, payload, current_user=other)

    assert exc.value.status_code == 403
    assert "ویرایش این شرکت" in exc.value.detail


@pytest.mark.asyncio
async def test_delete_company_with_active_contacts_409():
    """T023: Attempting to delete a company with active contacts raises 409 Conflict."""
    manager = _make_user(UserRole.SALES_MANAGER)
    company = Company(
        id=uuid.uuid4(),
        name="شرکت داده‌پردازان",
        owner_id=manager.id,
    )

    class MockDB:
        def __init__(self):
            self.call_count = 0

        async def execute(self, q):
            self.call_count += 1
            class MockRes:
                def scalar_one_or_none(inner_self):
                    return company
                def scalar(inner_self):
                    return 3  # 3 active contacts
            return MockRes()

    svc = CustomerService(MockDB())

    with pytest.raises(HTTPException) as exc:
        await svc.delete_company(company.id, current_user=manager)

    assert exc.value.status_code == 409
    assert "مخاطب فعال است" in exc.value.detail


@pytest.mark.asyncio
async def test_delete_company_happy_path_204():
    """T023: Deleting a company without active contacts sets deleted_at."""
    manager = _make_user(UserRole.SALES_MANAGER)
    company = Company(
        id=uuid.uuid4(),
        name="شرکت بدون مخاطب",
        owner_id=manager.id,
        deleted_at=None,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(inner_self):
                    return company
                def scalar(inner_self):
                    return 0  # 0 contacts
            return MockRes()

        async def commit(self):
            pass

    svc = CustomerService(MockDB())
    await svc.delete_company(company.id, current_user=manager)

    assert company.deleted_at is not None


@pytest.mark.asyncio
async def test_trash_company_operations():
    """T023 / T032b: Company trash listing, restore, and purge contact check."""
    manager = _make_user(UserRole.SALES_MANAGER)
    admin = _make_user(UserRole.ADMIN)
    now = datetime.now(timezone.utc)
    deleted_co = Company(
        id=uuid.uuid4(),
        name="شرکت پاک‌شده",
        industry="فناوری",
        owner_id=manager.id,
        deleted_at=now,
    )

    # 1. Listing with entity_type="company"
    class MockListDB:
        async def execute(self, q):
            class MockRes:
                def scalar(inner_self):
                    return 1
                def scalars(inner_self):
                    class MockScalars:
                        def all(s):
                            return [deleted_co]
                    return MockScalars()
            return MockRes()

    list_res = await list_trash_items(page=1, page_size=50, entity_type="company", db=MockListDB(), current_user=manager)
    assert list_res["total"] == 1
    assert len(list_res["items"]) == 1
    assert list_res["items"][0]["entity_type"] == "company"
    assert list_res["items"][0]["title"] == "شرکت پاک‌شده"

    # 2. Restore
    class MockRestoreDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(inner_self):
                    return deleted_co
            return MockRes()

        async def commit(self):
            pass

    restore_res = await restore_trash_item("company", deleted_co.id, db=MockRestoreDB(), current_user=manager)
    assert restore_res["status"] == "success"
    assert deleted_co.deleted_at is None

    # 3. Purge with active contact guard
    deleted_co.deleted_at = now

    class MockPurgeDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(inner_self):
                    return deleted_co
                def scalar(inner_self):
                    return 2  # 2 active contacts
            return MockRes()

        async def delete(self, obj):
            pass

        async def commit(self):
            pass

    with pytest.raises(HTTPException) as exc:
        await purge_trash_item("company", deleted_co.id, db=MockPurgeDB(), current_user=admin)

    assert exc.value.status_code == 409
    assert "مخاطب فعال است" in exc.value.detail
