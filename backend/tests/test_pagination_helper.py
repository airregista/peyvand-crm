"""Shared paginate() helper (plan 019, audit TECH-04).

DB-backed: runs the real count→slice flow against the dev database via the
customers list path (list_customers) and checks the pagination contract.
"""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_paginate_helper_returns_contract(client, db_session_commit, seeded_users, manager_headers, cleanup):
    """list_customers (paginate-backed) returns the full PaginatedResponse shape
    and page_size is honored."""
    from app.models.customer import Customer
    from tests.conftest import unique_digits

    suffix = unique_digits()
    rows = [
        Customer(name=f"مشتری صفحه‌بندی {suffix} {i}", phone=f"0937{suffix[:6]}{i}", owner_id=seeded_users["manager"].id)
        for i in range(5)
    ]
    db_session_commit.add_all(rows)
    await db_session_commit.commit()
    for r in rows:
        await db_session_commit.refresh(r)
    cleanup(*rows)

    res = await client.get(
        "/api/v1/customers?page=1&page_size=2&search=" + suffix, headers=manager_headers
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 5
    assert body["page"] == 1
    assert body["page_size"] == 2
    assert body["total_pages"] == 3
    assert len(body["items"]) == 2
