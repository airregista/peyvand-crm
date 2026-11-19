import asyncio
import logging
import uuid
from typing import Any, Dict

logger = logging.getLogger(__name__)


async def send_sms_task(ctx: Dict[str, Any], phone: str, message: str) -> Dict[str, Any]:
    # Mock SMS dispatch in sandbox mode — never log full recipient or message body
    logger.info("ARQ Worker - SMS: dispatching to %s****", phone[:4])
    await asyncio.sleep(0.1)
    return {"status": "sent", "phone": phone}


async def send_email_task(ctx: Dict[str, Any], email: str, subject: str, message: str) -> Dict[str, Any]:
    # Mock Email dispatch in sandbox mode — never log recipient address or body
    logger.info("ARQ Worker - Email: dispatching to <recipient omitted> (%s)", subject[:30])
    await asyncio.sleep(0.1)
    return {"status": "sent", "email": email}


async def dispatch_campaign_batch(ctx: Dict[str, Any], campaign_id_str: str) -> Dict[str, Any]:
    logger.info("ARQ Worker: processing campaign dispatch batch for ID: %s", campaign_id_str)
    import uuid as uuid_mod
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.campaign import Campaign, CampaignStatus

    async with AsyncSessionLocal() as db:
        res = await db.execute(
            select(Campaign).where(Campaign.id == uuid_mod.UUID(campaign_id_str))
        )
        campaign = res.scalar_one_or_none()
        if not campaign:
            return {"status": "skipped", "reason": "campaign not found"}
        # Idempotency guard: retries of a finished dispatch must not re-run (audit CORRECTNESS-03)
        if campaign.status in (CampaignStatus.COMPLETED, CampaignStatus.FAILED):
            return {"status": "skipped", "reason": f"already {campaign.status.value}"}

        campaign.status = CampaignStatus.SENDING
        await db.commit()

        try:
            # Sandbox delivery simulation (real gateway lands in plans/012)
            await asyncio.sleep(0.5)
            campaign.sent_count = campaign.total_recipients
            campaign.status = CampaignStatus.COMPLETED
            await db.commit()
        except Exception as exc:
            await db.rollback()
            # Re-read inside a fresh transaction; set FAILED so ops can see it
            res2 = await db.execute(
                select(Campaign).where(Campaign.id == uuid_mod.UUID(campaign_id_str))
            )
            c2 = res2.scalar_one_or_none()
            if c2:
                c2.status = CampaignStatus.FAILED
                await db.commit()
            logger.error("ARQ Worker: campaign %s dispatch FAILED: %s", campaign_id_str, exc)
            return {"status": "failed", "campaign_id": campaign_id_str}

    logger.info("ARQ Worker: campaign %s dispatch completed successfully.", campaign_id_str)
    return {"status": "completed", "campaign_id": campaign_id_str}
