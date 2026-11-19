import csv
import io
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.customer import Company, Customer, CustomerTimeline
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.utils.csv_sanitize import sanitize_csv_cell
from app.utils.normalize import normalize_phone
from app.schemas.customer import (
    CompanyCreate,
    CompanyResponse,
    CustomerCreate,
    CustomerResponse,
    CustomerTimelineCreate,
    CustomerTimelineResponse,
    CustomerUpdate,
)
from app.services.customer_service import CustomerService

router = APIRouter(prefix="/customers", tags=["Customers & Companies"])


def get_customer_service(db: AsyncSession = Depends(get_db)) -> CustomerService:
    return CustomerService(db)


@router.get("/export", response_class=Response)
async def export_customers_csv(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Export all customers as UTF-8-sig CSV for Excel compatibility (Admin & Manager only)."""
    res = await db.execute(
        select(Customer)
        .where(Customer.deleted_at.is_(None))
        .options(selectinload(Customer.company), selectinload(Customer.owner))
        .order_by(Customer.created_at.desc())
    )
    customers = res.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["نام مشتری", "شماره تماس", "ایمیل", "شرکت / سازمان", "منبع آشنایی", "کارشناس مسئول", "تاریخ ثبت"])

    for c in customers:
        comp_name = c.company.name if c.company else ""
        owner_name = c.owner.full_name if c.owner else ""
        writer.writerow([
            sanitize_csv_cell(c.name),
            sanitize_csv_cell(c.phone),
            sanitize_csv_cell(c.email or ""),
            sanitize_csv_cell(comp_name),
            sanitize_csv_cell(c.source or ""),
            sanitize_csv_cell(owner_name),
            c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "",
        ])

    csv_data = output.getvalue().encode("utf-8-sig")
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=peyvand_customers.csv"},
    )


@router.get("/template", response_class=Response)
async def download_customers_csv_template(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Download standard CSV template for bulk importing customers."""
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(["name", "phone", "email", "company", "source"])
    writer.writerow(["سارا حسینی", "09123334455", "sara@example.com", "شرکت فناوری نوین", "معرفی دوستان"])

    csv_data = "\ufeff" + output.getvalue()
    return Response(
        content=csv_data.encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=customers_import_template.csv"},
    )


@router.post("/import")
async def import_customers_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Bulk import customers from CSV with deduplication and company linkage."""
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
    header_map = {}
    for idx, h in enumerate(raw_headers):
        if h in ["name", "full_name", "نام", "نام مشتری"]:
            header_map["name"] = idx
        elif h in ["phone", "mobile", "شماره", "شماره تماس", "تلفن"]:
            header_map["phone"] = idx
        elif h in ["email", "ایمیل", "پست الکترونیکی"]:
            header_map["email"] = idx
        elif h in ["company", "company_name", "شرکت", "نام شرکت"]:
            header_map["company"] = idx
        elif h in ["source", "منبع", "کانال ورود"]:
            header_map["source"] = idx

    if "phone" not in header_map or "name" not in header_map:
        raise HTTPException(
            status_code=400,
            detail="فایل CSV باید حداقل شامل ستون‌های نام (name) و شماره تماس (phone) باشد.",
        )

    imported_count = 0
    skipped_count = 0
    errors = []
    seen_in_batch = set()

    valid_rows = []
    for row_idx, row in enumerate(rows[1:], start=2):
        if not row or not any(row):
            continue

        name = row[header_map["name"]].strip() if len(row) > header_map["name"] else ""
        phone_raw = row[header_map["phone"]].strip() if len(row) > header_map["phone"] else ""

        if not phone_raw or not name:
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
            "name": name,
            "phone": phone_clean,
            "email": row[header_map["email"]].strip() if "email" in header_map and len(row) > header_map["email"] else None,
            "company": row[header_map["company"]].strip() if "company" in header_map and len(row) > header_map["company"] else None,
            "source": row[header_map["source"]].strip() if "source" in header_map and len(row) > header_map["source"] else "ورود با فایل CSV",
        })

    existing_phones = set()
    if valid_rows:
        phones = [r["phone"] for r in valid_rows]
        res = await db.execute(
            select(Customer.phone).where(Customer.phone.in_(phones), Customer.deleted_at.is_(None))
        )
        existing_phones = {p for (p,) in res.all()}

    company_names = {r["company"] for r in valid_rows if r["company"]}
    company_map = {}
    if company_names:
        comp_res = await db.execute(
            select(Company).where(Company.name.in_(company_names), Company.deleted_at.is_(None))
        )
        company_map = {c.name: c for c in comp_res.scalars().all()}

    # FR-007a + SC-002: bulk insert with ONE flush (no per-row savepoints — a
    # savepoint per row costs a network round-trip each and blows the 1s budget:
    # measured 6.1s for 1000 rows). A concurrent-import unique-index race would
    # abort the whole INSERT, so we reconcile after commit: any attempted phone
    # missing from the DB afterwards is reported as skipped (Skip & Report).
    customers_to_add = []
    for r in valid_rows:
        if r["phone"] in existing_phones:
            errors.append({"row": r["row"], "phone": r["phone"], "reason": "مشتری با این شماره تماس از قبل وجود دارد."})
            skipped_count += 1
            continue

        company = None
        if r["company"]:
            company = company_map.get(r["company"])
            if not company:
                company = Company(name=r["company"], owner_id=current_user.id)
                db.add(company)
                company_map[r["company"]] = company

        customer = Customer(
            name=r["name"],
            phone=r["phone"],
            email=r["email"],
            company_id=company.id if company else None,
            source=r["source"],
            owner_id=current_user.id,
        )
        db.add(customer)
        customers_to_add.append(customer)
        imported_count += 1

    await db.flush()

    # timelines in bulk after ids exist (same single flush batch)
    db.add_all([
        CustomerTimeline(
            customer_id=c.id,
            type="note",
            title="ثبت مشتری از طریق ورود گروهی CSV",
            detail=f"مشتری توسط {current_user.full_name} از طریق فایل CSV ایجاد شد.",
            author_id=current_user.id,
        )
        for c in customers_to_add
    ])

    try:
        await db.commit()
    except IntegrityError:
        # extremely wide batch race: report generically, keep Skip & Report semantics
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="ورود گروهی به دلیل هم‌زمانی با عملیات دیگری متوقف شد. لطفاً فایل را دوباره بارگذاری کنید؛ ردیف‌های تکراری گزارش خواهند شد.",
        )

    # reconcile: phones that raced with a concurrent import are reported as skipped
    if imported_count:
        attempted = [r["phone"] for r in valid_rows if r["phone"] not in existing_phones]
        res = await db.execute(
            select(Customer.phone).where(Customer.phone.in_(attempted), Customer.deleted_at.is_(None))
        )
        landed = {p for (p,) in res.all()}
        for r in valid_rows:
            if r["phone"] not in existing_phones and r["phone"] not in landed:
                errors.append({"row": r["row"], "phone": r["phone"], "reason": "مشتری با این شماره تماس در حین عملیات توسط کاربر دیگری ثبت شد."})
                skipped_count += 1
                imported_count -= 1

    return {
        "status": "success",
        "total_rows": len(rows) - 1,
        "imported_count": imported_count,
        "skipped_count": skipped_count,
        "errors": errors,
    }

@router.get("", response_model=PaginatedResponse[CustomerResponse])
async def list_customers(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه"),
    search: Optional[str] = Query(None, description="جستجو در نام، شماره یا ایمیل"),
    company_id: Optional[uuid.UUID] = Query(None, description="فیلتر بر اساس شرکت"),
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    return await service.list_customers(
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        company_id=company_id,
    )


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
async def create_customer(
    payload: CustomerCreate,
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    return await service.create_customer(payload=payload, current_user=current_user)


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    return await service.get_customer(customer_id=customer_id, current_user=current_user)


@router.patch("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: uuid.UUID,
    payload: CustomerUpdate,
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    return await service.update_customer(
        customer_id=customer_id, payload=payload, current_user=current_user
    )


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_customer(
    customer_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    await service.soft_delete_customer(customer_id=customer_id, current_user=current_user)
    return None


@router.post("/{customer_id}/timeline", response_model=CustomerTimelineResponse)
async def add_timeline_interaction(
    customer_id: uuid.UUID,
    payload: CustomerTimelineCreate,
    current_user: User = Depends(get_current_user),
    service: CustomerService = Depends(get_customer_service),
):
    return await service.add_timeline_interaction(
        customer_id=customer_id, payload=payload, current_user=current_user
    )


# --- Companies API ---
@router.get("/companies/all")
async def list_companies(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه (حداکثر ۱۰۰)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    import math

    base = select(Company).where(Company.deleted_at.is_(None))
    total = (await db.execute(select(func.count()).select_from(base.subquery()))).scalar() or 0
    result = await db.execute(
        base.order_by(Company.name.asc()).offset((page - 1) * page_size).limit(page_size)
    )
    companies = result.scalars().all()
    return {
        "items": [CompanyResponse.model_validate(c) for c in companies],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": math.ceil(total / page_size) if total > 0 else 1,
    }


@router.post("/companies", response_model=CompanyResponse, status_code=status.HTTP_201_CREATED)
async def create_company(
    payload: CompanyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    company = Company(
        name=payload.name,
        industry=payload.industry,
        phone=payload.phone,
        website=payload.website,
        address=payload.address,
        owner_id=current_user.id,
    )
    db.add(company)
    await db.commit()
    await db.refresh(company)
    return CompanyResponse.model_validate(company)
