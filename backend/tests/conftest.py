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

TEST_DB_URL = os.environ.get("TEST_DATABASE_URL") or getattr(settings, "TEST_DATABASE_URL", None) or settings.DATABASE_URL
IS_CI = os.environ.get("CI", "").lower() in ("true", "1") or bool(os.environ.get("GITHUB_ACTIONS"))


def _postgres_available() -> bool:
    """Detect test/dev Postgres. In CI, unreachability raises RuntimeError instead of skipping."""
    try:
        import asyncio
        from sqlalchemy import text
        from sqlalchemy.ext.asyncio import create_async_engine

        async def _probe():
            # SQLAlchemy 2.x: AsyncEngine has no .execute() — go through connect()
            eng = create_async_engine(TEST_DB_URL, pool_pre_ping=True)
            try:
                conn = await eng.connect()
                try:
                    await conn.execute(text("SELECT 1"))
                finally:
                    await conn.close()
            finally:
                await eng.dispose()

        asyncio.run(_probe())
        return True
    except Exception as exc:
        if IS_CI:
            raise RuntimeError(f"CI environment failure: Postgres database at {TEST_DB_URL} is unreachable: {exc}")
        return False


DB_AVAILABLE = _postgres_available()


def pytest_collection_modifyitems(config, items):
    if DB_AVAILABLE:
        return
    skip = pytest.mark.skip(reason="Postgres not available (docker stack down)")
    for item in items:
        if "db" in item.keywords:
            item.add_marker(skip)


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


# --- DB-backed fixtures (plan 010) ---
# Pragmatic approach for the dev DB: tests create uniquely-named rows
# (uuid-suffixed phones/names) and a cleanup fixture deletes them by id.
# A dedicated crm_test database is the clean follow-up.

def unique_digits(n: int = 7) -> str:
    """Digit-only unique suffix (uuid hex contains letters → normalize_phone rejects it)."""
    return str(uuid.uuid4().int)[:n]

@pytest_asyncio.fixture(scope="session")
async def db_engine():
    if not DB_AVAILABLE:
        pytest.skip("Postgres not available (docker stack down)")
    from sqlalchemy.ext.asyncio import create_async_engine
    from app.core.database import Base

    engine = create_async_engine(TEST_DB_URL, pool_pre_ping=True)

    # Session-scoped DDL setup: ensure all tables exist on TEST_DATABASE_URL (T042)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(db_engine):
    """Per-test session whose transaction is rolled back after the test — no data leaks."""
    from sqlalchemy.ext.asyncio import async_sessionmaker

    maker = async_sessionmaker(db_engine, expire_on_commit=False)
    async with maker() as session:
        trans = await session.begin()
        try:
            yield session
        finally:
            await trans.rollback()


@pytest_asyncio.fixture
async def db_session_commit(db_engine):
    """Session that really commits — needed for endpoint tests (app's get_db uses
    its own session factory, NOT the test session). Rows are tracked for cleanup."""
    from sqlalchemy.ext.asyncio import async_sessionmaker

    maker = async_sessionmaker(db_engine, expire_on_commit=False)
    async with maker() as session:
        yield session


@pytest_asyncio.fixture
async def seeded_users(db_session_commit):
    """One manager + two agents seeded in the real DB, cleaned up after.

    Cleanup deletes agents before manager (RESTRICT FKs point at users).
    """
    suffix = uuid.uuid4().hex[:8]
    manager = User(
        phone="0936" + suffix + "1",
        full_name="مدیر تست " + suffix,
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )
    agent1 = User(
        phone="0936" + suffix + "2",
        full_name="کارشناس تست یک " + suffix,
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    agent2 = User(
        phone="0936" + suffix + "3",
        full_name="کارشناس تست دو " + suffix,
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    db_session_commit.add_all([manager, agent1, agent2])
    await db_session_commit.commit()
    await db_session_commit.refresh(manager)
    await db_session_commit.refresh(agent1)
    await db_session_commit.refresh(agent2)
    yield {"manager": manager, "agent1": agent1, "agent2": agent2}
    for u in (agent1, agent2, manager):
        await db_session_commit.delete(u)
    await db_session_commit.commit()


@pytest_asyncio.fixture
async def manager_headers(seeded_users, token_factory):
    """Auth headers for the seeded manager (export/import/trash are manager-only)."""
    token = token_factory(seeded_users["manager"])
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def client(db_engine):
    """ASGI client against the real app with get_db overridden to use db_engine (T042)."""
    from app.main import app
    from app.core.database import get_db
    from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

    test_sessionmaker = async_sessionmaker(
        bind=db_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autocommit=False,
        autoflush=False,
    )

    async def _get_test_db() -> AsyncGenerator[AsyncSession, None]:
        async with test_sessionmaker() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = _get_test_db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
            yield c
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest_asyncio.fixture
async def cleanup(db_session_commit):
    """Collects ORM rows to delete after the test (insertion-reverse order)."""
    rows = []

    def _track(*objs):
        rows.extend(objs)

    yield _track
    for obj in reversed(rows):
        await db_session_commit.delete(obj)
    await db_session_commit.commit()
