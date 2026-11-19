"""Fixture proof: real DB reachable, user insert works (plan 010 Step 3)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


@pytest.mark.asyncio
async def test_can_insert_user_and_seeded_users_exist(db_session, seeded_users):
    from sqlalchemy import select
    from app.models.user import User, UserRole

    u = User(
        full_name="db_smoke_" + uuid_mod.uuid4().hex[:6],
        phone="0936" + uuid_mod.uuid4().hex[:8],
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    db_session.add(u)
    await db_session.flush()
    assert u.id is not None

    # seeded_users fixture round-trips through the real DB (commits + cleanup)
    res = await db_session.execute(
        select(User).where(User.id == seeded_users["manager"].id)
    )
    assert res.scalar_one().role == UserRole.SALES_MANAGER
