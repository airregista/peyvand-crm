import uuid
from typing import List, Optional, TYPE_CHECKING
from sqlalchemy import ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, SoftDeleteMixin, TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User


class Company(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "companies"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
        index=True,
    )
    industry: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )
    phone: Mapped[str | None] = mapped_column(
        String(20),
        nullable=True,
    )
    website: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    address: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    customers: Mapped[List["Customer"]] = relationship(
        "Customer",
        back_populates="company",
        cascade="save-update, merge",
    )


class Customer(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "customers"

    __table_args__ = (
        # با 0002 هم‌نام است تا autogenerate متادیتا و DB را «هم‌خوان» ببیند (FR-007a)
        Index(
            "ix_customers_phone_active",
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
    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
        index=True,
    )
    # بدون index=True: ایندکس سراسری phone حذف شده (0003) و ایندکس پارشیال
    # فعال‌ها (ix_customers_phone_active) پوشش جست‌وجو را می‌دهد — وگرنه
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
    role_title: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )
    company_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("companies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    source: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
        default="مستقیم (Direct)",
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    tags: Mapped[list] = mapped_column(
        JSONB,
        nullable=False,
        default=list,
    )
    custom_fields: Mapped[dict] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
    )

    company: Mapped[Optional["Company"]] = relationship(
        "Company",
        back_populates="customers",
    )
    owner: Mapped["User"] = relationship(
        "User",
        foreign_keys=[owner_id],
    )
    interactions: Mapped[List["CustomerTimeline"]] = relationship(
        "CustomerTimeline",
        back_populates="customer",
        cascade="all, delete-orphan",
        order_by="desc(CustomerTimeline.created_at)",
    )


class CustomerTimeline(Base, TimestampMixin):
    __tablename__ = "customer_timelines"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("customers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="note",  # note, call, sms, stage
    )
    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False,
    )
    detail: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    customer: Mapped["Customer"] = relationship(
        "Customer",
        back_populates="interactions",
    )
