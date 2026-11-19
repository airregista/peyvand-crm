"""Drop global phone uniques; partial (active-only) unique indexes from 0002 remain.

Order matters: partial indexes already exist (0002), so dropping the global
constraint cannot create duplicate ACTIVE phones. Soft-deleted rows may share
phones freely (FR-007a semantics).

Revision ID: 0003_phone_unique_partial_only
Revises: 0002_unique_active_phone
Create Date: 2026-11-20
"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0003_phone_unique_partial_only'
down_revision: Union[str, None] = '0002_unique_active_phone'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 0001 created these as UNIQUE INDEXES (op.create_index unique=True), not
    # constraints — so the drop mechanism must be drop_index.
    op.drop_index('ix_customers_phone', table_name='customers')
    op.drop_index('ix_leads_phone', table_name='leads')


def downgrade() -> None:
    # Recreating the global unique can FAIL if soft-deleted duplicates exist;
    # de-duplicating first is out of scope — documented in plan 015.
    op.create_index('ix_customers_phone', 'customers', ['phone'], unique=True)
    op.create_index('ix_leads_phone', 'leads', ['phone'], unique=True)
