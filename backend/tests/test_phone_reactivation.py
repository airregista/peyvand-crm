"""Phone uniqueness scoped to active rows (FR-007a completion; audit CORRECTNESS-05/DEP-04).

Plan 015: after dropping the global phone uniques (0003), a recycled (soft-deleted)
customer's phone can be re-registered, while two ACTIVE customers with the same
phone remain impossible (partial unique index ix_customers_phone_active).
"""
import uuid as uuid_mod

import pytest
from sqlalchemy.exc import IntegrityError

from app.models.user import User, UserRole

pytestmark = pytest.mark.db


def _user(suffix: str) -> User:
    return User(
        full_name="کارشناس تست " + suffix,
        phone="0936" + suffix,
        role=UserRole.SALES_AGENT,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_trashed_phone_can_be_re_registered(db_session):
    """Soft-delete a customer, then create a new one with the same phone → succeeds."""
    from app.models.customer import Customer
    from sqlalchemy import func

    suffix = uuid_mod.uuid4().hex[:7]
    phone = "0936" + suffix
    owner = _user(suffix + "0")
    db_session.add(owner)
    await db_session.flush()

    a = Customer(
        name="مشتری الف " + suffix,
        phone=phone,
        owner_id=owner.id,
    )
    db_session.add(a)
    await db_session.flush()

    a.deleted_at = func.now()
    await db_session.flush()

    b = Customer(
        name="مشتری ب " + suffix,
        phone=phone,  # same phone as the trashed record
        owner_id=owner.id,
    )
    db_session.add(b)
    await db_session.flush()  # must NOT raise IntegrityError

    assert b.id is not None


@pytest.mark.asyncio
async def test_duplicate_active_phones_still_rejected(db_session):
    """Two live customers with the same phone → IntegrityError (partial unique)."""
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:7]
    phone = "0936" + suffix
    owner = _user(suffix + "0")
    db_session.add(owner)
    await db_session.flush()

    db_session.add(
        Customer(name="مشتری یک " + suffix, phone=phone, owner_id=owner.id)
    )
    await db_session.flush()

    db_session.add(
        Customer(name="مشتری دو " + suffix, phone=phone, owner_id=owner.id)
    )
    with pytest.raises(IntegrityError):
        await db_session.flush()


@pytest.mark.asyncio
async def test_phone_metadata_agrees_with_partial_index():
    """Autogenerate-drift guard: partial index in metadata, no global unique."""
    from app.models.customer import Customer
    from app.models.lead import Lead

    for model, name in ((Customer, "ix_customers_phone_active"), (Lead, "ix_leads_phone_active")):
        idx = {i.name: i for i in model.__table__.indexes}
        assert name in idx, f"{name} missing from {model.__name__} metadata"
        assert idx[name].unique and idx[name].dialect_options["postgresql"]["where"] is not None
        # unique=True on the column would create a global unique constraint/index
        assert model.phone.unique is not True
