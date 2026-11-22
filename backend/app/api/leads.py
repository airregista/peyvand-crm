import uuid
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.customer import Customer
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.utils.csv_sanitize import sanitize_csv_cell
from app.schemas.lead import (
    LeadConvertRequest,
    LeadConvertResponse,
    LeadCreate,
    LeadRejectRequest,
    LeadResponse,
    LeadUpdate,
)
from app.services.csv_import import MAX_IMPORT_BYTES, run_csv_import, round_robin_iter, write_export_csv, ImportSpec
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

    rows = []
    for l in leads:
        assigned_name = l.assigned_to.full_name if l.assigned_to else "تخصیص‌نیافته"
        rows.append([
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

    # Persian/English headers
    return write_export_csv(
        ["نام کامل", "شماره تماس", "ایمیل", "نام شرکت", "منبع", "وضعیت", "اولویت", "کارشناس مسئول", "تاریخ ثبت"],
        rows,
        "peyvand_leads.csv",
    )


@router.get("/template", response_class=Response)
async def download_leads_csv_template(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Download standard CSV template for bulk importing leads."""
    return write_export_csv(
        ["full_name", "phone", "email", "company", "source", "priority"],
        [["علی رضایی", "09121112233", "ali@example.com", "شرکت آزمایشی", "وب‌سایت", "high"]],
        "leads_import_template.csv",
    )


@router.post("/import")
async def import_leads_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: LeadService = Depends(get_lead_service),
):
    """Bulk import leads from CSV with deduplication and phone format checks."""
    chunks = []
    total_bytes = 0
    chunk_size = 64 * 1024
    while chunk := await file.read(chunk_size):
        total_bytes += len(chunk)
        if total_bytes > MAX_IMPORT_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="حجم فایل CSV بیش از حد مجاز (۵ مگابایت) است.",
            )
        chunks.append(chunk)
    content = b"".join(chunks)
    spec = await _leads_spec(service, current_user)
    return await run_csv_import(content, db, spec, current_user)


async def _leads_spec(service: LeadService, current_user: User) -> ImportSpec:
    """Lead-specific pipeline steps for the shared CSV importer (plan 014)."""

    def build_row(base_row, row, header_map):
        return {
            **base_row,
            "email": row[header_map["email"]].strip() if "email" in header_map and len(row) > header_map["email"] else None,
            "company": row[header_map["company"]].strip() if "company" in header_map and len(row) > header_map["company"] else None,
            "source": row[header_map["source"]].strip() if "source" in header_map and len(row) > header_map["source"] else "ورود با فایل CSV",
            "priority_str": (row[header_map["priority"]].strip().lower() if "priority" in header_map and len(row) > header_map["priority"] else "medium"),
        }

    async def dedup_query(db, phones):
        # Single set-based lookups (no N+1): customers + active leads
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
        return existing_customer_phones, existing_lead_phones

    async def finalize(db, valid_rows, existing, current_user, errors):
        existing_customer_phones, existing_lead_phones = existing
        imported = 0
        skipped = 0
        attempted = []

        # In-memory round-robin: fetch agents+counts once, rotate per row
        # (audit CORRECTNESS-12 — previously every lead got the same assignee)
        agent_ids, counts = await service.get_round_robin_agents_and_counts()
        rotation = round_robin_iter(agent_ids, counts) if agent_ids else None

        for r in valid_rows:
            if r["phone"] in existing_customer_phones:
                errors.append({"row": r["row"], "phone": r["phone"], "reason": "این شماره قبلاً به عنوان مشتری ثبت شده است."})
                skipped += 1
                continue
            if r["phone"] in existing_lead_phones:
                errors.append({"row": r["row"], "phone": r["phone"], "reason": "این شماره قبلاً در سرنخ‌های فعال ثبت شده است."})
                skipped += 1
                continue

            priority_val = LeadPriority.MEDIUM
            if r["priority_str"] in ["high", "زیاد"]:
                priority_val = LeadPriority.HIGH
            elif r["priority_str"] in ["urgent", "فوری"]:
                priority_val = LeadPriority.URGENT
            elif r["priority_str"] in ["low", "کم"]:
                priority_val = LeadPriority.LOW

            db.add(Lead(
                full_name=r["name"],
                phone=r["phone"],
                email=r["email"],
                company_name=r["company"],
                source=r["source"],
                status=LeadStatus.NEW,
                priority=priority_val,
                assigned_to_id=next(rotation) if rotation else current_user.id,
            ))
            imported += 1
            attempted.append((r["row"], r["phone"]))

        return {"imported": imported, "skipped": skipped, "attempted": attempted}

    async def reconcile_query(db, phones):
        res = await db.execute(
            select(Lead.phone).where(Lead.phone.in_(phones), Lead.deleted_at.is_(None),
                                     Lead.status != LeadStatus.CONVERTED)
        )
        return {p for (p,) in res.all()}

    return ImportSpec(
        name_column="full_name",
        header_synonyms={
            "full_name": ["full_name", "name", "نام", "نام کامل"],
            "phone": ["phone", "mobile", "شماره", "شماره تماس", "تلفن"],
            "email": ["email", "ایمیل", "پست الکترونیک", "پست الکترونیکی"],
            "company": ["company", "company_name", "شرکت", "نام شرکت"],
            "source": ["source", "منبع", "کانال ورود"],
            "priority": ["priority", "اولویت"],
        },
        required_error="فایل CSV باید حداقل شامل ستون‌های نام (full_name) و شماره تماس (phone) باشد.",
        build_row=build_row,
        dedup_query=dedup_query,
        finalize=finalize,
        reconcile_query=reconcile_query,
        reconcile_reason="این شماره در حین عملیات توسط کاربر دیگری ثبت شد.",
    )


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


@router.post("/{lead_id}/convert", response_model=LeadConvertResponse)
async def convert_lead(
    lead_id: uuid.UUID,
    payload: LeadConvertRequest,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.convert_lead_to_customer(
        lead_id=lead_id, payload=payload, current_user=current_user
    )


@router.post("/{lead_id}/reject", response_model=LeadResponse)
async def reject_lead(
    lead_id: uuid.UUID,
    payload: LeadRejectRequest,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    return await service.reject_lead(
        lead_id=lead_id, payload=payload, current_user=current_user
    )

