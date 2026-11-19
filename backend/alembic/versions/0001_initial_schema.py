"""Initial schema migration with all core models (regenerated from models metadata)

Revision ID: 0001_initial_schema
Revises: None
Create Date: 2026-11-19
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '0001_initial_schema'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('pipelines',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('title', sa.String(length=100), nullable=False),
sa.Column('is_default', sa.Boolean(), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.PrimaryKeyConstraint('id')
)

    op.create_table('users',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('phone', sa.String(length=20), nullable=False),
sa.Column('full_name', sa.String(length=100), nullable=False),
sa.Column('email', sa.String(length=255), nullable=True),
sa.Column('role', sa.Enum('ADMIN', 'SALES_MANAGER', 'SALES_AGENT', name='user_role', native_enum=False), nullable=False),
sa.Column('is_active', sa.Boolean(), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)
    op.create_index(op.f('ix_users_phone'), 'users', ['phone'], unique=True)

    op.create_table('attachments',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('file_name', sa.String(length=255), nullable=False),
sa.Column('file_path', sa.String(length=500), nullable=False),
sa.Column('file_size', sa.Integer(), nullable=False),
sa.Column('mime_type', sa.String(length=100), nullable=False),
sa.Column('entity_type', sa.Enum('CUSTOMER', 'DEAL', 'LEAD', name='attachment_entity_type', native_enum=False), nullable=False),
sa.Column('entity_id', sa.UUID(), nullable=False),
sa.Column('uploaded_by_id', sa.UUID(), nullable=True),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.ForeignKeyConstraint(['uploaded_by_id'], ['users.id'], ondelete='SET NULL'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_attachments_entity_id'), 'attachments', ['entity_id'], unique=False)
    op.create_index(op.f('ix_attachments_entity_type'), 'attachments', ['entity_type'], unique=False)

    op.create_table('automation_rules',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('name', sa.String(length=150), nullable=False),
sa.Column('event_trigger', sa.String(length=100), nullable=False),
sa.Column('conditions', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('actions', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('is_active', sa.Boolean(), nullable=False),
sa.Column('execution_count', sa.Integer(), nullable=False),
sa.Column('author_id', sa.UUID(), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['author_id'], ['users.id'], ondelete='RESTRICT'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_automation_rules_event_trigger'), 'automation_rules', ['event_trigger'], unique=False)

    op.create_table('campaigns',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('title', sa.String(length=200), nullable=False),
sa.Column('channel', sa.Enum('SMS', 'EMAIL', name='campaign_channel', native_enum=False), nullable=False),
sa.Column('template_content', sa.Text(), nullable=False),
sa.Column('target_filter', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('status', sa.Enum('DRAFT', 'QUEUED', 'SENDING', 'COMPLETED', 'FAILED', name='campaign_status', native_enum=False), nullable=False),
sa.Column('total_recipients', sa.Integer(), nullable=False),
sa.Column('sent_count', sa.Integer(), nullable=False),
sa.Column('failed_count', sa.Integer(), nullable=False),
sa.Column('author_id', sa.UUID(), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['author_id'], ['users.id'], ondelete='RESTRICT'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_campaigns_status'), 'campaigns', ['status'], unique=False)

    op.create_table('companies',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('name', sa.String(length=150), nullable=False),
sa.Column('industry', sa.String(length=100), nullable=True),
sa.Column('phone', sa.String(length=20), nullable=True),
sa.Column('website', sa.String(length=255), nullable=True),
sa.Column('address', sa.Text(), nullable=True),
sa.Column('owner_id', sa.UUID(), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='RESTRICT'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_companies_name'), 'companies', ['name'], unique=False)
    op.create_index(op.f('ix_companies_owner_id'), 'companies', ['owner_id'], unique=False)

    op.create_table('pipeline_stages',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('pipeline_id', sa.UUID(), nullable=False),
sa.Column('title', sa.String(length=100), nullable=False),
sa.Column('order_index', sa.Integer(), nullable=False),
sa.Column('win_probability', sa.Integer(), nullable=False),
sa.Column('rotten_days', sa.Integer(), nullable=False),
sa.Column('color_token', sa.String(length=50), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.ForeignKeyConstraint(['pipeline_id'], ['pipelines.id'], ondelete='CASCADE'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_pipeline_stages_pipeline_id'), 'pipeline_stages', ['pipeline_id'], unique=False)

    op.create_table('campaign_logs',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('campaign_id', sa.UUID(), nullable=False),
sa.Column('recipient_phone_or_email', sa.String(length=255), nullable=False),
sa.Column('status', sa.String(length=50), nullable=False),
sa.Column('provider_message_id', sa.String(length=100), nullable=True),
sa.Column('error_message', sa.Text(), nullable=True),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.ForeignKeyConstraint(['campaign_id'], ['campaigns.id'], ondelete='CASCADE'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_campaign_logs_campaign_id'), 'campaign_logs', ['campaign_id'], unique=False)

    op.create_table('customers',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('name', sa.String(length=150), nullable=False),
sa.Column('phone', sa.String(length=20), nullable=False),
sa.Column('email', sa.String(length=255), nullable=True),
sa.Column('role_title', sa.String(length=100), nullable=True),
sa.Column('company_id', sa.UUID(), nullable=True),
sa.Column('source', sa.String(length=100), nullable=False),
sa.Column('owner_id', sa.UUID(), nullable=False),
sa.Column('tags', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('custom_fields', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['company_id'], ['companies.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='RESTRICT'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_customers_company_id'), 'customers', ['company_id'], unique=False)
    op.create_index(op.f('ix_customers_email'), 'customers', ['email'], unique=False)
    op.create_index(op.f('ix_customers_name'), 'customers', ['name'], unique=False)
    op.create_index(op.f('ix_customers_owner_id'), 'customers', ['owner_id'], unique=False)
    op.create_index(op.f('ix_customers_phone'), 'customers', ['phone'], unique=True)

    op.create_table('customer_timelines',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('customer_id', sa.UUID(), nullable=False),
sa.Column('type', sa.String(length=50), nullable=False),
sa.Column('title', sa.String(length=200), nullable=False),
sa.Column('detail', sa.Text(), nullable=False),
sa.Column('author_id', sa.UUID(), nullable=True),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.ForeignKeyConstraint(['author_id'], ['users.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ondelete='CASCADE'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_customer_timelines_customer_id'), 'customer_timelines', ['customer_id'], unique=False)

    op.create_table('deals',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('title', sa.String(length=200), nullable=False),
sa.Column('pipeline_id', sa.UUID(), nullable=True),
sa.Column('stage_id', sa.UUID(), nullable=True),
sa.Column('customer_id', sa.UUID(), nullable=False),
sa.Column('owner_id', sa.UUID(), nullable=False),
sa.Column('value', sa.Numeric(precision=15, scale=2), nullable=False),
sa.Column('currency', sa.Enum('TOMAN', 'USD', 'EUR', name='currency_code', native_enum=False), nullable=False),
sa.Column('status', sa.Enum('OPEN', 'WON', 'LOST', name='deal_status', native_enum=False), nullable=False),
sa.Column('expected_close_date', sa.DateTime(timezone=True), nullable=True),
sa.Column('lost_reason_category', sa.String(length=100), nullable=True),
sa.Column('lost_reason_notes', sa.Text(), nullable=True),
sa.Column('last_activity_at', sa.DateTime(timezone=True), nullable=False),
sa.Column('custom_fields', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ondelete='RESTRICT'),
sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='RESTRICT'),
sa.ForeignKeyConstraint(['pipeline_id'], ['pipelines.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['stage_id'], ['pipeline_stages.id'], ondelete='SET NULL'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_deals_customer_id'), 'deals', ['customer_id'], unique=False)
    op.create_index(op.f('ix_deals_owner_id'), 'deals', ['owner_id'], unique=False)
    op.create_index(op.f('ix_deals_pipeline_id'), 'deals', ['pipeline_id'], unique=False)
    op.create_index(op.f('ix_deals_stage_id'), 'deals', ['stage_id'], unique=False)
    op.create_index(op.f('ix_deals_status'), 'deals', ['status'], unique=False)
    op.create_index(op.f('ix_deals_title'), 'deals', ['title'], unique=False)

    op.create_table('leads',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('full_name', sa.String(length=150), nullable=False),
sa.Column('phone', sa.String(length=20), nullable=False),
sa.Column('email', sa.String(length=255), nullable=True),
sa.Column('company_name', sa.String(length=150), nullable=True),
sa.Column('source', sa.String(length=100), nullable=False),
sa.Column('status', sa.Enum('NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST', name='lead_status', native_enum=False), nullable=False),
sa.Column('priority', sa.Enum('LOW', 'MEDIUM', 'HIGH', 'URGENT', name='lead_priority', native_enum=False), nullable=False),
sa.Column('assigned_to_id', sa.UUID(), nullable=True),
sa.Column('converted_customer_id', sa.UUID(), nullable=True),
sa.Column('lost_reason', sa.String(length=255), nullable=True),
sa.Column('notes', sa.Text(), nullable=True),
sa.Column('custom_fields', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['assigned_to_id'], ['users.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['converted_customer_id'], ['customers.id'], ondelete='SET NULL'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_leads_assigned_to_id'), 'leads', ['assigned_to_id'], unique=False)
    op.create_index(op.f('ix_leads_converted_customer_id'), 'leads', ['converted_customer_id'], unique=False)
    op.create_index(op.f('ix_leads_email'), 'leads', ['email'], unique=False)
    op.create_index(op.f('ix_leads_full_name'), 'leads', ['full_name'], unique=False)
    op.create_index(op.f('ix_leads_phone'), 'leads', ['phone'], unique=True)
    op.create_index(op.f('ix_leads_priority'), 'leads', ['priority'], unique=False)
    op.create_index(op.f('ix_leads_status'), 'leads', ['status'], unique=False)

    op.create_table('activities',
sa.Column('id', sa.UUID(), nullable=False),
sa.Column('title', sa.String(length=200), nullable=False),
sa.Column('type', sa.Enum('TASK', 'CALL', 'MEETING', 'NOTE', name='activity_type', native_enum=False), nullable=False),
sa.Column('due_date', sa.DateTime(timezone=True), nullable=False),
sa.Column('is_done', sa.Boolean(), nullable=False),
sa.Column('assigned_to_id', sa.UUID(), nullable=False),
sa.Column('customer_id', sa.UUID(), nullable=True),
sa.Column('deal_id', sa.UUID(), nullable=True),
sa.Column('lead_id', sa.UUID(), nullable=True),
sa.Column('note', sa.Text(), nullable=True),
sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
sa.ForeignKeyConstraint(['assigned_to_id'], ['users.id'], ondelete='CASCADE'),
sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['deal_id'], ['deals.id'], ondelete='SET NULL'),
sa.ForeignKeyConstraint(['lead_id'], ['leads.id'], ondelete='SET NULL'),
sa.PrimaryKeyConstraint('id')
)

    op.create_index(op.f('ix_activities_assigned_to_id'), 'activities', ['assigned_to_id'], unique=False)
    op.create_index(op.f('ix_activities_customer_id'), 'activities', ['customer_id'], unique=False)
    op.create_index(op.f('ix_activities_deal_id'), 'activities', ['deal_id'], unique=False)
    op.create_index(op.f('ix_activities_due_date'), 'activities', ['due_date'], unique=False)
    op.create_index(op.f('ix_activities_is_done'), 'activities', ['is_done'], unique=False)
    op.create_index(op.f('ix_activities_lead_id'), 'activities', ['lead_id'], unique=False)
    op.create_index(op.f('ix_activities_type'), 'activities', ['type'], unique=False)

def downgrade() -> None:
    op.drop_table('activities')
    op.drop_table('activities')
    op.drop_table('leads')
    op.drop_table('leads')
    op.drop_table('deals')
    op.drop_table('deals')
    op.drop_table('customer_timelines')
    op.drop_table('customer_timelines')
    op.drop_table('customers')
    op.drop_table('customers')
    op.drop_table('campaign_logs')
    op.drop_table('campaign_logs')
    op.drop_table('pipeline_stages')
    op.drop_table('pipeline_stages')
    op.drop_table('companies')
    op.drop_table('companies')
    op.drop_table('campaigns')
    op.drop_table('campaigns')
    op.drop_table('automation_rules')
    op.drop_table('automation_rules')
    op.drop_table('attachments')
    op.drop_table('attachments')
    op.drop_table('users')
    op.drop_table('users')
    op.drop_table('pipelines')
