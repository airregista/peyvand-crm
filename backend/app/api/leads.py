import csv
import io
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.customer import Customer
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.utils.csv_sanitize import sanitize_csv_cell
from app.utils.normalize import normalize_phone
from app.schemas.lead import (
    LeadConvertRequest,
    LeadCreate,
    LeadResponse,
    LeadUpdate,
)
from app.services.lead_service import LeadService

router = APIRouter(prefix="/leads", tags=["Leads"])


def get_lead_service(db: AsyncSession = Depends(get_db)) -> LeadService:
    return LeadService(db)


@router.get("/export", response_class=Response)
async def export_leads_csv(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Export all leads as UTF-8-sig CSV for Excel compatibility (Admin & Manager only)."""
    res = await db.execute(
        select(Lead)
        .where(Lead.deleted_at.is_(None))
        .options(selectinload(Lead.assigned_to))
        .order_by(Lead.created_at.desc())
    )
    leads = res.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    # Persian/English headers
    writer.writerow(["نام کامل", "شماره تماس", "ایمیل", "نام شرکت", "منبع", "وضعیت", "اولویت", "کارشناس مسئول", "تاریخ ثبت"])

    status_labels = {
        LeadStatus.NEW: "جدید",
        LeadStatus.CONTACTED: "تماس برقرار شده",
        LeadStatus.QUALIFIED: "واجد شرایط",
        LeadStatus.CONVERTED: "تبدیل شده",
        LeadStatus.LOST: "رد شده / سوخته",
    }
    priority_labels = {
        LeadPriority.LOW: "کم",
        LeadPriority.MEDIUM: "متوسط",
        LeadPriority.HIGH: "زیاد",
        LeadPriority.URGENT: "فوری",
    }

    for l in leads:
        assigned_name = l.assigned_to.full_name if l.assigned_to else "تخصیص‌نیافته"
        writer.writerow([
            sanitize_csv_cell(l.full_name),
            sanitize_csv_cell(l.phone),
            sanitize_csv_cell(l.email or ""),
            sanitize_csv_cell(l.company_name or ""),
            sanitize_csv_cell(l.source or ""),
            status_labels.get(l.status, str(l.status)),
            priority_labels.get(l.priority, str(l.priority)),
            sanitize_csv_cell(assigned_name),
            l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
        ])

    csv_data = output.getvalue().encode("utf-8-sig")
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=peyvand_leads.csv"},
    )


@router.get("/template", response_class=Response)
async def download_leads_csv_template(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Download standard CSV template for bulk importing leads."""
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["full_name", "phone", "email", "company", "source", "priority"])
    writer.writerow(["علی رضایی", "09121112233", "ali@example.com", "شرکت آزمایشی", "وب‌سایت", "high"])

    csv_data = "\ufeff" + output.getvalue()
    return Response(
        content=csv_data.encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=leads_import_template.csv"},
    )


@router.post("/import")
async def import_leads_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: LeadService = Depends(get_lead_service),
):
    """Bulk import leads from CSV with deduplication and phone format checks."""
    MAX_IMPORT_BYTES = 5 * 1024 * 1024  # 5MB CSV cap (audit SEC-07)
    content = await file.read(MAX_IMPORT_BYTES + 1)
    if len(content) > MAX_IMPORT_BYTES:
        raise HTTPException(
            status_code=413,
            detail="حجم فایل CSV بیش از حد مجاز (۵ مگابایت) است.",
        )
    decoded = None
    for encoding in ("utf-8-sig", "utf-8", "cp1256"):
        try:
            decoded = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if decoded is None:
        raise HTTPException(
            status_code=400,
            detail="فایل CSV قابل رمزگشایی نیست. فرمت‌های مجاز: UTF-8 یا Windows-1256.",
        )

    reader = csv.reader(io.StringIO(decoded))
    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="فایل CSV ارسالی خالی است.")

    raw_headers = [h.strip().lower() for h in rows[0]]
    # Map headers to canonical names
    header_map = {}
    for idx, h in enumerate(raw_headers):
        if h in ["full_name", "name", "نام", "نام کامل"]:
            header_map["full_name"] = idx
        elif h in ["phone", "mobile", "شماره", "شماره تماس", "تلفن"]:
            header_map["phone"] = idx
        elif h in ["email", "ایمیل", "پست الکترونیک"]:
            header_map["email"] = idx
        elif h in ["company", "company_name", "شرکت", "نام شرکت"]:
            header_map["company"] = idx
        elif h in ["source", "منبع", "کانال ورود"]:
            header_map["source"] = idx
        elif h in ["priority", "اولویت"]:
            header_map["priority"] = idx

    if "phone" not in header_map or "full_name" not in header_map:
        raise HTTPException(
            status_code=400,
            detail="فایل CSV باید حداقل شامل ستون‌های نام (full_name) و شماره تماس (phone) باشد.",
        )

    imported_count = 0
    skipped_count = 0
    errors = []
    seen_in_batch = set()

    # First pass: normalize + in-batch dedup
    valid_rows = []
    for row_idx, row in enumerate(rows[1:], start=2):
        if not row or not any(row):
            continue

        full_name = row[header_map["full_name"]].strip() if len(row) > header_map["full_name"] else ""
        phone_raw = row[header_map["phone"]].strip() if len(row) > header_map["phone"] else ""

        if not phone_raw or not full_name:
            errors.append({"row": row_idx, "phone": phone_raw, "reason": "نام یا شماره تماس خالی است."})
            skipped_count += 1
            continue

        phone_clean = normalize_phone(phone_raw)
        if not phone_clean:
            errors.append({"row": row_idx, "phone": phone_raw, "reason": "فرمت شماره تماس نامعتبر است."})
            skipped_count += 1
            continue

        if phone_clean in seen_in_batch:
            errors.append({"row": row_idx, "phone": phone_clean, "reason": "شماره در همین فایل تکرار شده است."})
            skipped_count += 1
            continue
        seen_in_batch.add(phone_clean)

        valid_rows.append({
            "row": row_idx,
            "full_name": full_name,
            "phone": phone_clean,
            "email": row[header_map["email"]].strip() if "email" in header_map and len(row) > header_map["email"] else None,
            "company": row[header_map["company"]].strip() if "company" in header_map and len(row) > header_map["company"] else None,
            "source": row[header_map["source"]].strip() if "source" in header_map and len(row) > header_map["source"] else "ورود با فایل CSV",
            "priority_str": (row[header_map["priority"]].strip().lower() if "priority" in header_map and len(row) > header_map["priority"] else "medium"),
        })

    # Single set-based lookups (no N+1): customers + active leads
    phones = [r["phone"] for r in valid_rows]
    existing_customer_phones: set[str] = set()
    existing_lead_phones: set[str] = set()
    if phones:
        cust_res = await db.execute(
            select(Customer.phone).where(Customer.phone.in_(phones), Customer.deleted_at.is_(None))
        )
        existing_customer_phones = {p for (p,) in cust_res.all()}
        lead_res = await db.execute(
            select(Lead.phone).where(
                Lead.phone.in_(phones),
                Lead.deleted_at.is_(None),
                Lead.status != LeadStatus.CONVERTED,
            )
        )
        existing_lead_phones = {p for (p,) in lead_res.all()}

    assigned_id = await service.get_next_round_robin_agent() or current_user.id

    for r in valid_rows:
        if r["phone"] in existing_customer_phones:
            errors.append({"row": r["row"], "phone": r["phone"], "reason": "این شماره قبلاً به عنوان مشتری ثبت شده است."})
            skipped_count += 1
            continue
        if r["phone"] in existing_lead_phones:
            errors.append({"row": r["row"], "phone": r["phone"], "reason": "این شماره قبلاً در سرنخ‌های فعال ثبت شده است."})
            skipped_count += 1
            continue

        priority_val = LeadPriority.MEDIUM
        if r["priority_str"] in ["high", "زیاد"]:
            priority_val = LeadPriority.HIGH
        elif r["priority_str"] in ["urgent", "فوری"]:
            priority_val = LeadPriority.URGENT
        elif r["priority_str"] in ["low", "کم"]:
            priority_val = LeadPriority.LOW

        db.add(Lead(
            full_name=r["full_name"],
            phone=r["phone"],
            email=r["email"],
            company_name=r["company"],
            source=r["source"],
            status=LeadStatus.NEW,
            priority=priority_val,
            assigned_to_id=assigned_id,
        ))
        imported_count += 1

    # FR-007a + SC-002: single bulk flush + commit; a concurrent-import race is
    # reconciled after commit — attempted phones missing from the DB are reported
    # as skipped (per-row savepoints cost a round-trip each: measured 6.1s/1000)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="ورود گروهی به دلیل هم‌زمانی با عملیات دیگری متوقف شد. لطفاً فایل را دوباره بارگذاری کنید؛ ردیف‌های تکراری گزارش خواهند شد.",
        )

    if imported_count:
        attempted = [r["phone"] for r in valid_rows
                     if r["phone"] not in existing_customer_phones and r["phone"] not in existing_lead_phones]
        res = await db.execute(
            select(Lead.phone).where(Lead.phone.in_(attempted), Lead.deleted_at.is_(None),
                                     Lead.status != LeadStatus.CONVERTED)
        )
        landed = {p for (p,) in res.all()}
        for r in valid_rows:
            is_attempted = (r["phone"] not in existing_customer_phones
                            and r["phone"] not in existing_lead_phones)
            if is_attempted and r["phone"] not in landed:
                errors.append({"row": r["row"], "phone": r["phone"], "reason": "این شماره در حین عملیات توسط کاربر دیگری ثبت شد."})
                skipped_count += 1
                imported_count -= 1

    return {
        "status": "success",
        "total_rows": len(rows) - 1,
        "imported_count": imported_count,
        "skipped_count": skipped_count,
        "errors": errors,
    }


@router.get("", response_model=PaginatedResponse[LeadResponse])
async def list_leads(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    search: Optional[str] = Query(None),
    status: Optional[LeadStatus] = Query(None),
    priority: Optional[LeadPriority] = Query(None),
    source: Optional[str] = Query(None),
    assigned_to_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.list_leads(
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        status_filter=status,
        priority_filter=priority,
        source_filter=source,
        assigned_to_id=assigned_to_id,
    )


@router.post("", response_model=LeadResponse, status_code=status.HTTP_201_CREATED)
async def create_lead(
    payload: LeadCreate,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.create_lead(payload=payload, current_user=current_user)


@router.patch("/{lead_id}", response_model=LeadResponse)
async def update_lead(
    lead_id: uuid.UUID,
    payload: LeadUpdate,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.update_lead(lead_id=lead_id, payload=payload, current_user=current_user)


@router.post("/{lead_id}/convert")
async def convert_lead(
    lead_id: uuid.UUID,
    payload: LeadConvertRequest,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.convert_lead_to_customer(
        lead_id=lead_id, payload=payload, current_user=current_user
    )
