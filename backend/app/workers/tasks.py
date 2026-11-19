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
    # Mark sending → completed with real DB transition (sandbox: mock delivery)
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.campaign import Campaign, CampaignStatus

    async with AsyncSessionLocal() as db:
        res = await db.execute(select(Campaign).where(Campaign.id == uuid.UUID(campaign_id_str)))
        campaign = res.scalar_one_or_none()
        if campaign:
            campaign.status = CampaignStatus.SENDING
            await db.commit()
            # Simulated batch delivery (sandbox)
            await asyncio.sleep(0.5)
            campaign.sent_count = campaign.total_recipients
            campaign.status = CampaignStatus.COMPLETED
            await db.commit()
    print(f"[ARQ Worker] Campaign {campaign_id_str} dispatch completed successfully.")
    return {"status": "completed", "campaign_id": campaign_id_str}
