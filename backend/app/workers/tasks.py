import logging
import uuid
from typing import Any, Dict

logger = logging.getLogger(__name__)


async def send_sms_task(ctx: Dict[str, Any], phone: str, message: str) -> Dict[str, Any]:
    from app.services.providers import send_sms
    result = await send_sms(phone, message)
    return {"status": "sent" if result.ok else "failed", "phone": phone,
            "provider_message_id": result.provider_message_id, "error": result.error}


async def send_email_task(ctx: Dict[str, Any], email: str, subject: str, message: str) -> Dict[str, Any]:
    from app.services.providers import send_email
    result = await send_email(email, subject, message)
    return {"status": "sent" if result.ok else "failed", "email": email,
            "provider_message_id": result.provider_message_id, "error": result.error}


async def _publish_campaign_event(ctx: Dict[str, Any], campaign_id, status, sent_count, failed_count, total_recipients):
    import json
    try:
        redis_client = ctx.get("redis")
        payload = json.dumps({
            "id": str(campaign_id),
            "status": status.value if hasattr(status, "value") else str(status),
            "sent_count": sent_count,
            "failed_count": failed_count,
            "total_recipients": total_recipients,
        })
        if redis_client:
            await redis_client.publish("campaign:stream", payload)
    except Exception as e:
        logger.warning("Failed to publish campaign event to Redis: %s", e)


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
        await _publish_campaign_event(ctx, campaign.id, CampaignStatus.SENDING, campaign.sent_count, campaign.failed_count, campaign.total_recipients)

        try:
            # Recipients by target_filter (mirror preview-count logic)
            from app.models.campaign import CampaignLog, CampaignChannel
            from app.models.customer import Customer
            from app.models.lead import Lead
            from app.services.providers import send_email, send_sms

            # Email campaigns deliver to the email column; phone-only contacts are
            # logged by phone and counted as failed so counts stay honest.
            if campaign.channel == CampaignChannel.EMAIL:
                def _recipient(rec):
                    return rec.email or rec.phone, not rec.email
            else:
                def _recipient(rec):
                    return rec.phone, False

            if (campaign.target_filter or {}).get("target_type") == "leads":
                res_r = await db.execute(select(Lead).where(Lead.deleted_at.is_(None)))
                recipients = [_recipient(r) for r in res_r.scalars().all()]
            else:
                res_r = await db.execute(select(Customer).where(Customer.deleted_at.is_(None)))
                recipients = [_recipient(r) for r in res_r.scalars().all()]

            sent = failed = 0
            for recipient, skipped in recipients:
                if not skipped:
                    # Template personalization ({name} placeholders): NOT here; verbatim (follow-up)
                    if campaign.channel == CampaignChannel.EMAIL:
                        outcome = await send_email(recipient, campaign.title, campaign.template_content)
                    else:
                        outcome = await send_sms(recipient, campaign.template_content)
                # CampaignLog row per recipient — the delivery record contract (SC-006)
                db.add(CampaignLog(
                    campaign_id=campaign.id,
                    recipient_phone_or_email=recipient,
                    status="sent" if (not skipped and outcome.ok) else "failed",
                    provider_message_id=None if skipped else outcome.provider_message_id,
                    error_message="no email address on record" if skipped else outcome.error,
                ))
                if skipped or not outcome.ok:
                    failed += 1
                else:
                    sent += 1
                # perf: chunk/bound when provider rate limits bite (sequential awaits for <= a few hundred recipients)
                # incremental progress commit every 25 recipients (avoids long transactions)
                if (sent + failed) % 25 == 0:
                    campaign.sent_count = sent
                    campaign.failed_count = failed
                    await db.commit()
                    await _publish_campaign_event(ctx, campaign.id, CampaignStatus.SENDING, sent, failed, campaign.total_recipients)

            # Partial success is normal for SMS: some failures still COMPLETES;
            # failed_count carries the truth (FAILED-when->X%-fail is a policy follow-up)
            campaign.sent_count = sent
            campaign.failed_count = failed
            campaign.status = CampaignStatus.COMPLETED
            await db.commit()
            await _publish_campaign_event(ctx, campaign.id, CampaignStatus.COMPLETED, sent, failed, campaign.total_recipients)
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
                await _publish_campaign_event(ctx, c2.id, CampaignStatus.FAILED, c2.sent_count, c2.failed_count, c2.total_recipients)
            logger.error("ARQ Worker: campaign %s dispatch FAILED: %s", campaign_id_str, exc)
            return {"status": "failed", "campaign_id": campaign_id_str}

    logger.info("ARQ Worker: campaign %s dispatch completed successfully.", campaign_id_str)
    return {"status": "completed", "campaign_id": campaign_id_str}
