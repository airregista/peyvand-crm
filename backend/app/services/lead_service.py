import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.customer import Customer, CustomerTimeline
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.lead import (
    LeadConvertRequest,
    LeadCreate,
    LeadRejectRequest,
    LeadResponse,
    LeadUpdate,
)
from app.services.pagination import paginate


def _to_lead_response(lead: Lead) -> LeadResponse:
    resp = LeadResponse.model_validate(lead)
    if lead.assigned_to and not resp.assigned_to_name:
        resp.assigned_to_name = lead.assigned_to.full_name
    return resp


class LeadService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_next_round_robin_agent(self) -> Optional[uuid.UUID]:
        # Query active sales agents
        agents_res = await self.db.execute(
            select(User).where(
                User.role == UserRole.SALES_AGENT,
                User.is_active == True,
                User.deleted_at.is_(None),
            )
        )
        agents = agents_res.scalars().all()
        if not agents:
            return None

        # Find agent with least active leads using a single GROUP BY query
        agent_ids = [a.id for a in agents]
        counts_res = await self.db.execute(
            select(Lead.assigned_to_id, func.count(Lead.id))
            .where(
                Lead.assigned_to_id.in_(agent_ids),
                Lead.deleted_at.is_(None),
                Lead.status != LeadStatus.CONVERTED,
            )
            .group_by(Lead.assigned_to_id)
        )
        counts = dict(counts_res.all())
        return min(agents, key=lambda a: counts.get(a.id, 0)).id

    async def get_round_robin_agents_and_counts(self):
        """Active sales agents + their active-lead counts (plan 014: the bulk
        import rotates them in memory per row instead of one agent for all)."""
        agents_res = await self.db.execute(
            select(User).where(
                User.role == UserRole.SALES_AGENT,
                User.is_active == True,
                User.deleted_at.is_(None),
            )
        )
        agent_ids = [a.id for a in agents_res.scalars().all()]
        if not agent_ids:
            return [], {}
        counts_res = await self.db.execute(
            select(Lead.assigned_to_id, func.count(Lead.id))
            .where(
                Lead.assigned_to_id.in_(agent_ids),
                Lead.deleted_at.is_(None),
                Lead.status != LeadStatus.CONVERTED,
            )
            .group_by(Lead.assigned_to_id)
        )
        return agent_ids, dict(counts_res.all())

    async def list_leads(
        self,
        current_user: User,
        page: int = 1,
        page_size: int = 20,
        search: Optional[str] = None,
        status_filter: Optional[LeadStatus] = None,
        priority_filter: Optional[LeadPriority] = None,
        source_filter: Optional[str] = None,
        assigned_to_id: Optional[uuid.UUID] = None,
    ) -> PaginatedResponse[LeadResponse]:
        query = (
            select(Lead)
            .where(Lead.deleted_at.is_(None))
            .options(selectinload(Lead.assigned_to))
        )

        # Role scoping
        if current_user.role == UserRole.SALES_AGENT:
            query = query.where(Lead.assigned_to_id == current_user.id)
        elif assigned_to_id:
            query = query.where(Lead.assigned_to_id == assigned_to_id)

        # Filters
        if search:
            search_clean = f"%{search.strip()}%"
            query = query.where(
                or_(
                    Lead.full_name.ilike(search_clean),
                    Lead.phone.ilike(search_clean),
                    Lead.email.ilike(search_clean),
                    Lead.company_name.ilike(search_clean),
                )
            )

        if status_filter:
            query = query.where(Lead.status == status_filter)

        if priority_filter:
            query = query.where(Lead.priority == priority_filter)

        if source_filter:
            query = query.where(Lead.source == source_filter)

        query = query.order_by(Lead.created_at.desc())
        return await paginate(
            self.db,
            query,
            page,
            page_size,
            mapper=_to_lead_response,
        )

    async def create_lead(self, payload: LeadCreate, current_user: User) -> LeadResponse:
        # 1. Customer Cross-Deduplication Check
        cust_check = await self.db.execute(
            select(Customer).where(
                Customer.phone == payload.phone, Customer.deleted_at.is_(None)
            )
        )
        existing_cust = cust_check.scalar_one_or_none()
        if existing_cust:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={
                    "code": "PHONE_EXISTS_AS_CUSTOMER",
                    "customer_id": str(existing_cust.id),
                    "customer_name": existing_cust.name,
                    "message": f"شماره تماس {payload.phone} متعلق به مشتری ثبت شده «{existing_cust.name}» است.",
                },
            )

        # 2. Existing active lead check
        lead_check = await self.db.execute(
            select(Lead).where(
                Lead.phone == payload.phone,
                Lead.deleted_at.is_(None),
                Lead.status != LeadStatus.CONVERTED,
            )
        )
        if lead_check.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"سرنخ دیگری با شماره تماس {payload.phone} از قبل در چرخه پیگیری قرار دارد.",
            )

        # 3. Round-Robin Auto Assignment
        assigned_to_id = payload.assigned_to_id
        if not assigned_to_id:
            assigned_to_id = await self.get_next_round_robin_agent()
            if not assigned_to_id:
                assigned_to_id = current_user.id

        lead = Lead(
            full_name=payload.full_name,
            phone=payload.phone,
            email=payload.email,
            company_name=payload.company_name,
            source=payload.source,
            status=payload.status,
            priority=payload.priority,
            assigned_to_id=assigned_to_id,
            notes=payload.notes,
            custom_fields=payload.custom_fields,
        )
        self.db.add(lead)
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این شماره موبایل در سبد بازیافت موجود است؛ رکورد قبلی را بازیابی کنید یا شماره دیگری وارد کنید.",
            ) from exc
        await self.db.refresh(lead)

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        try:
            from app.services.automation_service import AutomationEngine
            lead_data = {
                "id": str(lead.id),
                "full_name": lead.full_name,
                "phone": lead.phone,
                "source": lead.source,
                "status": lead.status.value if hasattr(lead.status, "value") else str(lead.status),
                "priority": lead.priority.value if hasattr(lead.priority, "value") else str(lead.priority),
                "assigned_to_id": str(lead.assigned_to_id) if lead.assigned_to_id else None,
            }
            await AutomationEngine(self.db).execute_event("on_lead_created", lead_data)
        except Exception:
            logging.getLogger(__name__).exception(
                "automation event on_lead_created failed for lead payload keys=%s", list(lead_data.keys()),
            )

        res = await self.db.execute(
            select(Lead).where(Lead.id == lead.id).options(selectinload(Lead.assigned_to))
        )
        loaded = res.scalar_one()
        return _to_lead_response(loaded)

    async def update_lead(
        self, lead_id: uuid.UUID, payload: LeadUpdate, current_user: User
    ) -> LeadResponse:
        res = await self.db.execute(
            select(Lead).where(Lead.id == lead_id, Lead.deleted_at.is_(None))
        )
        lead = res.scalar_one_or_none()
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="سرنخ مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and lead.assigned_to_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز ویرایش این سرنخ را ندارید.",
            )

        update_data = payload.model_dump(exclude_unset=True)
        # Managers/admins may reassign ownership; agents may not transfer their own records (audit SEC-10)
        if "assigned_to_id" in update_data and current_user.role not in (UserRole.ADMIN, UserRole.SALES_MANAGER):
            update_data.pop("assigned_to_id")
        for field, value in update_data.items():
            setattr(lead, field, value)

        await self.db.commit()
        await self.db.refresh(lead)

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        loaded_res = await self.db.execute(
            select(Lead).where(Lead.id == lead.id).options(selectinload(Lead.assigned_to))
        )
        return _to_lead_response(loaded_res.scalar_one())

    async def convert_lead_to_customer(
        self, lead_id: uuid.UUID, payload: LeadConvertRequest, current_user: User
    ) -> dict:
        res = await self.db.execute(
            select(Lead).where(Lead.id == lead_id, Lead.deleted_at.is_(None))
        )
        lead = res.scalar_one_or_none()
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="سرنخ مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and lead.assigned_to_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز تبدیل این سرنخ را ندارید.",
            )

        if lead.status == LeadStatus.CONVERTED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="این سرنخ قبلاً به مشتری تبدیل شده است.",
            )

        # Atomic transaction: Create Customer
        customer = Customer(
            name=lead.full_name,
            phone=lead.phone,
            email=lead.email,
            source=f"تبدیل از سرنخ ({lead.source})",
            owner_id=lead.assigned_to_id or current_user.id,
        )
        self.db.add(customer)
        await self.db.flush()

        # Add initial customer timeline
        timeline = CustomerTimeline(
            customer_id=customer.id,
            type="stage",
            title="تبدیل سرنخ به مشتری",
            detail=f"سرنخ «{lead.full_name}» با موفقیت به مشتری رسمی سامانه تبدیل شد.",
            author_id=current_user.id,
        )
        self.db.add(timeline)

        # Mark lead as converted
        lead.status = LeadStatus.CONVERTED
        lead.converted_customer_id = customer.id

        deal_data = None
        if payload.create_deal:
            from app.models.deal import Deal
            from app.services.deal_service import DealService

            # FR-006/FR-006a: deals always land on the default pipeline's first stage
            deal_service = DealService(self.db)
            pipeline = await deal_service.get_or_create_default_pipeline()
            sorted_stages = sorted(pipeline.stages, key=lambda s: s.order_index)
            stage_id = sorted_stages[0].id if sorted_stages else None

            deal = Deal(
                title=payload.deal_title or f"معامله با {customer.name}",
                pipeline_id=pipeline.id,
                stage_id=stage_id,
                customer_id=customer.id,
                owner_id=customer.owner_id,
                value=payload.deal_amount or 0,
            )
            self.db.add(deal)
            await self.db.flush()
            deal_data = {
                "id": str(deal.id),
                "title": deal.title,
                "pipeline_id": str(pipeline.id),
                "stage_id": str(stage_id) if stage_id else None,
            }

        await self.db.commit()

        # KPI cache: conversion changes customer/lead counts (guard is inside)
        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        assigned_name = current_user.full_name
        if customer.owner_id:
            user_res = await self.db.execute(select(User).where(User.id == customer.owner_id))
            owner_user = user_res.scalar_one_or_none()
            if owner_user:
                assigned_name = owner_user.full_name

        return {
            "status": "success",
            "message": "سرنخ با موفقیت به مشتری تبدیل شد.",
            "customer_id": str(customer.id),
            "customer": {
                "id": str(customer.id),
                "name": customer.name,
                "phone": customer.phone,
                "owner_id": str(customer.owner_id),
            },
            "deal": deal_data,
            "assigned_to_name": assigned_name,
        }

    async def reject_lead(
        self, lead_id: uuid.UUID, payload: LeadRejectRequest, current_user: User
    ) -> LeadResponse:
        res = await self.db.execute(
            select(Lead).where(Lead.id == lead_id, Lead.deleted_at.is_(None))
        )
        lead = res.scalar_one_or_none()
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="سرنخ مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and lead.assigned_to_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز رد این سرنخ را ندارید.",
            )

        if lead.status == LeadStatus.CONVERTED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="امکان رد سرنخ تبدیل‌شده وجود ندارد.",
            )

        lead.status = LeadStatus.LOST
        lead.lost_reason = payload.lost_reason
        if payload.notes:
            lead.notes = (lead.notes + "\n" + payload.notes) if lead.notes else payload.notes

        await self.db.commit()
        await self.db.refresh(lead)

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

        loaded_res = await self.db.execute(
            select(Lead).where(Lead.id == lead.id).options(selectinload(Lead.assigned_to))
        )
        return _to_lead_response(loaded_res.scalar_one())

    async def soft_delete_lead(self, lead_id: uuid.UUID, current_user: User) -> None:
        res = await self.db.execute(
            select(Lead).where(Lead.id == lead_id, Lead.deleted_at.is_(None))
        )
        lead = res.scalar_one_or_none()
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="سرنخ مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and lead.assigned_to_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز حذف این سرنخ را ندارید.",
            )

        if lead.status == LeadStatus.CONVERTED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="امکان حذف سرنخ تبدیل‌شده به مشتری وجود ندارد",
            )

        lead.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache(scope="leads")

