import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.customer import Company, Customer, CustomerTimeline
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.customer import (
    CompanyCreate,
    CompanyResponse,
    CompanyUpdate,
    CustomerCreate,
    CustomerResponse,
    CustomerTimelineCreate,
    CustomerTimelineResponse,
    CustomerUpdate,
)
from app.services.pagination import paginate


class CustomerService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_customers(
        self,
        current_user: User,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
        company_id: Optional[uuid.UUID] = None,
        tag: Optional[str] = None,
    ) -> PaginatedResponse[CustomerResponse]:
        query = (
            select(Customer)
            .where(Customer.deleted_at.is_(None))
            .options(
                selectinload(Customer.company),
                # CustomerResponse includes interactions — without this load the
                # response validation lazy-loads in async context and 500s
                # (pre-existing on master; surfaced by plan 019's test).
                selectinload(Customer.interactions),
            )
        )

        # Role scoping
        if current_user.role == UserRole.SALES_AGENT:
            query = query.where(Customer.owner_id == current_user.id)

        # Search filter
        if search:
            search_clean = f"%{search.strip()}%"
            query = query.where(
                or_(
                    Customer.name.ilike(search_clean),
                    Customer.phone.ilike(search_clean),
                    Customer.email.ilike(search_clean),
                )
            )

        if company_id:
            query = query.where(Customer.company_id == company_id)

        query = query.order_by(Customer.created_at.desc())
        return await paginate(
            self.db,
            query,
            page,
            page_size,
            mapper=lambda item: CustomerResponse.model_validate(item),
        )

    async def create_customer(
        self, payload: CustomerCreate, current_user: User
    ) -> CustomerResponse:
        # Check duplicate phone
        existing_result = await self.db.execute(
            select(Customer).where(
                Customer.phone == payload.phone, Customer.deleted_at.is_(None)
            )
        )
        if existing_result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"مشتری دیگری با شماره تماس {payload.phone} از قبل در سامانه ثبت شده است.",
            )

        owner_id = payload.owner_id if (payload.owner_id and current_user.role in [UserRole.ADMIN, UserRole.SALES_MANAGER]) else current_user.id

        customer = Customer(
            name=payload.name,
            phone=payload.phone,
            email=payload.email,
            role_title=payload.role_title,
            company_id=payload.company_id,
            source=payload.source,
            owner_id=owner_id,
            tags=payload.tags,
            custom_fields=payload.custom_fields,
        )
        self.db.add(customer)
        await self.db.flush()

        # Add initial timeline event
        timeline = CustomerTimeline(
            customer_id=customer.id,
            type="note",
            title="ایجاد پرونده مشتری",
            detail=f"پرونده مخاطب توسط {current_user.full_name} ایجاد شد.",
            author_id=current_user.id,
        )
        self.db.add(timeline)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره موبایل در سبد بازیافت موجود است؛ رکورد قبلی را بازیابی کنید یا شماره دیگری وارد کنید.",
            ) from exc
        await self.db.refresh(customer)

        # Fire automation event (pattern: lead_service.py / deal_service._fire_deal_event)
        # One failed automation dispatch never breaks the triggering request
        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(self.db).execute_event(
                "on_customer_created",
                {"id": str(customer.id), "name": customer.name, "phone": customer.phone, "email": customer.email or ""},
            )
        except Exception:
            logging.getLogger(__name__).exception(
                "automation event on_customer_created failed for customer payload keys=%s",
                ["id", "name", "phone", "email"],
            )
        res = await self.db.execute(
            select(Customer)
            .where(Customer.id == customer.id)
            .options(
                selectinload(Customer.company),
                selectinload(Customer.interactions),
            )
        )
        loaded = res.scalar_one()
        return CustomerResponse.model_validate(loaded)

    async def get_customer(self, customer_id: uuid.UUID, current_user: User) -> CustomerResponse:
        res = await self.db.execute(
            select(Customer)
            .where(Customer.id == customer_id, Customer.deleted_at.is_(None))
            .options(
                selectinload(Customer.company),
                selectinload(Customer.interactions),
            )
        )
        customer = res.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="مشتری مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and customer.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز مشاهده این مشتری را ندارید.",
            )

        return CustomerResponse.model_validate(customer)

    async def update_customer(
        self, customer_id: uuid.UUID, payload: CustomerUpdate, current_user: User
    ) -> CustomerResponse:
        res = await self.db.execute(
            select(Customer).where(
                Customer.id == customer_id, Customer.deleted_at.is_(None)
            )
        )
        customer = res.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="مشتری مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and customer.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز ویرایش این مشتری را ندارید.",
            )

        update_data = payload.model_dump(exclude_unset=True)
        # Managers/admins may reassign ownership; agents may not transfer their own records (audit SEC-10)
        if "owner_id" in update_data and current_user.role not in (UserRole.ADMIN, UserRole.SALES_MANAGER):
            update_data.pop("owner_id")

        if "phone" in update_data and update_data["phone"] != customer.phone:
            dup = await self.db.execute(
                select(Customer).where(
                    Customer.phone == update_data["phone"],
                    Customer.id != customer_id,
                    Customer.deleted_at.is_(None),
                )
            )
            if dup.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"شماره تماس {update_data['phone']} متعلق به مشتری دیگری است.",
                )

        for field, value in update_data.items():
            setattr(customer, field, value)

        await self.db.commit()
        await self.db.refresh(customer)

        loaded_res = await self.db.execute(
            select(Customer)
            .where(Customer.id == customer.id)
            .options(
                selectinload(Customer.company),
                selectinload(Customer.interactions),
            )
        )
        return CustomerResponse.model_validate(loaded_res.scalar_one())

    async def soft_delete_customer(self, customer_id: uuid.UUID, current_user: User) -> None:
        res = await self.db.execute(
            select(Customer).where(
                Customer.id == customer_id, Customer.deleted_at.is_(None)
            )
        )
        customer = res.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="مشتری مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and customer.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز حذف این مشتری را ندارید.",
            )

        customer.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()

    async def add_timeline_interaction(
        self, customer_id: uuid.UUID, payload: CustomerTimelineCreate, current_user: User
    ) -> CustomerTimelineResponse:
        res = await self.db.execute(
            select(Customer).where(
                Customer.id == customer_id, Customer.deleted_at.is_(None)
            )
        )
        customer = res.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="مشتری مورد نظر یافت نشد.",
            )

        timeline = CustomerTimeline(
            customer_id=customer_id,
            type=payload.type,
            title=payload.title,
            detail=payload.detail,
            author_id=current_user.id,
        )
        self.db.add(timeline)
        await self.db.commit()
        await self.db.refresh(timeline)
        return CustomerTimelineResponse.model_validate(timeline)

    async def delete_timeline_interaction(
        self, customer_id: uuid.UUID, timeline_id: uuid.UUID, current_user: User
    ) -> dict:
        res = await self.db.execute(
            select(Customer).where(Customer.id == customer_id, Customer.deleted_at.is_(None))
        )
        customer = res.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="مشتری مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and customer.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز دسترسی به این مشتری را ندارید.",
            )

        tl_res = await self.db.execute(
            select(CustomerTimeline).where(
                CustomerTimeline.id == timeline_id,
                CustomerTimeline.customer_id == customer_id,
            )
        )
        timeline = tl_res.scalar_one_or_none()
        if not timeline:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="رویداد تایم‌لاین یافت نشد",
            )

        if (timeline.type or "").strip().lower() in {"stage", "system", "audit", "conversion"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="رویدادهای سیستمی قابل حذف نیستند",
            )

        if current_user.role == UserRole.SALES_AGENT and timeline.author_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما فقط مجاز به حذف رویدادهای ثبت‌شده توسط خودتان هستید",
            )

        await self.db.delete(timeline)
        await self.db.commit()
        return {"message": "رویداد تایم‌لاین حذف شد"}

    async def list_companies(
        self,
        page: int = 1,
        page_size: int = 50,
        search: Optional[str] = None,
    ) -> PaginatedResponse[CompanyResponse]:
        query = select(Company).where(Company.deleted_at.is_(None))
        if search:
            search_clean = f"%{search.strip()}%"
            query = query.where(
                or_(
                    Company.name.ilike(search_clean),
                    Company.industry.ilike(search_clean),
                    Company.phone.ilike(search_clean),
                )
            )
        query = query.order_by(Company.name.asc())
        return await paginate(
            self.db,
            query,
            page,
            page_size,
            mapper=CompanyResponse.model_validate,
        )

    async def update_company(
        self, company_id: uuid.UUID, payload: CompanyUpdate, current_user: User
    ) -> CompanyResponse:
        res = await self.db.execute(
            select(Company).where(Company.id == company_id, Company.deleted_at.is_(None))
        )
        company = res.scalar_one_or_none()
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="شرکت مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and company.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز ویرایش این شرکت را ندارید.",
            )

        update_data = payload.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(company, field, value)

        await self.db.commit()
        await self.db.refresh(company)
        return CompanyResponse.model_validate(company)

    async def delete_company(self, company_id: uuid.UUID, current_user: User) -> None:
        res = await self.db.execute(
            select(Company).where(Company.id == company_id, Company.deleted_at.is_(None))
        )
        company = res.scalar_one_or_none()
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="شرکت مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and company.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز حذف این شرکت را ندارید.",
            )

        # Contact dependency check (FR-004 / contracts/companies-api.md)
        contacts_res = await self.db.execute(
            select(func.count(Customer.id)).where(
                Customer.company_id == company.id,
                Customer.deleted_at.is_(None),
            )
        )
        active_contacts = contacts_res.scalar() or 0
        if active_contacts > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"حذف شرکت ممکن نیست: این شرکت دارای {active_contacts} مخاطب فعال است. ابتدا مخاطبین را منتقل یا حذف نمایید.",
            )

        company.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()

