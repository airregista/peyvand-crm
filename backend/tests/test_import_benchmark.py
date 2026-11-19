"""T040 — SC-002 benchmark: a 1,000-contact CSV import completes in < 1000ms.

Runs against the real dev database in Docker (Postgres on :5432).
A sales_manager user is created/looked up directly in the DB and a real
access token is minted with create_access_token.
"""
import asyncio
import csv
import io
import sys
import time
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def _make_csv(n: int, phone_prefix: str) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["name", "phone", "email"])
    for i in range(n):
        writer.writerow([f"bench {i}", f"{phone_prefix}{i:04d}", f"bench{i}@example.com"])
    return buf.getvalue().encode("utf-8")


async def main() -> None:
    # silence SQL echo BEFORE importing app modules — engine echo is decided at import time
    from app.core import config as _cfg

    _cfg.settings.ENVIRONMENT = "benchmark"

    from app.core.config import settings
    from app.core.security import create_access_token

    from sqlalchemy import select
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

    from app.models.user import User, UserRole

    engine = create_async_engine(settings.DATABASE_URL)
    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with Session() as session:
        res = await session.execute(
            select(User).where(User.role == UserRole.SALES_MANAGER, User.is_active.is_(True)).limit(1)
        )
        manager = res.scalar_one_or_none()
        if manager is None:
            manager = User(
                phone="09350000000",
                full_name="Benchmark Manager",
                role=UserRole.SALES_MANAGER,
                is_active=True,
            )
            session.add(manager)
            await session.commit()
            await session.refresh(manager)
        token = create_access_token(data={"sub": str(manager.id), "role": manager.role.value})
    await engine.dispose()

    from httpx import AsyncClient, ASGITransport
    from app.main import app

    headers = {"Authorization": f"Bearer {token}"}
    # prefix "0936" + 3 random digits + row index 4 digits = unique 11-digit phones
    import random

    run_id = f"{random.randint(0, 999):03d}"
    payload = _make_csv(1000, f"0936{run_id}")

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # warm-up: DB pool + first connection
        warm = await client.post(
            "/api/v1/customers/import", headers=headers,
            files={"file": ("warm.csv", _make_csv(1, f"0937{run_id}"), "text/csv")},
        )
        assert warm.status_code == 200, warm.text

        start = time.perf_counter()
        res = await client.post(
            "/api/v1/customers/import", headers=headers,
            files={"file": ("bench.csv", payload, "text/csv")},
        )
        elapsed_ms = (time.perf_counter() - start) * 1000

    assert res.status_code == 200, res.text
    body = res.json() or {}
    imported = body.get("imported_count") or body.get("imported") or 0
    skipped = body.get("skipped_count") or body.get("skipped") or 0
    if imported == 0 and skipped == 0:
        raise AssertionError(f"unexpected response shape: {body}")
    assert imported + skipped == 1000, f"expected 1000 rows processed, got {imported + skipped}"
    assert elapsed_ms < 1000, f"SC-002 violated: {elapsed_ms:.0f}ms >= 1000ms"
    print(f"SC-002 PASS: 1000 contacts in {elapsed_ms:.0f}ms (imported={imported}, skipped={skipped})")


if __name__ == "__main__":
    asyncio.run(main())
