"""Campaign dispatch idempotency + launch guard (audit CORRECTNESS-03/04)."""
import uuid as uuid_mod
from unittest.mock import AsyncMock, patch

import pytest

from app.models.campaign import Campaign, CampaignStatus


def _mk_campaign(status: CampaignStatus, total: int = 10) -> Campaign:
    c = Campaign(
        title="t", channel="sms", template_content="x",
        status=status, total_recipients=total, sent_count=0,
        author_id=uuid_mod.uuid4(),
    )
    c.id = uuid_mod.uuid4()
    return c


@pytest.mark.asyncio
async def test_worker_skips_completed_campaign():
    """Re-dispatch of a COMPLETED campaign must be a no-op (no re-send)."""
    from app.workers import tasks

    campaign = _mk_campaign(CampaignStatus.COMPLETED)

    # Dual-mode result: scalar_one_or_none -> campaign (fetch), scalars().all() -> [] (recipient query)
    class FakeResult:
        def scalar_one_or_none(self):
            return campaign

        def scalars(self):
            class _Empty:
                def all(self):
                    return []
            return _Empty()

    class FakeDB:
        async def execute(self, q):
            return FakeResult()
        async def commit(self): ...
        async def rollback(self): ...
        async def __aenter__(self):
            return self
        async def __aexit__(self, *args):
            return False

    # Patch AsyncSessionLocal used inside tasks module (imported at call time from app.core.database)
    with patch("app.core.database.AsyncSessionLocal", return_value=FakeDB()):
        result = await tasks.dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "skipped"
    assert campaign.sent_count == 0  # never re-counted


@pytest.mark.asyncio
async def test_worker_marks_failed_on_error():
    from app.workers import tasks

    campaign = _mk_campaign(CampaignStatus.SENDING)

    # Dual-mode result: scalar_one_or_none -> campaign (fetch + post-rollback re-read),
    # scalars().all() -> [] (recipient query — zero recipients, loop no-ops)
    class FakeResult:
        def scalar_one_or_none(self):
            return campaign

        def scalars(self):
            class _Empty:
                def all(self):
                    return []
            return _Empty()

    class FlakyDB:
        commits = 0
        async def execute(self, q):
            return FakeResult()
        async def commit(self):
            self.commits += 1
            if self.commits == 2:  # second commit (COMPLETED) blows up
                raise RuntimeError("db gone")
        async def rollback(self): ...
        async def __aenter__(self):
            return self
        async def __aexit__(self, *args):
            return False

    db = FlakyDB()
    with patch("app.core.database.AsyncSessionLocal", return_value=db):
        result = await tasks.dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "failed"
    assert campaign.status == CampaignStatus.FAILED


def test_campaign_status_enum_has_failed_and_queued():
    assert CampaignStatus.FAILED is not None
    assert CampaignStatus.QUEUED is not None


# --- Endpoint-level launch guard (T027, plan 007 Step 1) ---

@pytest.mark.db
@pytest.mark.asyncio
async def test_launch_non_draft_campaign_returns_409_and_does_not_enqueue(
    client, db_session_commit, seeded_users, manager_headers, cleanup, monkeypatch
):
    """Launching a COMPLETED campaign must 409 with the plan-007 Persian guard
    message, leave the status unchanged, and never reach the ARQ queue."""
    from sqlalchemy import select

    from app.models.campaign import Campaign, CampaignChannel, CampaignStatus

    enqueuer = AsyncMock()
    monkeypatch.setattr("app.core.arq_pool.get_arq_pool", enqueuer)

    suffix = uuid_mod.uuid4().hex[:8]
    campaign = Campaign(
        title="کمپین تمام‌شده " + suffix,
        channel=CampaignChannel.SMS,
        template_content="پیام آزمایشی",
        target_filter={},
        status=CampaignStatus.COMPLETED,
        total_recipients=0,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(campaign)
    await db_session_commit.commit()
    await db_session_commit.refresh(campaign)
    cleanup(campaign)

    res = await client.post(
        f"/api/v1/campaigns/{campaign.id}/launch",
        headers=manager_headers,
    )
    assert res.status_code == 409
    assert res.json()["detail"] == "فقط کمپین‌های پیش‌نویس قابل ارسال هستند."

    await db_session_commit.refresh(campaign)
    assert campaign.status == CampaignStatus.COMPLETED
    enqueuer.assert_not_called()  # guard fires before any queue contact


# --- Dispatch failure → FAILED + per-recipient error records (T029, plan 012) ---

@pytest.mark.db
@pytest.mark.asyncio
async def test_dispatch_provider_crash_marks_failed_and_keeps_chunked_logs(
    db_session_commit, seeded_users, cleanup, monkeypatch
):
    """Provider raises mid-dispatch the way production sees a hard gateway crash:
    25 recipients fail (SendResult error path, committed by the chunk-25 commit),
    send #26 raises → campaign lands FAILED and the already-committed per-recipient
    CampaignLog failure rows survive the rollback."""
    from sqlalchemy import select

    from app.models.campaign import Campaign, CampaignChannel, CampaignLog, CampaignStatus
    from app.models.customer import Customer
    from app.services.providers import SendResult
    from app.workers import tasks

    suffix = str(uuid_mod.uuid4().int)[:7]  # digits only → valid canonical phone
    # 26 recipients: the first chunk of 25 commits before the crash
    customers = [
        Customer(
            name=f"مشتری خرابی ارسال {suffix} {i}",
            phone="0936" + suffix + str(i),
            owner_id=seeded_users["manager"].id,
        )
        for i in range(26)
    ]
    db_session_commit.add_all(customers)
    await db_session_commit.commit()
    for c in customers:
        await db_session_commit.refresh(c)
    cleanup(*customers)

    campaign = Campaign(
        title="کمپین نیمه‌تمام " + suffix,
        channel=CampaignChannel.SMS,
        template_content="پیام آزمایشی",
        target_filter={},
        status=CampaignStatus.QUEUED,
        total_recipients=26,
        author_id=seeded_users["manager"].id,
    )
    db_session_commit.add(campaign)
    await db_session_commit.commit()
    await db_session_commit.refresh(campaign)
    cleanup(campaign)

    calls = {"n": 0}

    async def _flaky_send_sms(phone, message):
        calls["n"] += 1
        if calls["n"] <= 25:
            # provider-level failure (honest SendResult, no raise)
            return SendResult(ok=False, error="gateway quota exceeded")
        raise RuntimeError("gateway connection lost")

    # tasks.py imports send_sms at call time from app.services.providers
    monkeypatch.setattr("app.services.providers.send_sms", _flaky_send_sms)

    result = await tasks.dispatch_campaign_batch({}, str(campaign.id))
    assert result["status"] == "failed"
    assert calls["n"] == 26

    res_c = await db_session_commit.execute(
        select(Campaign).where(Campaign.id == campaign.id).execution_options(populate_existing=True)
    )
    c2 = res_c.scalar_one()
    assert c2.status == CampaignStatus.FAILED  # not stuck in SENDING/QUEUED

    # chunk-1 outcome rows were committed before the crash and survive the rollback;
    # the dev DB also holds leftover seed customers, so assert counts, not the phone set
    res_l = await db_session_commit.execute(
        select(CampaignLog).where(CampaignLog.campaign_id == campaign.id)
    )
    logs = res_l.scalars().all()
    assert len(logs) == 25
    assert all(log.status == "failed" for log in logs)
    assert all(log.error_message == "gateway quota exceeded" for log in logs)
    assert all(log.provider_message_id is None for log in logs)
