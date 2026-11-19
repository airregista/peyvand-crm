"""Shared count→slice→PaginatedResponse helper (audit TECH-04)."""
import math

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.common import PaginatedResponse


async def paginate(
    db: AsyncSession,
    query: Select,
    page: int,
    page_size: int,
    *,
    mapper=None,
) -> PaginatedResponse:
    """query must already carry WHERE + ORDER BY.

    mapper (optional) maps each ORM row to its response model; None = rows as-is.
    """
    # count over the query's subquery — no WHERE duplication, no cross join
    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0
    rows = (await db.execute(query.offset((page - 1) * page_size).limit(page_size))).scalars().all()
    items = [mapper(r) for r in rows] if mapper else list(rows)
    return PaginatedResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total > 0 else 1,
    )
