import asyncio
from datetime import datetime, timezone
import json
import logging
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.responses import StreamingResponse

from app.api.deps import require_role
from app.core.database import get_db
from app.core.redis import get_redis
from app.models.campaign import Campaign, CampaignLog, CampaignStatus
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.campaign import (
    CampaignCreate,
    CampaignLogResponse,
    CampaignLogsPageResponse,
    CampaignResponse,
    CampaignUpdate,
)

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


@router.get("/stream")
async def stream_campaign_status(
    request: Request,
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    async def event_generator():
        redis = await get_redis()
        pubsub = redis.pubsub()
        await pubsub.subscribe("campaign:stream")
        try:
            yield f"event: ping\ndata: {json.dumps({'time': datetime.now(timezone.utc).isoformat()})}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=15.0)
                    if message and message.get("type") == "message":
                        data = message.get("data")
                        if isinstance(data, bytes):
                            data = data.decode("utf-8")
                        yield f"event: campaign_status\ndata: {data}\n\n"
                    else:
                        yield f"event: ping\ndata: {json.dumps({'time': datetime.now(timezone.utc).isoformat()})}\n\n"
                except asyncio.CancelledError:
                    break
                except Exception as exc:
                    logger.warning("Campaign SSE stream error: %s", exc)
                    break
        finally:
            try:
                await pubsub.unsubscribe("campaign:stream")
                await pubsub.close()
            except Exception:
                pass

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def create_campaign(
    payload: CampaignCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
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


@router.patch("/{campaign_id}", response_model=CampaignResponse)
async def update_campaign(
    campaign_id: uuid.UUID,
    payload: CampaignUpdate,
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
            detail="فقط کمپین‌های در وضعیت پیش‌نویس قابل ویرایش هستند.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(campaign, key, value)

    if "target_filter" in update_data and isinstance(payload.target_filter, dict):
        target_type = payload.target_filter.get("target_type", "customers")
        if target_type == "leads":
            cnt = (
                await db.execute(select(func.count(Lead.id)).where(Lead.deleted_at.is_(None)))
            ).scalar() or 0
        else:
            cnt = (
                await db.execute(select(func.count(Customer.id)).where(Customer.deleted_at.is_(None)))
            ).scalar() or 0
        campaign.total_recipients = cnt

    campaign.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(campaign)
    return CampaignResponse.model_validate(campaign)


@router.post("/{campaign_id}/duplicate", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def duplicate_campaign(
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

    new_campaign = Campaign(
        id=uuid.uuid4(),
        title=f"کپی از {campaign.title}",
        channel=campaign.channel,
        template_content=campaign.template_content,
        target_filter=campaign.target_filter,
        status=CampaignStatus.DRAFT,
        total_recipients=campaign.total_recipients,
        sent_count=0,
        failed_count=0,
        author_id=current_user.id,
    )
    db.add(new_campaign)
    await db.commit()
    await db.refresh(new_campaign)
    return CampaignResponse.model_validate(new_campaign)


@router.delete("/{campaign_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_campaign(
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

    if campaign.status in (CampaignStatus.SENDING, CampaignStatus.QUEUED):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="کمپین در حال ارسال قابل حذف نیست.",
        )

    campaign.deleted_at = datetime.now(timezone.utc)
    await db.commit()
    return None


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

    if campaign.total_recipients == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="امکان ارسال کمپین بدون مخاطب وجود ندارد. لطفاً فیلتر جامعه هدف را بررسی نمایید.",
        )

    # Principle IV / Contracts §6.1: dispatch via ARQ; on queue failure revert to draft + 503
    from app.core.arq_pool import get_arq_pool

    # Commit SENDING before enqueue so the worker's terminal-state guard cannot be raced by a later commit
    campaign.status = CampaignStatus.SENDING
    await db.commit()

    try:
        arq_redis = await get_arq_pool()
        await arq_redis.enqueue_job("dispatch_campaign_batch", str(campaign.id))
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


@router.get("/{campaign_id}/logs", response_model=CampaignLogsPageResponse)
async def get_campaign_logs(
    campaign_id: uuid.UUID,
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در صفحه"),
    status: Optional[str] = Query(None, description="فیلتر وضعیت: sent, failed"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    c_res = await db.execute(
        select(Campaign).where(Campaign.id == campaign_id, Campaign.deleted_at.is_(None))
    )
    if not c_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="کمپین یافت نشد.")

    base_q = select(CampaignLog).where(CampaignLog.campaign_id == campaign_id)
    count_q = select(func.count(CampaignLog.id)).where(CampaignLog.campaign_id == campaign_id)
    if status:
        base_q = base_q.where(CampaignLog.status == status)
        count_q = count_q.where(CampaignLog.status == status)

    total = (await db.execute(count_q)).scalar() or 0
    offset = (page - 1) * page_size
    q = base_q.order_by(CampaignLog.created_at.desc()).offset(offset).limit(page_size)
    logs_res = await db.execute(q)
    logs = logs_res.scalars().all()

    return CampaignLogsPageResponse(
        items=[CampaignLogResponse.model_validate(log) for log in logs],
        total=total,
        page=page,
        page_size=page_size,
    )
