"""Provider dispatch: sandbox path + honest campaign accounting (D1, plan 012)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock, patch

import pytest

from app.services.providers import SendResult, send_sms


@pytest.mark.asyncio
async def test_sandbox_sms_succeeds_without_keys(monkeypatch):
    monkeypatch.setattr("app.core.config.settings.KAVENEGAR_API_KEY", "")
    monkeypatch.setattr("app.core.config.settings.SMS_IR_API_KEY", "")
    out = await send_sms("09361112233", "hello")
    assert out.ok and out.provider_message_id.startswith("sandbox-")


@pytest.mark.asyncio
async def test_sandbox_sms_no_network(monkeypatch):
    """Sandbox mode (no keys) must make ZERO network calls (FR-014/015)."""
    monkeypatch.setattr("app.core.config.settings.KAVENEGAR_API_KEY", "")
    monkeypatch.setattr("app.core.config.settings.SMS_IR_API_KEY", "")
    with patch("app.services.providers.httpx.AsyncClient") as mc:
        out = await send_sms("09361112233", "hello")
    mc.assert_not_called()
    assert out.ok


@pytest.mark.asyncio
async def test_provider_failure_returns_error_not_raise(monkeypatch):
    monkeypatch.setattr("app.core.config.settings.KAVENEGAR_API_KEY", "dummy")
    with patch("app.services.providers.httpx.AsyncClient") as mc:
        mc.return_value.__aenter__ = AsyncMock(side_effect=RuntimeError("net down"))
        out = await send_sms("09361112233", "hello")
    assert not out.ok and out.error


@pytest.mark.asyncio
async def test_sandbox_email_succeeds_without_smtp(monkeypatch):
    """No SMTP_HOST = email sandbox: ok + fake id, zero network."""
    from app.services.providers import send_email

    monkeypatch.setattr("app.core.config.settings.SMTP_HOST", "")
    with patch("app.services.providers.smtplib.SMTP") as mc:
        out = await send_email("a@b.c", "subject", "body")
    mc.assert_not_called()
    assert out.ok and out.provider_message_id == "sandbox-email"


def _campaign_stub(total=3):
    from app.models.campaign import Campaign, CampaignStatus
    c = Campaign(title="t", channel="sms", template_content="x",
                 status=CampaignStatus.SENDING, total_recipients=total, sent_count=0,
                 author_id=uuid_mod.uuid4())
    c.id = uuid_mod.uuid4()
    return c


# --- Sandbox campaign smoke (plan 012 Step 4 verify; DB required) ---

@pytest.mark.db
@pytest.mark.asyncio
async def test_campaign_dispatch_writes_honest_logs_and_counts(
    db_session_commit, seeded_users, cleanup
):
    """Sandbox smoke: real dispatch_campaign_batch against Postgres with no provider
    keys → COMPLETED, sent_count == recipients, one CampaignLog row per recipient."""
    from sqlalchemy import func, select

    from app.models.campaign import Campaign, CampaignChannel, CampaignLog, CampaignStatus
    from app.models.customer import Customer
    from app.workers.tasks import dispatch_campaign_batch

    suffix = uuid_mod.uuid4().hex[:8]
    customers = [
        Customer(
            name=f"مشتری کمپین {suffix} {i}",
            phone="0936" + suffix + str(i),
            owner_id=seeded_users["manager"].id,
        )
        for i in range(3)
    ]
    db_session_commit.add_all(customers)
    await db_session_commit.commit()
    for c in customers:
        await db_session_commit.refresh(c)
    cleanup(*customers)

    campaign = Campaign(
        title="کمپین تستی " + suffix,
        channel=CampaignChannel.SMS,
        template_content="پیام آزمایشی",
        target_filter={},  # customers (default)
        status=CampaignStatus.QUEUED,
        total_recipients=3,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(campaign)
    await db_session_commit.commit()
    await db_session_commit.refresh(campaign)
    cleanup(campaign)

    result = await dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "completed"

    # Worker targets ALL non-deleted customers (mirrors preview-count) — the dev DB
    # holds our 3 + whatever seed/leftover rows exist, so compute expectations live.
    total = (
        await db_session_commit.execute(
            select(func.count(Customer.id)).where(Customer.deleted_at.is_(None))
        )
    ).scalar()

    res_c = await db_session_commit.execute(
        select(Campaign).where(Campaign.id == campaign.id).execution_options(populate_existing=True)
    )
    c2 = res_c.scalar_one()
    assert c2.status == CampaignStatus.COMPLETED
    assert c2.sent_count == total
    assert c2.failed_count == 0

    res_l = await db_session_commit.execute(
        select(CampaignLog).where(CampaignLog.campaign_id == campaign.id)
    )
    logs = res_l.scalars().all()
    assert len(logs) == total
    assert {log.recipient_phone_or_email for log in logs} >= {
        customers[0].phone, customers[1].phone, customers[2].phone
    }
    assert all(log.status == "sent" for log in logs)
    assert all((log.provider_message_id or "").startswith("sandbox-") for log in logs)
