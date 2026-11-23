"""User monthly_quota column and system_settings table.

Revision ID: 0005_user_quota_sys_settings
Revises: 0004_hot_path_indexes
Create Date: 2026-11-23
"""
from typing import Sequence, Union
import uuid
from datetime import datetime, timezone
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0005_user_quota_sys_settings'
down_revision: Union[str, None] = '0004_hot_path_indexes'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add monthly_quota to users
    op.add_column('users', sa.Column('monthly_quota', sa.Numeric(precision=15, scale=2), nullable=True))

    # 2. Create system_settings table
    op.create_table(
        'system_settings',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('key', sa.String(length=100), nullable=False),
        sa.Column('value', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column('description', sa.String(length=255), nullable=True),
        sa.Column('updated_by_id', sa.UUID(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['updated_by_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_system_settings_key'), 'system_settings', ['key'], unique=True)

    # 3. Seed default_monthly_quota
    system_settings_table = sa.table(
        'system_settings',
        sa.column('id', sa.UUID()),
        sa.column('key', sa.String),
        sa.column('value', postgresql.JSONB),
        sa.column('description', sa.String),
        sa.column('created_at', sa.DateTime(timezone=True)),
        sa.column('updated_at', sa.DateTime(timezone=True)),
    )
    op.bulk_insert(
        system_settings_table,
        [
            {
                'id': uuid.uuid4(),
                'key': 'default_monthly_quota',
                'value': {'amount': 50000000.0, 'currency': 'toman'},
                'description': 'سهمیه پیش‌فرض فروش ماهانه کارشناسان به تومان',
                'created_at': datetime.now(timezone.utc),
                'updated_at': datetime.now(timezone.utc),
            }
        ]
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_system_settings_key'), table_name='system_settings')
    op.drop_table('system_settings')
    op.drop_column('users', 'monthly_quota')
