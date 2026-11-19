import enum
import uuid
from typing import Optional
from sqlalchemy import Enum, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin


class LeadStatus(str, enum.Enum):
    NEW = "new"  # جدید
    CONTACTED = "contacted"  # تماس اولیه
    QUALIFIED = "qualified"  # واجد شرایط
    CONVERTED = "converted"  # تبدیل شده به مشتری
    LOST = "lost"  # رد شده / سوخته


class LeadPriority(str, enum.Enum):
    LOW = "low"  # پایین
    MEDIUM = "medium"  # متوسط
    HIGH = "high"  # بالا
    URGENT = "urgent"  # فوری


class Lead(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "leads"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
        index=True,
    )
    phone: Mapped[str] = mapped_column(
        String(20),
        unique=True,
        nullable=False,
        index=True,
    )
    email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
        index=True,
    )
    company_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )
    source: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="وب‌سایت",
    )
    status: Mapped[LeadStatus] = mapped_column(
        Enum(LeadStatus, name="lead_status", native_enum=False),
        nullable=False,
        default=LeadStatus.NEW,
        index=True,
    )
    priority: Mapped[LeadPriority] = mapped_column(
        Enum(LeadPriority, name="lead_priority", native_enum=False),
        nullable=False,
        default=LeadPriority.MEDIUM,
        index=True,
    )
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    converted_customer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    lost_reason: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    custom_fields: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    assigned_to: Mapped[Optional["User"]] = relationship(
        "User",
        foreign_keys=[assigned_to_id],
    )
    converted_customer: Mapped[Optional["Customer"]] = relationship(
        "Customer",
        foreign_keys=[converted_customer_id],
    )
