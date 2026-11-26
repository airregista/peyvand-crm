import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User


class AutomationRule(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "automation_rules"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )
    event_trigger: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        index=True,  # e.g. lead.created, deal.won, deal.lost, stage.changed
    )
    conditions: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )
    actions: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )
    execution_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    author: Mapped["User"] = relationship(lazy="joined")

    @property
    def author_name(self) -> str | None:
        return self.author.full_name if self.author else None


class AutomationLog(Base, TimestampMixin):
    """تاریخچه اجرای اتومیشن — لغو/اجراِ عمل‌های تأخیری باید اینجا ثبت شود (spec 019 US9/AC3)."""
    __tablename__ = "automation_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    rule_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("automation_rules.id", ondelete="SET NULL"),
        nullable=True,  # rule حذف‌شده نباید تاریخچه را پاک کند؛ بعضی لغوها rule_id ندارند
        index=True,
    )
    entity_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        nullable=True,
        index=True,
    )
    action_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="executed",  # executed, cancelled, failed
    )
    reason: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
