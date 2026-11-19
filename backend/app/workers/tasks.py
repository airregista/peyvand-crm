import asyncio
import uuid
from typing import Any, Dict


async def send_sms_task(ctx: Dict[str, Any], phone: str, message: str) -> Dict[str, Any]:
    # Mock SMS dispatch in sandbox mode — never log full recipient or message body
    print(f"[ARQ Worker - SMS] Dispatching to {phone[:4]}****")
    await asyncio.sleep(0.1)
    return {"status": "sent", "phone": phone}


async def send_email_task(ctx: Dict[str, Any], email: str, subject: str, message: str) -> Dict[str, Any]:
    # Mock Email dispatch in sandbox mode — never log recipient address or body
    print(f"[ARQ Worker - Email] Dispatching to <recipient omitted> ({subject[:30]})")
    await asyncio.sleep(0.1)
    return {"status": "sent", "email": email}


async def dispatch_campaign_batch(ctx: Dict[str, Any], campaign_id_str: str) -> Dict[str, Any]:
    print(f"[ARQ Worker] Processing Campaign dispatch batch for ID: {campaign_id_str}")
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
            print(f"[ARQ Worker] Campaign {campaign_id_str} dispatch FAILED: {exc}")
            return {"status": "failed", "campaign_id": campaign_id_str}

    print(f"[ARQ Worker] Campaign {campaign_id_str} dispatch completed successfully.")
    return {"status": "completed", "campaign_id": campaign_id_str}
