import math
import uuid
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.database import get_db
from app.models.customer import Company, Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User, UserRole

router = APIRouter(prefix="/trash", tags=["Trash Bin"])


def _slice_windows(
    total_customers: int,
    total_leads: int,
    total_deals: int,
    total_companies: Optional[int] = None,
    page: int = 1,
    page_size: int = 50,
) -> list[tuple[int, int]]:
    """(offset, limit) per entity set for one windowed trash page — pure math
    extracted from list_trash_items for unit testing."""
    window_start = (page - 1) * page_size

    # customers slice
    c_offset = window_start
    c_count = min(total_customers - c_offset, page_size) if total_customers > c_offset else 0

    # leads slice: offset within leads = window minus customers already listed
    l_window = page_size - c_count
    l_offset = max(0, window_start - total_customers) if l_window > 0 else 0
    l_count = min(total_leads - l_offset, l_window) if total_leads > l_offset and l_window > 0 else 0

    # deals slice
    d_window = page_size - c_count - l_count
    d_offset = max(0, window_start - total_customers - total_leads) if d_window > 0 else 0
    d_count = min(total_deals - d_offset, d_window) if total_deals > d_offset and d_window > 0 else 0

    res = [(c_offset, c_count), (l_offset, l_count), (d_offset, d_count)]
    if total_companies is not None:
        co_window = page_size - c_count - l_count - d_count
        co_offset = max(0, window_start - total_customers - total_leads - total_deals) if co_window > 0 else 0
        co_count = min(total_companies - co_offset, co_window) if total_companies > co_offset and co_window > 0 else 0
        res.append((co_offset, co_count))

    return res


@router.get("")
async def list_trash_items(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه (حداکثر ۱۰۰)"),
    entity_type: Optional[str] = Query(None, description="فیلتر نوع موجودیت: customer, lead, deal, company"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    base_query = select(func.count()).select_from(Customer).where(Customer.deleted_at.is_not(None))
    total_customers = (await db.execute(base_query)).scalar() or 0
    total_leads = (
        await db.execute(select(func.count()).select_from(Lead).where(Lead.deleted_at.is_not(None)))
    ).scalar() or 0
    total_deals = (
        await db.execute(select(func.count()).select_from(Deal).where(Deal.deleted_at.is_not(None)))
    ).scalar() or 0
    total_companies = (
        await db.execute(select(func.count()).select_from(Company).where(Company.deleted_at.is_not(None)))
    ).scalar() or 0
    total = total_customers + total_leads + total_deals + total_companies

    # Windowed slice across the soft-deleted entity sets (bounded, no full scans into memory)
    items: List[Dict[str, Any]] = []

    async def fetch_slice(model, entity_type: str, title_of, detail_of, offset: int, limit: int) -> None:
        if limit <= 0:
            return
        res = await db.execute(
            select(model)
            .where(model.deleted_at.is_not(None))
            .order_by(model.deleted_at.desc())
            .offset(max(0, offset))
            .limit(limit)
        )
        for rec in res.scalars().all():
            items.append(
                {
                    "id": str(rec.id),
                    "entity_type": entity_type,
                    "title": title_of(rec),
                    "detail": detail_of(rec),
                    "deleted_at": rec.deleted_at.isoformat() if rec.deleted_at else None,
                }
            )

    norm_type = (entity_type or "").lower().strip()
    if norm_type in ("company", "companies"):
        total = total_companies
        await fetch_slice(Company, "company", lambda c: c.name, lambda c: f"صنعت: {c.industry or 'نامشخص'}", (page - 1) * page_size, page_size)
    elif norm_type == "deal":
        total = total_deals
        await fetch_slice(Deal, "deal", lambda d: d.title, lambda d: f"ارزش: {d.value}", (page - 1) * page_size, page_size)
    elif norm_type == "customer":
        total = total_customers
        await fetch_slice(Customer, "customer", lambda c: c.name, lambda c: f"شماره تماس: {c.phone}", (page - 1) * page_size, page_size)
    elif norm_type == "lead":
        total = total_leads
        await fetch_slice(Lead, "lead", lambda l: l.full_name, lambda l: f"سرنخ: {l.phone}", (page - 1) * page_size, page_size)
    else:
        # (offset, limit) per entity set, computed by the unit-tested pure function
        windows = _slice_windows(
            total_customers, total_leads, total_deals, total_companies, page=page, page_size=page_size
        )
        await fetch_slice(Customer, "customer", lambda c: c.name, lambda c: f"شماره تماس: {c.phone}", windows[0][0], windows[0][1])
        await fetch_slice(Lead, "lead", lambda l: l.full_name, lambda l: f"سرنخ: {l.phone}", windows[1][0], windows[1][1])
        await fetch_slice(Deal, "deal", lambda d: d.title, lambda d: f"ارزش: {d.value}", windows[2][0], windows[2][1])
        if len(windows) > 3:
            await fetch_slice(Company, "company", lambda c: c.name, lambda c: f"صنعت: {c.industry or 'نامشخص'}", windows[3][0], windows[3][1])

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": math.ceil(total / page_size) if total > 0 else 1,
    }


@router.post("/{entity_type}/{item_id}/restore")
async def restore_trash_item(
    entity_type: str,
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    if entity_type == "customer":
        res = await db.execute(select(Customer).where(Customer.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type == "lead":
        res = await db.execute(select(Lead).where(Lead.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type == "deal":
        res = await db.execute(select(Deal).where(Deal.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type in ("company", "companies"):
        res = await db.execute(select(Company).where(Company.id == item_id))
        record = res.scalar_one_or_none()
    else:
        raise HTTPException(status_code=400, detail="نوع موجودیت نامعتبر است.")

    if not record:
        raise HTTPException(status_code=404, detail="رکورد مورد نظر یافت نشد.")

    record.deleted_at = None
    await db.commit()
    return {"status": "success", "message": "رکورد با موفقیت بازیابی شد."}


@router.delete("/{entity_type}/{item_id}/purge", status_code=status.HTTP_204_NO_CONTENT)
async def purge_trash_item(
    entity_type: str,
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
):
    if entity_type == "customer":
        res = await db.execute(select(Customer).where(Customer.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type == "lead":
        res = await db.execute(select(Lead).where(Lead.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type == "deal":
        res = await db.execute(select(Deal).where(Deal.id == item_id))
        record = res.scalar_one_or_none()
    elif entity_type in ("company", "companies"):
        res = await db.execute(select(Company).where(Company.id == item_id))
        record = res.scalar_one_or_none()
    else:
        raise HTTPException(status_code=400, detail="نوع موجودیت نامعتبر است.")

    if not record:
        raise HTTPException(status_code=404, detail="رکورد مورد نظر یافت نشد.")

    # FR-019: permanent deletion must be blocked with actionable guidance when
    # dependents exist — pre-check the common case, wrap for the general case.
    if entity_type == "customer":
        deals_res = await db.execute(
            select(func.count(Deal.id)).where(
                Deal.customer_id == item_id, Deal.deleted_at.is_(None)
            )
        )
        active_deals = deals_res.scalar() or 0
        if active_deals:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"حذف دائمی ممکن نیست: این مشتری {active_deals} معامله فعال دارد. ابتدا معاملات را حذف یا انتقال دهید.",
            )
    elif entity_type in ("company", "companies"):
        contacts_res = await db.execute(
            select(func.count(Customer.id)).where(
                Customer.company_id == item_id, Customer.deleted_at.is_(None)
            )
        )
        active_contacts = contacts_res.scalar() or 0
        if active_contacts:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"حذف دائمی ممکن نیست: این شرکت دارای {active_contacts} مخاطب فعال است. ابتدا مخاطبین را منتقل یا حذف نمایید.",
            )

    try:
        await db.delete(record)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="حذف دائمی ممکن است: رکوردهای وابسته‌ای وجود دارند که ابتدا باید مدیریت شوند.",
        )
    return None
