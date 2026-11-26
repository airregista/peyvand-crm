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
                q = select(Lead).where(Lead.deleted_at.is_(None))
                if campaign.channel == CampaignChannel.EMAIL:
                    q = q.where(Lead.email.is_not(None), Lead.email != "")
                res_r = await db.execute(q)
                recipients = [_recipient(r) for r in res_r.scalars().all()]
            else:
                q = select(Customer).where(Customer.deleted_at.is_(None))
                if campaign.channel == CampaignChannel.EMAIL:
                    q = q.where(Customer.email.is_not(None), Customer.email != "")
                res_r = await db.execute(q)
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


async def _log_automation_event(db, rule_id, entity_id, action_type, status, reason) -> None:
    """Persist an automation history row (spec 019 US9/AC3 — لغو عمل تأخیری در تاریخچه ثبت می‌شود)."""
    from app.models.automation import AutomationLog
    db.add(AutomationLog(
        rule_id=rule_id,
        entity_id=entity_id,
        action_type=str(action_type)[:50],
        status=status,
        reason=str(reason)[:255] if reason else None,
    ))
    await db.commit()


async def execute_delayed_action_task(
    ctx: Dict[str, Any],
    action: Dict[str, Any],
    entity_data: Dict[str, Any],
    initial_stage_id: str | None = None,
) -> Dict[str, Any]:
    """Execute a delayed automation action with entity state re-check (FR-022, T048).
    Cancels execution if entity is soft-deleted or its stage changed during the delay period.
    """
    logger.info("ARQ Worker: checking entity state for delayed automation action")
    import uuid as uuid_mod
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.customer import Customer
    from app.models.deal import Deal
    from app.models.lead import Lead

    entity_id_str = str(
        entity_data.get("id")
        or entity_data.get("deal_id")
        or entity_data.get("lead_id")
        or entity_data.get("customer_id")
        or ""
    )
    if not entity_id_str:
        logger.warning("Delayed automation task: no entity id in entity_data")
        return {"status": "cancelled", "reason": "no entity id"}

    try:
        entity_uuid = uuid_mod.UUID(entity_id_str)
    except ValueError:
        logger.warning("Delayed automation task: invalid entity id %s", entity_id_str)
        return {"status": "cancelled", "reason": "invalid entity id"}

    action_type = str(action.get("action_type") or action.get("type") or "send_sms")
    rule_id_str = str(action.get("rule_id")) if action.get("rule_id") else None
    rule_uuid = None
    try:
        if rule_id_str:
            rule_uuid = uuid_mod.UUID(rule_id_str)
    except ValueError:
        rule_uuid = None

    async with AsyncSessionLocal() as db:
        # Determine entity type and re-check state
        if "stage_id" in entity_data or "pipeline_id" in entity_data or entity_data.get("entity_type") == "deal":
            res = await db.execute(select(Deal).where(Deal.id == entity_uuid))
            deal = res.scalar_one_or_none()
            if not deal:
                logger.info("Delayed automation cancelled: deal %s not found", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity not found")
                return {"status": "cancelled", "reason": "entity not found"}
            if deal.deleted_at is not None:
                logger.info("Delayed automation cancelled: deal %s is soft-deleted", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity deleted")
                return {"status": "cancelled", "reason": "entity deleted"}
            if initial_stage_id and str(deal.stage_id) != str(initial_stage_id):
                logger.info(
                    "Delayed automation cancelled: deal %s stage changed from %s to %s",
                    entity_uuid,
                    initial_stage_id,
                    deal.stage_id,
                )
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "deal stage changed")
                return {"status": "cancelled", "reason": "deal stage changed"}

        elif "lead_source" in entity_data or entity_data.get("entity_type") == "lead":
            res = await db.execute(select(Lead).where(Lead.id == entity_uuid))
            lead = res.scalar_one_or_none()
            if not lead:
                logger.info("Delayed automation cancelled: lead %s not found", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity not found")
                return {"status": "cancelled", "reason": "entity not found"}
            if lead.deleted_at is not None:
                logger.info("Delayed automation cancelled: lead %s is soft-deleted", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity deleted")
                return {"status": "cancelled", "reason": "entity deleted"}

        elif "company_id" in entity_data or entity_data.get("entity_type") == "customer":
            res = await db.execute(select(Customer).where(Customer.id == entity_uuid))
            cust = res.scalar_one_or_none()
            if not cust:
                logger.info("Delayed automation cancelled: customer %s not found", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity not found")
                return {"status": "cancelled", "reason": "entity not found"}
            if cust.deleted_at is not None:
                logger.info("Delayed automation cancelled: customer %s is soft-deleted", entity_uuid)
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "cancelled", "entity deleted")
                return {"status": "cancelled", "reason": "entity deleted"}

        # State re-check passed! Dispatch action.
        from app.services.automation_service import AutomationEngine
        engine = AutomationEngine(db)

        try:
            if action_type == "send_sms":
                from app.services.providers import send_sms
                phone = str(entity_data.get("phone", ""))
                msg = engine._render_template(action.get("message", ""), entity_data)
                res_sms = await send_sms(phone, msg)
                if res_sms.ok:
                    await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "executed", None)
                    return {"status": "executed", "action_type": action_type, "ok": True}
                err = getattr(res_sms, "error", None) or "خطا در ارسال پیامک"
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "failed", str(err))
                return {"status": "failed", "action_type": action_type, "ok": False, "reason": str(err)[:255]}

            elif action_type == "send_email":
                from app.services.providers import send_email
                email = str(entity_data.get("email", ""))
                subject = engine._render_template(action.get("subject", ""), entity_data)
                msg = engine._render_template(action.get("message", ""), entity_data)
                res_email = await send_email(email, subject, msg)
                if res_email.ok:
                    await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "executed", None)
                    return {"status": "executed", "action_type": action_type, "ok": True}
                err = getattr(res_email, "error", None) or "خطا در ارسال ایمیل"
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "failed", str(err))
                return {"status": "failed", "action_type": action_type, "ok": False, "reason": str(err)[:255]}

            elif action_type == "change_stage":
                ok = await engine._handle_change_stage(action, entity_data)
                if ok:
                    await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "executed", None)
                    return {"status": "executed", "action_type": action_type}
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "failed", "تغییر مرحله انجام نشد")
                return {"status": "failed", "action_type": action_type}

            elif action_type == "create_task":
                ok = await engine._handle_create_task(action, entity_data)
                if ok:
                    await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "executed", None)
                    return {"status": "executed", "action_type": action_type}
                await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "failed", "ثبت وظیفه انجام نشد")
                return {"status": "failed", "action_type": action_type}

            await _log_automation_event(
                db, rule_uuid, entity_uuid, action_type, "failed", f"نوع عملیات پشتیبانی نمی‌شود: {action_type}"
            )
            return {"status": "failed", "action_type": action_type}
        except Exception as exc:
            await db.rollback()
            await _log_automation_event(db, rule_uuid, entity_uuid, action_type, "failed", str(exc))
            return {"status": "failed", "action_type": action_type, "reason": str(exc)[:255]}
