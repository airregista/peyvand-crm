"""Add company deleted_at index.

Revision ID: 0007_company_deleted_at_index
Revises: 0006_ai_chat_sessions
Create Date: 2026-11-24
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0007_company_deleted_at_index'
down_revision: Union[str, None] = '0006_ai_chat_sessions'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        'ix_companies_deleted_at',
        'companies',
        ['deleted_at'],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index('ix_companies_deleted_at', table_name='companies')
