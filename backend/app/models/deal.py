import enum
import uuid
from datetime import datetime
from typing import List, Optional
from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin


class CurrencyCode(str, enum.Enum):
    TOMAN = "TOMAN"
    USD = "USD"
    EUR = "EUR"


class DealStatus(str, enum.Enum):
    OPEN = "open"
    WON = "won"
    LOST = "lost"


class Pipeline(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "pipelines"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    title: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    is_default: Mapped[bool] = mapped_column(
        nullable=False,
        default=False,
    )

    stages: Mapped[List["PipelineStage"]] = relationship(
        "PipelineStage",
        back_populates="pipeline",
        cascade="all, delete-orphan",
        order_by="PipelineStage.order_index",
    )
    deals: Mapped[List["Deal"]] = relationship(
        "Deal",
        back_populates="pipeline",
    )


class PipelineStage(Base, TimestampMixin):
    __tablename__ = "pipeline_stages"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    pipeline_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("pipelines.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )
    order_index: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    win_probability: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=10,
    )
    rotten_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=7,
    )
    color_token: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="emerald",
    )

    pipeline: Mapped["Pipeline"] = relationship(
        "Pipeline",
        back_populates="stages",
    )
    deals: Mapped[List["Deal"]] = relationship(
        "Deal",
        back_populates="stage",
    )


class Deal(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "deals"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
        index=True,
    )
    pipeline_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("pipelines.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    stage_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("pipeline_stages.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    value: Mapped[float] = mapped_column(
        Numeric(15, 2),
        nullable=False,
        default=0,
    )
    currency: Mapped[CurrencyCode] = mapped_column(
        Enum(CurrencyCode, name="currency_code", native_enum=False),
        nullable=False,
        default=CurrencyCode.TOMAN,
    )
    status: Mapped[DealStatus] = mapped_column(
        Enum(DealStatus, name="deal_status", native_enum=False),
        nullable=False,
        default=DealStatus.OPEN,
        index=True,
    )
    expected_close_date: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    lost_reason_category: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )
    lost_reason_notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    last_activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False,
    )
    custom_fields: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    pipeline: Mapped[Optional["Pipeline"]] = relationship(
        "Pipeline",
        back_populates="deals",
    )
    stage: Mapped[Optional["PipelineStage"]] = relationship(
        "PipelineStage",
        back_populates="deals",
    )
    customer: Mapped["Customer"] = relationship(
        "Customer",
    )
    owner: Mapped["User"] = relationship(
        "User",
    )
