"""Trash windowing + purge/restore (audit TEST-08, plan 010 Step 7).

Two layers:
- pure window math (_slice_windows in trash.py — extracted for testability)
- real DB behavior: restore path + purge FK failure (CORRECTNESS-06, fixes planned in plans/016)
"""
import uuid as uuid_mod
from datetime import datetime, timezone

import pytest
from sqlalchemy.exc import IntegrityError

from app.api.trash import _slice_windows

pytestmark = pytest.mark.db


def test_slice_windows_middle_page_crosses_sets():
    """7 customers / 3 leads / 0 deals, page 2 of size 5: leads fill the tail of the window."""
    windows = _slice_windows(7, 3, 0, page=2, page_size=5)
    assert windows == [(5, 2), (0, 3), (0, 0)]


def test_slice_windows_page_beyond_total():
    """A page past all records yields zero counts (offsets may exceed totals —
    SQL offset beyond result size returns nothing; no negative numbers)."""
    windows = _slice_windows(7, 3, 0, page=10, page_size=5)
    assert windows == [(45, 0), (38, 0), (35, 0)]


def test_slice_windows_deals_tail():
    """Window landing inside the deals range: global offset 5 → deal index 5-(2+2)=1."""
    windows = _slice_windows(2, 2, 4, page=2, page_size=5)
    assert windows == [(5, 0), (3, 0), (1, 3)]


def test_slice_windows_first_page_all_customers():
    """One page can span sets: 7 customers + 3 leads fill a size-10 page."""
    windows = _slice_windows(7, 3, 0, page=1, page_size=10)
    assert windows == [(0, 7), (0, 3), (0, 0)]


@pytest.mark.asyncio
async def test_restore_soft_deleted_customer(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    from sqlalchemy import select

    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری سطل بازیافت " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    # soft-delete via the real endpoint
    del_res = await client.delete(f"/api/v1/customers/{cust.id}", headers=manager_headers)
    assert del_res.status_code == 204

    await db_session_commit.refresh(cust)
    assert cust.deleted_at is not None

    # restore via trash endpoint
    restore = await client.post(
        f"/api/v1/trash/customer/{cust.id}/restore", headers=manager_headers
    )
    assert restore.status_code == 200

    await db_session_commit.refresh(cust)
    assert cust.deleted_at is None

    # restored customer is live again in the customers table
    row = (
        await db_session_commit.execute(
            select(Customer).where(Customer.id == cust.id, Customer.deleted_at.is_(None))
        )
    ).scalar_one()
    assert row.id == cust.id


@pytest.mark.asyncio
async def test_purge_customer_with_deal_returns_500_pinned(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Pinning CURRENT behavior: purging a customer that owns a deal hits the
    RESTRICT FK → unhandled IntegrityError → global 500 handler (audit
    CORRECTNESS-06). plans/016 fixes this to a 4xx — flip this test then."""
    from app.core.security import create_access_token
    from app.models.customer import Customer
    from app.models.deal import Deal
    from app.models.user import User, UserRole

    suffix = uuid_mod.uuid4().hex[:8]
    # purge is ADMIN-only — seed a real admin row (get_current_user loads it from DB)
    admin = User(
        phone="0935" + suffix,
        full_name="مدیر ارشد تست " + suffix,
        role=UserRole.ADMIN,
        is_active=True,
    )
    cust = Customer(
        name="مشتری حذف‌ناپذیر " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(admin)
    await db_session_commit.flush()
    cust_admin = Customer(
        name="مشتری حذف‌ناپذیر " + suffix,
        phone="0936" + suffix,
        owner_id=admin.id,
    )
    db_session_commit.add(cust_admin)
    await db_session_commit.flush()  # id assigned at flush, not construction
    deal = Deal(
        title="معامله سرگردان " + suffix,
        customer_id=cust_admin.id,
        owner_id=admin.id,
        value=1000.0,
        last_activity_at=datetime.now(timezone.utc),
    )
    db_session_commit.add(deal)
    await db_session_commit.commit()
    await db_session_commit.refresh(admin)
    await db_session_commit.refresh(cust_admin)
    await db_session_commit.refresh(deal)
    cleanup(admin, cust_admin, deal)  # reverse delete order: deal → customer → admin

    del_res = await client.delete(
        f"/api/v1/customers/{cust_admin.id}",
        headers={"Authorization": f"Bearer {create_access_token(data={'sub': str(admin.id), 'role': admin.role.value})}"},
    )
    assert del_res.status_code == 204

    # pinned: the FK violation escapes the endpoint — the global handler logs it
    # (main.py:133) but Starlette's ServerErrorMiddleware re-raises under ASGITransport,
    # so the client sees the raw IntegrityError. plans/016 fixes this to a 4xx — flip then.
    with pytest.raises(IntegrityError):
        await client.delete(
            f"/api/v1/trash/customer/{cust_admin.id}/purge",
            headers={"Authorization": f"Bearer {create_access_token(data={'sub': str(admin.id), 'role': admin.role.value})}"},
        )
