import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.customer import Company, Customer, CustomerTimeline
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.utils.csv_sanitize import sanitize_csv_cell
from app.schemas.customer import (
    CompanyCreate,
    CompanyResponse,
    CustomerCreate,
    CustomerResponse,
    CustomerTimelineCreate,
    CustomerTimelineResponse,
    CustomerUpdate,
)
from app.services.csv_import import run_csv_import, write_export_csv, ImportSpec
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

    rows = []
    for c in customers:
        comp_name = c.company.name if c.company else ""
        owner_name = c.owner.full_name if c.owner else ""
        rows.append([
            sanitize_csv_cell(c.name),
            sanitize_csv_cell(c.phone),
            sanitize_csv_cell(c.email or ""),
            sanitize_csv_cell(comp_name),
            sanitize_csv_cell(c.source or ""),
            sanitize_csv_cell(owner_name),
            c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "",
        ])

    return write_export_csv(
        ["نام مشتری", "شماره تماس", "ایمیل", "شرکت / سازمان", "منبع آشنایی", "کارشناس مسئول", "تاریخ ثبت"],
        rows,
        "peyvand_customers.csv",
    )


@router.get("/template", response_class=Response)
async def download_customers_csv_template(
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Download standard CSV template for bulk importing customers."""
    return write_export_csv(
        ["name", "phone", "email", "company", "source"],
        [["سارا حسینی", "09123334455", "sara@example.com", "شرکت فناوری نوین", "معرفی دوستان"]],
        "customers_import_template.csv",
    )


@router.post("/import")
async def import_customers_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Bulk import customers from CSV with deduplication and company linkage."""
    content = await file.read()
    return await run_csv_import(content, db, _customers_spec(), current_user)


def _customers_spec() -> ImportSpec:
    """Customer-specific pipeline steps for the shared CSV importer (plan 014)."""

    def build_row(base_row, row, header_map):
        return {
            **base_row,
            "email": row[header_map["email"]].strip() if "email" in header_map and len(row) > header_map["email"] else None,
            "company": row[header_map["company"]].strip() if "company" in header_map and len(row) > header_map["company"] else None,
            "source": row[header_map["source"]].strip() if "source" in header_map and len(row) > header_map["source"] else "ورود با فایل CSV",
        }

    async def dedup_query(db, phones):
        res = await db.execute(
            select(Customer.phone).where(Customer.phone.in_(phones), Customer.deleted_at.is_(None))
        )
        return {p for (p,) in res.all()}

    async def finalize(db, valid_rows, existing_phones, current_user, errors):
        imported = 0
        skipped = 0
        attempted = []

        company_names = {r["company"] for r in valid_rows if r["company"]}
        company_map = {}
        if company_names:
            comp_res = await db.execute(
                select(Company).where(Company.name.in_(company_names), Company.deleted_at.is_(None))
            )
            company_map = {c.name: c for c in comp_res.scalars().all()}

        customers_to_add = []
        for r in valid_rows:
            if r["phone"] in existing_phones:
                errors.append({"row": r["row"], "phone": r["phone"], "reason": "مشتری با این شماره تماس از قبل وجود دارد."})
                skipped += 1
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
            imported += 1
            attempted.append((r["row"], r["phone"]))

        # ids must exist before timelines reference them (same flush batch as the original)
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
        return {"imported": imported, "skipped": skipped, "attempted": attempted}

    async def reconcile_query(db, phones):
        res = await db.execute(
            select(Customer.phone).where(Customer.phone.in_(phones), Customer.deleted_at.is_(None))
        )
        return {p for (p,) in res.all()}

    return ImportSpec(
        name_column="name",
        header_synonyms={
            "name": ["name", "full_name", "نام", "نام مشتری"],
            "phone": ["phone", "mobile", "شماره", "شماره تماس", "تلفن"],
            "email": ["email", "ایمیل", "پست الکترونیکی"],
            "company": ["company", "company_name", "شرکت", "نام شرکت"],
            "source": ["source", "منبع", "کانال ورود"],
        },
        required_error="فایل CSV باید حداقل شامل ستون‌های نام (name) و شماره تماس (phone) باشد.",
        build_row=build_row,
        dedup_query=dedup_query,
        finalize=finalize,
        reconcile_query=reconcile_query,
        reconcile_reason="مشتری با این شماره تماس در حین عملیات توسط کاربر دیگری ثبت شد.",
    )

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
