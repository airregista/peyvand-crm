import enum
import uuid
from typing import Optional
from sqlalchemy import Enum, ForeignKey, Index, String, Text, text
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

    __table_args__ = (
        # با 0002 هم‌نام است تا autogenerate متادیتا و DB را «هم‌خوان» ببیند (FR-007a)
        Index(
            "ix_leads_phone_active",
            "phone",
            unique=True,
            postgresql_where=text("deleted_at IS NULL"),
        ),
    )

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
    # بدون index=True: ایندکس سراسری phone حذف شده (0003) و ایندکس پارشیال
    # فعال‌ها (ix_leads_phone_active) پوشش جست‌وجو را می‌دهد — وگرنه
    # autogenerate مدام پیشنهاد بازسازی ایندکس سراسری را می‌دهد.
    phone: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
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
