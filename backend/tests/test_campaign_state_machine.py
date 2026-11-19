"""Campaign dispatch idempotency + launch guard (audit CORRECTNESS-03/04)."""
import uuid as uuid_mod
from unittest.mock import patch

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
