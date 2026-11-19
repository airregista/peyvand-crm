"""Unique active-phone indexes for customers & leads (FR-007a)

Pre-migration dedup: keeps the lowest-id active record per phone and soft-deletes
the rest, so the partial unique index can be created on existing data.

Revision ID: 0002_unique_active_phone
Revises: 0001_initial_schema
Create Date: 2026-11-19
"""
from typing import Sequence, Union

from sqlalchemy import text

from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0002_unique_active_phone'
down_revision: Union[str, None] = '0001_initial_schema'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # shortcut: lowest-id wins; soft-delete later duplicates, when to upgrade: manual merge of client data if notes/owners differ
    for table in ('customers', 'leads'):
        op.execute(
            f"""
            UPDATE {table} d
            SET deleted_at = now()
            WHERE d.deleted_at IS NULL
              AND EXISTS (
                  SELECT 1 FROM {table} k
                  WHERE k.phone = d.phone
                    AND k.deleted_at IS NULL
                    AND k.id < d.id
              )
            """
        )
        op.create_index(
            f'ix_{table}_phone_active',
            table,
            ['phone'],
            unique=True,
            postgresql_where=text('deleted_at IS NULL'),
        )


def downgrade() -> None:
    op.drop_index('ix_customers_phone_active', table_name='customers')
    op.drop_index('ix_leads_phone_active', table_name='leads')
