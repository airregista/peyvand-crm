"""Automation history log table (cancelled delayed actions are persisted).

Revision ID: 0008_automation_logs
Revises: 0007_company_deleted_at_index
Create Date: 2026-11-25
"""
from typing import Sequence, Union
import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = '0008_automation_logs'
down_revision: Union[str, None] = '0007_company_deleted_at_index'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'automation_logs',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('rule_id', sa.UUID(), nullable=True),
        sa.Column('entity_id', sa.UUID(), nullable=True),
        sa.Column('action_type', sa.String(length=50), nullable=False),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='executed'),
        sa.Column('reason', sa.String(length=255), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['rule_id'], ['automation_rules.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_automation_logs_rule_id', 'automation_logs', ['rule_id'])
    op.create_index('ix_automation_logs_entity_id', 'automation_logs', ['entity_id'])


def downgrade() -> None:
    op.drop_index('ix_automation_logs_entity_id', table_name='automation_logs')
    op.drop_index('ix_automation_logs_rule_id', table_name='automation_logs')
    op.drop_table('automation_logs')
