import uuid
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, or_, select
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
from app.services.export_service import ExportService
from app.services.lead_service import LeadService

router = APIRouter(prefix="/leads", tags=["Leads"])


def get_lead_service(db: AsyncSession = Depends(get_db)) -> LeadService:
    return LeadService(db)


@router.get("/export")
async def export_leads_csv(
    status_filter: Optional[str] = Query(None, alias="status"),
    priority_filter: Optional[str] = Query(None, alias="priority"),
    search: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    owner_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Streaming export leads as UTF-8 BOM CSV with role-based filtering (FR-020, T037)."""
    query = (
        select(Lead)
        .where(Lead.deleted_at.is_(None))
        .options(selectinload(Lead.assigned_to))
        .order_by(Lead.created_at.desc())
    )

    # Role-based scoping: sales agents export only their assigned leads
    if current_user.role == UserRole.SALES_AGENT:
        query = query.where(Lead.assigned_to_id == current_user.id)
    elif isinstance(owner_id, uuid.UUID):
        query = query.where(Lead.assigned_to_id == owner_id)

    if isinstance(status_filter, str) and status_filter.strip():
        try:
            st = LeadStatus(status_filter.lower().strip())
            query = query.where(Lead.status == st)
        except ValueError:
            pass

    if isinstance(priority_filter, str) and priority_filter.strip():
        try:
            pri = LeadPriority(priority_filter.lower().strip())
            query = query.where(Lead.priority == pri)
        except ValueError:
            pass

    # Free-string equality, exact mirror of lead_service.list_leads source_filter
    if source:
        query = query.where(Lead.source == source)

    if isinstance(search, str) and search.strip():
        q = search.strip()
        query = query.where(
            or_(
                Lead.full_name.ilike(f"%{q}%"),
                Lead.phone.ilike(f"%{q}%"),
                Lead.company_name.ilike(f"%{q}%"),
            )
        )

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

    async def lead_row_generator():
        if hasattr(db, "stream_scalars"):
            stream_res = await db.stream_scalars(query)
            async for l in stream_res:
                assigned_name = l.assigned_to.full_name if l.assigned_to else "تخصیص‌نیافته"
                yield [
                    l.full_name,
                    l.phone,
                    l.email or "",
                    l.company_name or "",
                    l.source or "",
                    status_labels.get(l.status, str(l.status)),
                    priority_labels.get(l.priority, str(l.priority)),
                    assigned_name,
                    l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
                ]
        else:
            res = await db.execute(query)
            for l in res.scalars().all():
                assigned_name = l.assigned_to.full_name if l.assigned_to else "تخصیص‌نیافته"
                yield [
                    l.full_name,
                    l.phone,
                    l.email or "",
                    l.company_name or "",
                    l.source or "",
                    status_labels.get(l.status, str(l.status)),
                    priority_labels.get(l.priority, str(l.priority)),
                    assigned_name,
                    l.created_at.strftime("%Y-%m-%d %H:%M") if l.created_at else "",
                ]

    headers = ["نام کامل", "شماره تماس", "ایمیل", "نام شرکت", "منبع", "وضعیت", "اولویت", "کارشناس مسئول", "تاریخ ثبت"]
    return ExportService.stream_csv(headers, lead_row_generator(), "peyvand_leads.csv")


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
        raw_source = (
            row[header_map["source"]].strip()
            if "source" in header_map and len(row) > header_map["source"]
            else ""
        )
        return {
            **base_row,
            "email": (row[header_map["email"]].strip() or None) if "email" in header_map and len(row) > header_map["email"] else None,
            "company": (row[header_map["company"]].strip() or None) if "company" in header_map and len(row) > header_map["company"] else None,
            "source": raw_source or "ورود با فایل CSV",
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
            "source": ["source", "lead_source", "منبع", "منبع جذب", "منبع سرنخ", "کانال ورود"],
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


@router.delete("/{lead_id}")
async def delete_lead(
    lead_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    service: LeadService = Depends(get_lead_service),
):
    await service.soft_delete_lead(lead_id=lead_id, current_user=current_user)
    return {"message": "سرنخ به سطل بازیافت منتقل شد"}

