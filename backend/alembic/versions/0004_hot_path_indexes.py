"""Hot-path indexes: list sorts, board 30-day arm, rotten poll, trash counts.

List hot pattern: WHERE deleted_at IS NULL ORDER BY created_at DESC (customers,
leads). Board filters open OR updated_at >= now-30d (deals.updated_at); rotten
poll sorts last_activity_at ASC; trash counts filter deleted_at directly.

Revision ID: 0004_hot_path_indexes
Revises: 0003_phone_unique_partial_only
Create Date: 2026-11-20
"""
from typing import Sequence, Union

from alembic import op
from sqlalchemy import text

# revision identifiers, used by Alembic.
revision: str = '0004_hot_path_indexes'
down_revision: Union[str, None] = '0003_phone_unique_partial_only'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # List hot pattern: WHERE deleted_at IS NULL ORDER BY created_at DESC
    op.create_index("ix_customers_created_active", "customers", ["created_at"], postgresql_where=text("deleted_at IS NULL"))
    op.create_index("ix_leads_created_active", "leads", ["created_at"], postgresql_where=text("deleted_at IS NULL"))
    # Board 30-day arm + rotten poll
    op.create_index("ix_deals_updated_active", "deals", ["updated_at"], postgresql_where=text("deleted_at IS NULL"))
    op.create_index("ix_deals_last_activity_active", "deals", ["last_activity_at"], postgresql_where=text("deleted_at IS NULL"))
    # Trash counts (3x per page render)
    op.create_index("ix_customers_deleted", "customers", ["deleted_at"])
    op.create_index("ix_leads_deleted", "leads", ["deleted_at"])
    op.create_index("ix_deals_deleted", "deals", ["deleted_at"])


def downgrade() -> None:
    pairs = [
        ("ix_deals_deleted", "deals"),
        ("ix_leads_deleted", "leads"),
        ("ix_customers_deleted", "customers"),
        ("ix_deals_last_activity_active", "deals"),
        ("ix_deals_updated_active", "deals"),
        ("ix_leads_created_active", "leads"),
        ("ix_customers_created_active", "customers"),
    ]
    for name, table in pairs:
        op.drop_index(name, table_name=table)
