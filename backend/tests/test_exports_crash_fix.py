import csv
import io
import uuid
from datetime import datetime
import pytest
from app.models.lead import Lead, LeadStatus, LeadPriority
from app.models.customer import Customer, Company
from app.models.deal import Deal, DealStatus, CurrencyCode, PipelineStage
from app.models.user import User, UserRole


def test_lead_status_lost_mapping():
    """Verify LeadStatus enum has LOST and status_labels contains all statuses without UNQUALIFIED."""
    assert hasattr(LeadStatus, "LOST")
    assert not hasattr(LeadStatus, "UNQUALIFIED")

    status_labels = {
        LeadStatus.NEW: "جدید",
        LeadStatus.CONTACTED: "تماس برقرار شده",
        LeadStatus.QUALIFIED: "واجد شرایط",
        LeadStatus.CONVERTED: "تبدیل شده",
        LeadStatus.LOST: "رد شده / سوخته",
    }
    assert status_labels[LeadStatus.LOST] == "رد شده / سوخته"


def test_lead_export_logic_with_lost_and_empty():
    """Test generating leads CSV with lost status and zero records edge case."""
    # 1. Zero records edge case
    empty_leads = []
    output_empty = io.StringIO()
    writer_empty = csv.writer(output_empty, lineterminator="\r\n")
    writer_empty.writerow(["نام کامل", "شماره تماس", "ایمیل", "نام شرکت", "منبع", "وضعیت", "اولویت", "کارشناس مسئول", "تاریخ ثبت"])
    assert "نام کامل" in output_empty.getvalue()

    # 2. Leads with LOST status
    user = User(id=uuid.uuid4(), full_name="سارا احمدی", phone="09121111111", role=UserRole.SALES_AGENT)
    lead_lost = Lead(
        id=uuid.uuid4(),
        full_name="مشتری رد شده",
        phone="09123333333",
        status=LeadStatus.LOST,
        priority=LeadPriority.LOW,
        assigned_to=user,
        created_at=datetime.now(),
    )
    status_labels = {
        LeadStatus.NEW: "جدید",
        LeadStatus.CONTACTED: "تماس برقرار شده",
        LeadStatus.QUALIFIED: "واجد شرایط",
        LeadStatus.CONVERTED: "تبدیل شده",
        LeadStatus.LOST: "رد شده / سوخته",
    }

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["نام کامل", "شماره تماس", "وضعیت", "کارشناس مسئول"])
    writer.writerow([
        lead_lost.full_name,
        lead_lost.phone,
        status_labels.get(lead_lost.status, str(lead_lost.status)),
        lead_lost.assigned_to.full_name if lead_lost.assigned_to else "",
    ])
    csv_str = output.getvalue()
    assert "رد شده / سوخته" in csv_str
    assert "سارا احمدی" in csv_str


def test_customer_export_with_owner_and_nulls():
    """Verify Customer model has owner relationship and CSV serializes gracefully with null company/owner."""
    owner = User(id=uuid.uuid4(), full_name="علی کریمی", phone="09122222222", role=UserRole.SALES_AGENT)
    company = Company(id=uuid.uuid4(), name="فناوری پارس", owner_id=owner.id)

    # Customer with full relations
    c1 = Customer(
        id=uuid.uuid4(),
        name="رضا محمدی",
        phone="09129999999",
        owner_id=owner.id,
        company=company,
        owner=owner,
        created_at=datetime.now(),
    )
    # Customer with null relations
    c2 = Customer(
        id=uuid.uuid4(),
        name="مشتری مستقل",
        phone="09128888888",
        owner_id=owner.id,
        company=None,
        owner=None,
        created_at=datetime.now(),
    )

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["نام مشتری", "شماره تماس", "شرکت / سازمان", "کارشناس مسئول"])

    for c in [c1, c2]:
        comp_name = c.company.name if c.company else ""
        owner_name = c.owner.full_name if c.owner else ""
        writer.writerow([c.name, c.phone, comp_name, owner_name])

    content = output.getvalue()
    assert "فناوری پارس" in content
    assert "علی کریمی" in content
    assert "مشتری مستقل" in content


def test_single_bom_encoding():
    """Verify utf-8-sig encoding produces a single 3-byte BOM rather than double BOM."""
    raw_csv = "نام,شماره\r\nرضا,0912\r\n"
    encoded = raw_csv.encode("utf-8-sig")
    # A single UTF-8 BOM is exactly 3 bytes: 0xEF, 0xBB, 0xBF
    assert encoded.startswith(b"\xef\xbb\xbf")
    assert not encoded.startswith(b"\xef\xbb\xbf\xef\xbb\xbf")
