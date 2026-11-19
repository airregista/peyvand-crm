import logging
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.config import settings
from app.core.database import get_db
from app.models.campaign import Campaign, CampaignStatus
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.campaign import CampaignCreate, CampaignResponse

logger = logging.getLogger("peyvand.campaigns")

router = APIRouter(prefix="/campaigns", tags=["Marketing Campaigns"])


@router.get("", response_model=List[CampaignResponse])
async def list_campaigns(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    res = await db.execute(
        select(Campaign).where(Campaign.deleted_at.is_(None)).order_by(Campaign.created_at.desc())
    )
    campaigns = res.scalars().all()
    return [CampaignResponse.model_validate(c) for c in campaigns]


@router.get("/preview-count")
async def preview_audience_count(
    target_type: str = Query("customers", description="customers or leads"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    if target_type == "leads":
        res = await db.execute(select(func.count(Lead.id)).where(Lead.deleted_at.is_(None)))
    else:
        res = await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))

    count = res.scalar() or 0
    return {"target_type": target_type, "recipient_count": count}


@router.post("", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def create_campaign(
    payload: CampaignCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    # Honor target_filter.target_type like preview-count does (audit CORRECTNESS-04)
    target_type = "customers"
    if isinstance(payload.target_filter, dict):
        target_type = payload.target_filter.get("target_type", "customers")

    if target_type == "leads":
        cust_cnt = (
            await db.execute(select(func.count(Lead.id)).where(Lead.deleted_at.is_(None)))
        ).scalar() or 0
    else:
        cust_cnt = (
            await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))
        ).scalar() or 0

    campaign = Campaign(
        title=payload.title,
        channel=payload.channel,
        template_content=payload.template_content,
        target_filter=payload.target_filter,
        status=CampaignStatus.DRAFT,
        total_recipients=cust_cnt,
        author_id=current_user.id,
    )
    db.add(campaign)
    await db.commit()
    await db.refresh(campaign)
    return CampaignResponse.model_validate(campaign)


@router.post("/{campaign_id}/launch", response_model=CampaignResponse)
async def launch_campaign(
    campaign_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    res = await db.execute(
        select(Campaign).where(Campaign.id == campaign_id, Campaign.deleted_at.is_(None))
    )
    campaign = res.scalar_one_or_none()
    if not campaign:
        raise HTTPException(status_code=404, detail="کمپین یافت نشد.")

    if campaign.status != CampaignStatus.DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="فقط کمپین‌های پیش‌نویس قابل ارسال هستند.",
        )

    # Principle IV / Contracts §6.1: dispatch via ARQ; on queue failure revert to draft + 503
    from arq import create_pool
    from arq.connections import RedisSettings

    # Commit SENDING before enqueue so the worker's terminal-state guard cannot be raced by a later commit
    campaign.status = CampaignStatus.SENDING
    await db.commit()

    try:
        arq_redis = await create_pool(
            RedisSettings.from_dsn(settings.REDIS_URL)
        )
        await arq_redis.enqueue_job("dispatch_campaign_batch", str(campaign.id))
        await arq_redis.aclose()
    except Exception as exc:
        logger.warning("Campaign %s launch failed (queue unreachable): %s", campaign_id, exc)
        campaign.status = CampaignStatus.DRAFT
        await db.commit()
        await db.refresh(campaign)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="خطا در برقراری ارتباط با صف پردازش پیام‌ها. وضعیت کمپین در حالت پیش‌نویس باقی ماند.",
        )

    await db.refresh(campaign)

    return CampaignResponse.model_validate(campaign)
