from datetime import datetime, timezone
import math
import uuid
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.campaign import Campaign, CampaignChannel, CampaignStatus
from app.models.customer import Company, Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User
from app.services.deal_service import ensure_utc


_ENTITY_MODELS = {
    "customer": Customer,
    "lead": Lead,
    "deal": Deal,
    "company": Company,
    "companies": Company,
    "campaign": Campaign,
    "campaigns": Campaign,
}

_CAMPAIGN_STATUS_LABELS = {
    CampaignStatus.DRAFT: "پیش‌نویس",
    CampaignStatus.QUEUED: "در صف ارسال",
    CampaignStatus.SENDING: "در حال ارسال",
    CampaignStatus.COMPLETED: "تکمیل‌شده",
    CampaignStatus.FAILED: "ناموفق",
}


def _campaign_detail(c: Campaign) -> str:
    ch = "ایمیل" if c.channel == CampaignChannel.EMAIL else "پیامک"
    st = _CAMPAIGN_STATUS_LABELS.get(c.status, str(c.status.value if hasattr(c.status, "value") else c.status))
    return f"کانال: {ch} | وضعیت: {st}"


def _slice_windows(
    total_customers: int,
    total_leads: int,
    total_deals: int,
    total_companies: Optional[int] = None,
    page: int = 1,
    page_size: int = 50,
    total_campaigns: Optional[int] = None,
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
    co_count = 0
    if total_companies is not None:
        co_window = page_size - c_count - l_count - d_count
        co_offset = max(0, window_start - total_customers - total_leads - total_deals) if co_window > 0 else 0
        co_count = min(total_companies - co_offset, co_window) if total_companies > co_offset and co_window > 0 else 0
        res.append((co_offset, co_count))

    if total_campaigns is not None:
        co_total = total_companies or 0
        ca_window = page_size - c_count - l_count - d_count - co_count
        ca_offset = max(0, window_start - total_customers - total_leads - total_deals - co_total) if ca_window > 0 else 0
        ca_count = min(total_campaigns - ca_offset, ca_window) if total_campaigns > ca_offset and ca_window > 0 else 0
        res.append((ca_offset, ca_count))

    return res


class TrashService:
    def __init__(self, db: AsyncSession):
        self.db = db

    def _resolve_model(self, entity_type: str):
        norm_type = entity_type.lower().strip()
        model = _ENTITY_MODELS.get(norm_type)
        if not model:
            raise HTTPException(status_code=400, detail="نوع موجودیت نامعتبر است.")
        return norm_type, model

    async def list_trash(
        self,
        page: int = 1,
        page_size: int = 50,
        entity_type: Optional[str] = None,
    ) -> Dict[str, Any]:
        now_utc = datetime.now(timezone.utc)
        total_customers = (
            await self.db.execute(select(func.count()).select_from(Customer).where(Customer.deleted_at.is_not(None)))
        ).scalar() or 0
        total_leads = (
            await self.db.execute(select(func.count()).select_from(Lead).where(Lead.deleted_at.is_not(None)))
        ).scalar() or 0
        total_deals = (
            await self.db.execute(select(func.count()).select_from(Deal).where(Deal.deleted_at.is_not(None)))
        ).scalar() or 0
        total_companies = (
            await self.db.execute(select(func.count()).select_from(Company).where(Company.deleted_at.is_not(None)))
        ).scalar() or 0
        total_campaigns = (
            await self.db.execute(select(func.count()).select_from(Campaign).where(Campaign.deleted_at.is_not(None)))
        ).scalar() or 0
        all_total = total_customers + total_leads + total_deals + total_companies + total_campaigns
        total = all_total

        # Windowed slice across the soft-deleted entity sets (bounded, no full scans into memory)
        items: List[Dict[str, Any]] = []

        async def fetch_slice(model, etype: str, title_of, detail_of, offset: int, limit: int) -> None:
            if limit <= 0:
                return
            res = await self.db.execute(
                select(model)
                .where(model.deleted_at.is_not(None))
                .order_by(model.deleted_at.desc())
                .offset(max(0, offset))
                .limit(limit)
            )
            for rec in res.scalars().all():
                deleted_utc = ensure_utc(rec.deleted_at) if rec.deleted_at else None
                days_remaining = max(0, 30 - (now_utc - deleted_utc).days) if deleted_utc else 30
                items.append(
                    {
                        "id": str(rec.id),
                        "entity_type": etype,
                        "title": title_of(rec),
                        "detail": detail_of(rec),
                        "deleted_at": rec.deleted_at.isoformat() if rec.deleted_at else None,
                        "days_remaining": days_remaining,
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
        elif norm_type in ("campaign", "campaigns"):
            total = total_campaigns
            await fetch_slice(Campaign, "campaign", lambda c: c.title, _campaign_detail, (page - 1) * page_size, page_size)
        else:
            windows = _slice_windows(
                total_customers,
                total_leads,
                total_deals,
                total_companies,
                page=page,
                page_size=page_size,
                total_campaigns=total_campaigns,
            )
            await fetch_slice(Customer, "customer", lambda c: c.name, lambda c: f"شماره تماس: {c.phone}", windows[0][0], windows[0][1])
            await fetch_slice(Lead, "lead", lambda l: l.full_name, lambda l: f"سرنخ: {l.phone}", windows[1][0], windows[1][1])
            await fetch_slice(Deal, "deal", lambda d: d.title, lambda d: f"ارزش: {d.value}", windows[2][0], windows[2][1])
            if len(windows) > 3:
                await fetch_slice(Company, "company", lambda c: c.name, lambda c: f"صنعت: {c.industry or 'نامشخص'}", windows[3][0], windows[3][1])
            if len(windows) > 4:
                await fetch_slice(Campaign, "campaign", lambda c: c.title, _campaign_detail, windows[4][0], windows[4][1])

        return {
            "items": items,
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": math.ceil(total / page_size) if total > 0 else 1,
            "counts": {
                "all": all_total,
                "deal": total_deals,
                "customer": total_customers,
                "lead": total_leads,
                "company": total_companies,
                "campaign": total_campaigns,
            },
        }

    async def restore_item(
        self,
        entity_type: str,
        item_id: uuid.UUID,
        current_user: User,
    ) -> Dict[str, Any]:
        _, model = self._resolve_model(entity_type)
        res = await self.db.execute(select(model).where(model.id == item_id))
        record = res.scalar_one_or_none()

        if not record:
            raise HTTPException(status_code=404, detail="رکورد مورد نظر یافت نشد.")

        record.deleted_at = None
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره تماس در حال حاضر برای یک رکورد فعال دیگر ثبت شده است",
            ) from exc
        return {"status": "success", "message": "رکورد با موفقیت بازیابی شد."}

    async def purge_item(
        self,
        entity_type: str,
        item_id: uuid.UUID,
        current_user: User,
    ) -> None:
        norm_type, model = self._resolve_model(entity_type)
        res = await self.db.execute(select(model).where(model.id == item_id))
        record = res.scalar_one_or_none()

        if not record:
            raise HTTPException(status_code=404, detail="رکورد مورد نظر یافت نشد.")

        # FR-019: permanent deletion must be blocked with actionable guidance when
        # dependents exist — pre-check the common case, wrap for the general case.
        if norm_type == "customer":
            deals_res = await self.db.execute(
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
        elif norm_type in ("company", "companies"):
            contacts_res = await self.db.execute(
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
            await self.db.delete(record)
            await self.db.commit()
        except IntegrityError:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="حذف دائمی ممکن نیست: رکوردهای وابسته‌ای وجود دارند که ابتدا باید مدیریت شوند.",
            )
        return None
