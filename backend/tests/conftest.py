import os
import sys
import uuid
from pathlib import Path
from typing import AsyncGenerator
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport

# Ensure backend root is on sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.core.config import settings
from app.core.security import create_access_token
from app.models.user import User, UserRole


class MockRedis:
    """Mock in-memory Redis client for testing."""
    def __init__(self):
        self.store = {}
        self.ttls = {}

    async def get(self, key: str):
        return self.store.get(key)

    async def set(self, key: str, value, ex: int | None = None):
        self.store[key] = str(value)
        if ex is not None:
            self.ttls[key] = ex

    async def incr(self, key: str):
        val = int(self.store.get(key, 0)) + 1
        self.store[key] = str(val)
        return val

    async def expire(self, key: str, seconds: int):
        self.ttls[key] = seconds

    async def ttl(self, key: str):
        return self.ttls.get(key, 120)

    async def delete(self, key: str):
        self.store.pop(key, None)
        self.ttls.pop(key, None)


@pytest.fixture
def mock_redis():
    return MockRedis()


@pytest.fixture
def admin_user():
    return User(
        id=uuid.UUID("10000000-0000-0000-0000-000000000001"),
        phone="09120000001",
        full_name="مدیر کل سامانه",
        role=UserRole.ADMIN,
        is_active=True,
    )


@pytest.fixture
def manager_user():
    return User(
        id=uuid.UUID("20000000-0000-0000-0000-000000000002"),
        phone="09120000002",
        full_name="مدیر فروش شرکت",
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )


@pytest.fixture
def agent1_user():
    return User(
        id=uuid.UUID("30000000-0000-0000-0000-000000000003"),
        phone="09120000003",
        full_name="کارشناس فروش اول",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )


@pytest.fixture
def agent2_user():
    return User(
        id=uuid.UUID("40000000-0000-0000-0000-000000000004"),
        phone="09120000004",
        full_name="کارشناس فروش دوم",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )


@pytest.fixture
def token_factory():
    def _create_token(user: User):
        return create_access_token(data={"sub": str(user.id), "role": user.role.value})
    return _create_token
