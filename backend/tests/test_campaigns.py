"""Unit tests for Campaign draft CRUD, 0-recipient launch guard, and recipient logs (User Story 2, T025)."""
from datetime import datetime, timezone
import uuid
import pytest
from fastapi import HTTPException

from app.api.campaigns import (
    create_campaign,
    delete_campaign,
    duplicate_campaign,
    get_campaign_logs,
    launch_campaign,
    preview_audience_count,
    update_campaign,
)
from app.models.campaign import Campaign, CampaignChannel, CampaignLog, CampaignStatus
from app.models.user import User, UserRole
from app.schemas.campaign import CampaignCreate, CampaignUpdate


def _make_user(role: UserRole, user_id: uuid.UUID | None = None) -> User:
    return User(
        id=user_id or uuid.uuid4(),
        phone="09120000001",
        full_name="کاربر تست",
        role=role,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_update_campaign_draft_success():
    """T025: Updating a draft campaign modifies fields and refreshes successfully."""
    manager = _make_user(UserRole.SALES_MANAGER)
    now = datetime.now(timezone.utc)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین پاییزه",
        channel=CampaignChannel.SMS,
        template_content="تخفیف ویژه",
        target_filter={},
        status=CampaignStatus.DRAFT,
        total_recipients=10,
        sent_count=0,
        failed_count=0,
        author_id=manager.id,
        created_at=now,
        updated_at=now,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    payload = CampaignUpdate(title="کمپین پاییزه ویرایش‌شده", template_content="تخفیف ویژه اصلاح شد")
    res = await update_campaign(campaign.id, payload, db=MockDB(), current_user=manager)

    assert res.title == "کمپین پاییزه ویرایش‌شده"
    assert res.template_content == "تخفیف ویژه اصلاح شد"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "blocked_status",
    [CampaignStatus.COMPLETED, CampaignStatus.FAILED, CampaignStatus.SENDING, CampaignStatus.QUEUED],
)
async def test_update_campaign_non_draft_409(blocked_status):
    """T025 / T050: Attempting to update a non-draft campaign raises 409 Conflict."""
    manager = _make_user(UserRole.SALES_MANAGER)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین فعال",
        channel=CampaignChannel.SMS,
        template_content="متن",
        status=blocked_status,
        author_id=manager.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

    payload = CampaignUpdate(title="عنوان جدید")
    with pytest.raises(HTTPException) as exc:
        await update_campaign(campaign.id, payload, db=MockDB(), current_user=manager)

    assert exc.value.status_code == 409
    assert "کمپین ارسال‌شده قابل ویرایش نیست" in exc.value.detail


@pytest.mark.asyncio
async def test_duplicate_campaign_success():
    """T025: Duplicating a campaign creates a new DRAFT campaign titled 'کپی از {title}'."""
    manager = _make_user(UserRole.SALES_MANAGER)
    now = datetime.now(timezone.utc)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین یلدا",
        channel=CampaignChannel.SMS,
        template_content="یلدا مبارک",
        target_filter={"target_type": "customers"},
        status=CampaignStatus.COMPLETED,
        total_recipients=50,
        sent_count=48,
        failed_count=2,
        author_id=manager.id,
        created_at=now,
        updated_at=now,
    )

    added_items = []

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

        def add(self, obj):
            added_items.append(obj)

        async def commit(self):
            pass

        async def refresh(self, obj):
            obj.created_at = now
            obj.updated_at = now

    res = await duplicate_campaign(campaign.id, db=MockDB(), current_user=manager)

    assert res.title == "کپی از کمپین یلدا"
    assert res.status == CampaignStatus.DRAFT
    assert res.total_recipients == 50
    assert res.sent_count == 0
    assert res.failed_count == 0
    assert len(added_items) == 1


@pytest.mark.asyncio
async def test_delete_campaign_sending_or_queued_409():
    """T025: Deleting a campaign that is SENDING or QUEUED raises 409 Conflict."""
    manager = _make_user(UserRole.SALES_MANAGER)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین در صف",
        status=CampaignStatus.QUEUED,
        author_id=manager.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

    with pytest.raises(HTTPException) as exc:
        await delete_campaign(campaign.id, db=MockDB(), current_user=manager)

    assert exc.value.status_code == 409
    assert "کمپین در حال ارسال قابل حذف نیست" in exc.value.detail


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "deletable_status",
    [CampaignStatus.DRAFT, CampaignStatus.COMPLETED, CampaignStatus.FAILED],
)
async def test_delete_campaign_draft_success(deletable_status):
    """T025 / T050: Soft-deleting draft/completed/failed campaign sets deleted_at and returns Recycle Bin message."""
    manager = _make_user(UserRole.SALES_MANAGER)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین قابل حذف",
        status=deletable_status,
        author_id=manager.id,
        deleted_at=None,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

        async def commit(self):
            pass

    res = await delete_campaign(campaign.id, db=MockDB(), current_user=manager)
    assert campaign.deleted_at is not None
    assert "سطل بازیافت" in res["message"]


@pytest.mark.asyncio
async def test_preview_audience_count_email_and_sms_filtering():
    """T013 / T018: preview-count filters email IS NOT NULL AND email != '' for email channel."""
    manager = _make_user(UserRole.SALES_MANAGER)
    executed_queries = []

    class MockDB:
        def __init__(self, counts):
            self._counts = iter(counts)

        async def execute(self, q):
            executed_queries.append(str(q))
            val = next(self._counts)

            class MockRes:
                def scalar(self):
                    return val

            return MockRes()

    res_email = await preview_audience_count(
        target_type="customers",
        channel=CampaignChannel.EMAIL,
        db=MockDB([14, 3]),
        current_user=manager,
    )
    assert res_email == {
        "total_target": 14,
        "eligible_count": 3,
        "channel": "email",
        "target_type": "customers",
    }
    assert "email IS NOT NULL" in executed_queries[-1]
    assert "email !=" in executed_queries[-1]

    res_sms = await preview_audience_count(
        target_type="leads",
        channel=CampaignChannel.SMS,
        db=MockDB([8, 7]),
        current_user=manager,
    )
    assert res_sms == {
        "total_target": 8,
        "eligible_count": 7,
        "channel": "sms",
        "target_type": "leads",
    }
    assert "phone IS NOT NULL" in executed_queries[-1]


@pytest.mark.asyncio
async def test_create_and_update_campaign_count_channel_eligible_recipients():
    """Create and draft update compute total_recipients using channel eligibility filtering (FR-010, FR-029)."""
    manager = _make_user(UserRole.SALES_MANAGER)
    now = datetime.now(timezone.utc)
    queries = []

    class CreateDB:
        async def execute(self, q):
            queries.append(str(q))

            class MockRes:
                def scalar(self):
                    return 0  # e.g. 0 leads have an email address

            return MockRes()

        def add(self, obj):
            obj.id = uuid.uuid4()
            obj.sent_count = 0
            obj.failed_count = 0
            obj.created_at = now
            obj.updated_at = now

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    created = await create_campaign(
        CampaignCreate(
            title="کمپین ایمیل بدون مخاطب",
            channel=CampaignChannel.EMAIL,
            template_content="متن",
            target_filter={"target_type": "leads"},
        ),
        db=CreateDB(),
        current_user=manager,
    )
    assert created.total_recipients == 0
    assert "email IS NOT NULL" in queries[-1]
    assert "email !=" in queries[-1]

    # Updating channel on an existing draft recomputes total_recipients
    draft = Campaign(
        id=uuid.uuid4(),
        title="پیش‌نویس",
        channel=CampaignChannel.EMAIL,
        template_content="متن",
        target_filter={"target_type": "customers"},
        status=CampaignStatus.DRAFT,
        total_recipients=0,
        sent_count=0,
        failed_count=0,
        author_id=manager.id,
        created_at=now,
        updated_at=now,
    )
    update_queries = []

    class UpdateDB:
        async def execute(self, q):
            update_queries.append(str(q))

            class MockRes:
                def scalar_one_or_none(self):
                    return draft

                def scalar(self):
                    return 12

            return MockRes()

        async def commit(self):
            pass

        async def refresh(self, obj):
            pass

    updated = await update_campaign(
        draft.id,
        CampaignUpdate(channel=CampaignChannel.SMS),
        db=UpdateDB(),
        current_user=manager,
    )
    assert updated.total_recipients == 12
    assert "phone IS NOT NULL" in update_queries[-1]


@pytest.mark.asyncio
async def test_launch_campaign_zero_recipients_400():
    """T025 / T031: Launching a campaign with 0 recipients raises 400 Bad Request."""
    manager = _make_user(UserRole.SALES_MANAGER)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین بدون مخاطب",
        status=CampaignStatus.DRAFT,
        total_recipients=0,
        author_id=manager.id,
    )

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return campaign
            return MockRes()

    with pytest.raises(HTTPException) as exc:
        await launch_campaign(campaign.id, db=MockDB(), current_user=manager)

    assert exc.value.status_code == 400
    assert "امکان ارسال کمپین بدون مخاطب وجود ندارد" in exc.value.detail


@pytest.mark.asyncio
async def test_get_campaign_logs_paginated():
    """T025 / T032: Getting campaign recipient delivery logs returns paginated items."""
    manager = _make_user(UserRole.SALES_MANAGER)
    now = datetime.now(timezone.utc)
    campaign = Campaign(
        id=uuid.uuid4(),
        title="کمپین لاگ‌دار",
        status=CampaignStatus.COMPLETED,
        author_id=manager.id,
    )
    log = CampaignLog(
        id=uuid.uuid4(),
        campaign_id=campaign.id,
        recipient_phone_or_email="09123456789",
        status="sent",
        created_at=now,
    )

    class MockDB:
        def __init__(self):
            self.step = 0

        async def execute(self, q):
            self.step += 1
            class MockRes:
                def __init__(self, step):
                    self.step = step
                def scalar_one_or_none(self):
                    return campaign
                def scalar(self):
                    return 1  # count
                def scalars(self):
                    class MockScalars:
                        def all(s):
                            return [log]
                    return MockScalars()
            return MockRes(self.step)

    res = await get_campaign_logs(
        campaign.id,
        page=1,
        page_size=50,
        status="sent",
        db=MockDB(),
        current_user=manager,
    )

    assert res.total == 1
    assert len(res.items) == 1
    assert res.items[0].recipient == "09123456789"
    assert res.items[0].status == "sent"
    assert res.page == 1
    assert res.page_size == 50
