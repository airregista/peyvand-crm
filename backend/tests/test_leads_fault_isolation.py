"""Spec 005 convergence tests: lead fault isolation, company linkage, 5MB bound.

SC-001: lead creation survives automation exceptions (HTTP 201, lead committed).
SC-002: CSV import creates + links companies (one company per unique name).
SC-003: >5MB import upload aborts with 413 (streamed, not buffered).
"""
import csv
import io

import pytest
from sqlalchemy import select

from tests.conftest import unique_digits

pytestmark = pytest.mark.db


def _csv_bytes(rows: list) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    for r in rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8")


@pytest.mark.asyncio
async def test_create_lead_automation_error_does_not_fail_lead(
    client, db_session_commit, seeded_users, manager_headers, cleanup, monkeypatch, caplog
):
    """Automation dispatch raising mid-request → lead still committed + 201 (FR-001/SC-001)."""
    import logging

    from app.models.lead import Lead
    suffix = unique_digits()
    phone = f"0936{suffix}"

    class ExplodingEngine:
        def __init__(self, db):
            pass

        async def execute_event(self, event_trigger, entity_data):
            raise RuntimeError("automation blew up")

    # create_lead imports AutomationEngine function-locally from
    # app.services.automation_service — patch it at that source module
    import app.services.automation_service as automation_mod
    monkeypatch.setattr(automation_mod, "AutomationEngine", ExplodingEngine)

    with caplog.at_level(logging.ERROR, logger="app.services.lead_service"):
        res = await client.post(
            "/api/v1/leads",
            headers=manager_headers,
            json={
                "full_name": f"سرنخ مقاوم {suffix}",
                "phone": phone,
                "source": "تست",
            },
        )
    assert res.status_code == 201, res.text
    assert res.json()["phone"] == phone

    lead = (
        await db_session_commit.execute(select(Lead).where(Lead.phone == phone))
    ).scalar_one()
    cleanup(lead)
    assert lead.id is not None
    # FR-002: the failure is logged with diagnostic detail, not swallowed
    assert any(
        "on_lead_created" in r.message for r in caplog.records
    ), "automation failure must be logged"


@pytest.mark.asyncio
async def test_import_creates_and_links_companies(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Rows referencing new + existing + repeated-new company names → one company
    per unique name, every imported customer linked (FR-003/FR-004/SC-002)."""
    from app.models.customer import Company, Customer

    suffix = unique_digits()
    existing_name = f"شرکت موجود {suffix}"
    existing_company = Company(
        name=existing_name, owner_id=seeded_users["manager"].id
    )
    db_session_commit.add(existing_company)
    await db_session_commit.commit()
    await db_session_commit.refresh(existing_company)
    cleanup(existing_company)

    shared_new = f"شرکت تازه {suffix}"
    rows = [
        ["name", "phone", "company"],
        [f"کارمند الف {suffix}", f"0936{suffix}", shared_new],      # new company
        [f"کارمند ب {suffix}", f"0937{suffix}", shared_new],        # same new company
        [f"کارمند ج {suffix}", f"0938{suffix}", existing_name],     # existing company
    ]
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("companies.csv", _csv_bytes(rows), "text/csv")},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["imported_count"] == 3, body
    # contract §2: response reports companies created / customers linked
    assert body["companies_created"] == 1, body
    assert body["customers_linked_to_companies"] == 3, body

    companies = (
        await db_session_commit.execute(
            select(Company).where(Company.name == shared_new)
        )
    ).scalars().all()
    cleanup(*companies)
    assert len(companies) == 1, "duplicate new names must create exactly one company"

    customers = (
        await db_session_commit.execute(
            select(Customer).where(
                Customer.phone.in_([f"0936{suffix}", f"0937{suffix}", f"0938{suffix}"])
            )
        )
    ).scalars().all()
    cleanup(*customers)
    assert len(customers) == 3
    by_phone = {c.phone: c for c in customers}
    assert by_phone[f"0936{suffix}"].company_id == companies[0].id
    assert by_phone[f"0937{suffix}"].company_id == companies[0].id
    assert by_phone[f"0938{suffix}"].company_id == existing_company.id


@pytest.mark.asyncio
async def test_import_oversize_413(client, manager_headers):
    """Payload > 5MB (5,242,880 bytes) → 413, aborted by the streamed cap (SC-003)."""
    # header + one row whose padding cell pushes total bytes past the cap
    big_cell = "x" * (5 * 1024 * 1024 + 100)
    payload = (
        b"name,phone\n" + f"بزرگ,09360000000,{big_cell}".encode("utf-8")
    )
    assert len(payload) > 5 * 1024 * 1024
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("big.csv", payload, "text/csv")},
    )
    assert res.status_code == 413
    assert "مگابایت" in res.json()["detail"]
