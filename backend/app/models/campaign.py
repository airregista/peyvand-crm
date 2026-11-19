import enum
import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin


class CampaignChannel(str, enum.Enum):
    SMS = "sms"
    EMAIL = "email"


class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"  # پیش‌نویس
    QUEUED = "queued"  # در صف ارسال
    SENDING = "sending"  # در حال ارسال
    COMPLETED = "completed"  # پایان یافته
    FAILED = "failed"  # خطا در ارسال


class Campaign(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "campaigns"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )
    channel: Mapped[CampaignChannel] = mapped_column(
        Enum(CampaignChannel, name="campaign_channel", native_enum=False),
        nullable=False,
        default=CampaignChannel.SMS,
    )
    template_content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    target_filter: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )
    status: Mapped[CampaignStatus] = mapped_column(
        Enum(CampaignStatus, name="campaign_status", native_enum=False),
        nullable=False,
        default=CampaignStatus.DRAFT,
        index=True,
    )
    total_recipients: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    sent_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    failed_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    logs: Mapped[List["CampaignLog"]] = relationship(
        "CampaignLog",
        back_populates="campaign",
        cascade="all, delete-orphan",
    )


class CampaignLog(Base, TimestampMixin):
    __tablename__ = "campaign_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    campaign_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("campaigns.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    recipient_phone_or_email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pending",  # pending, sent, failed
    )
    provider_message_id: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )
    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    campaign: Mapped["Campaign"] = relationship(
        "Campaign",
        back_populates="logs",
    )
