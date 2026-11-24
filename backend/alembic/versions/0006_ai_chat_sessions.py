"""AI Chat Sessions and Messages persistence with composite indexes.

Revision ID: 0006_ai_chat_sessions
Revises: 0005_user_quota_sys_settings
Create Date: 2026-11-24
"""
from typing import Sequence, Union
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0006_ai_chat_sessions'
down_revision: Union[str, None] = '0005_user_quota_sys_settings'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create ai_chat_sessions table
    op.create_table(
        'ai_chat_sessions',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('title', sa.String(length=255), nullable=False, server_default='گفتگوی جدید'),
        sa.Column('summary', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_ai_chat_sessions_user_id', 'ai_chat_sessions', ['user_id'])
    op.create_index(
        'ix_ai_chat_sessions_user_updated',
        'ai_chat_sessions',
        ['user_id', sa.text('updated_at DESC')]
    )

    # 2. Create ai_chat_messages table
    op.create_table(
        'ai_chat_messages',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('session_id', sa.UUID(), nullable=False),
        sa.Column('role', sa.String(length=20), nullable=False),
        sa.Column('content', sa.Text(), nullable=False),
        sa.Column('widget_type', sa.String(length=50), nullable=True),
        sa.Column('widget_payload', postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column('reasoning_trace', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['session_id'], ['ai_chat_sessions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id')
    )
    op.create_index('ix_ai_chat_messages_session_id', 'ai_chat_messages', ['session_id'])
    op.create_index(
        'ix_ai_chat_messages_session_created',
        'ai_chat_messages',
        ['session_id', sa.text('created_at ASC')]
    )


def downgrade() -> None:
    # Drop ai_chat_messages
    op.drop_index('ix_ai_chat_messages_session_created', table_name='ai_chat_messages')
    op.drop_index('ix_ai_chat_messages_session_id', table_name='ai_chat_messages')
    op.drop_table('ai_chat_messages')

    # Drop ai_chat_sessions
    op.drop_index('ix_ai_chat_sessions_user_updated', table_name='ai_chat_sessions')
    op.drop_index('ix_ai_chat_sessions_user_id', table_name='ai_chat_sessions')
    op.drop_table('ai_chat_sessions')
