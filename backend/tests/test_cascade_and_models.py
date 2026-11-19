import pytest
from app.core.database import Base
import app.models  # Ensures all models are registered
from app.models.customer import Company, Customer
from app.models.user import User


def test_all_12_models_in_metadata():
    """Verify Base.metadata discovers all core system tables."""
    table_names = set(Base.metadata.tables.keys())
    expected_tables = {
        "users",
        "companies",
        "customers",
        "customer_timelines",
        "leads",
        "pipelines",
        "pipeline_stages",
        "deals",
        "activities",
        "attachments",
        "campaigns",
        "campaign_logs",
        "automation_rules",
    }
    for table in expected_tables:
        assert table in table_names, f"Table '{table}' missing from Base.metadata"


def test_company_customers_cascade_settings():
    """Verify Company.customers cascade does NOT include delete-orphan."""
    company_mapper = Company.__mapper__
    customers_rel = company_mapper.relationships["customers"]
    
    # cascade should contain save-update and merge, but NOT delete or delete-orphan
    assert "delete-orphan" not in customers_rel.cascade
    assert "delete" not in customers_rel.cascade
    assert "save-update" in customers_rel.cascade
    assert "merge" in customers_rel.cascade


def test_customer_owner_relationship_exists():
    """Verify Customer has owner relationship mapped to User."""
    customer_mapper = Customer.__mapper__
    assert "owner" in customer_mapper.relationships
    owner_rel = customer_mapper.relationships["owner"]
    assert owner_rel.mapper.class_ == User


def test_customer_company_foreign_key_ondelete_set_null():
    """Verify Customer.company_id has ondelete='SET NULL'."""
    customer_table = Base.metadata.tables["customers"]
    company_fk = None
    for fk in customer_table.foreign_keys:
        if fk.column.table.name == "companies":
            company_fk = fk
            break
    assert company_fk is not None
    assert company_fk.ondelete == "SET NULL"
