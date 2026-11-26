import logging
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.activity import Activity, ActivityType
from app.models.customer import Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User, UserRole
from app.schemas.activity import (
    ActivityCreate,
    ActivityResponse,
    ActivityUpdate,
)
from app.schemas.common import PaginatedResponse
from app.services.pagination import paginate
from app.services.reporting_service import publish_reporting_event

logger = logging.getLogger(__name__)


class ActivityService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list_activities(
        self,
        current_user: User,
        page: int = 1,
        page_size: int = 50,
        from_date: Optional[datetime] = None,
        to_date: Optional[datetime] = None,
        is_done: Optional[bool] = None,
        activity_type: Optional[ActivityType] = None,
        lead_id: Optional[uuid.UUID] = None,
        customer_id: Optional[uuid.UUID] = None,
        deal_id: Optional[uuid.UUID] = None,
    ) -> PaginatedResponse[ActivityResponse]:
        query = (
            select(Activity)
            .where(Activity.deleted_at.is_(None))
            .options(selectinload(Activity.assigned_to))
        )

        if current_user.role == UserRole.SALES_AGENT:
            query = query.where(Activity.assigned_to_id == current_user.id)

        if from_date:
            query = query.where(Activity.due_date >= from_date)
        if to_date:
            query = query.where(Activity.due_date <= to_date)
        if is_done is not None:
            query = query.where(Activity.is_done == is_done)
        if activity_type:
            query = query.where(Activity.type == activity_type)
        if lead_id is not None:
            query = query.where(Activity.lead_id == lead_id)
        if customer_id is not None:
            query = query.where(Activity.customer_id == customer_id)
        if deal_id is not None:
            query = query.where(Activity.deal_id == deal_id)

        query = query.order_by(Activity.due_date.asc())
        return await paginate(self.db, query, page, page_size, mapper=ActivityResponse.model_validate)

    async def _validate_link(self, model, id_val, owner_attr: str, current_user: User):
        if id_val is None:
            return None
        res = await self.db.execute(select(model).where(model.id == id_val, model.deleted_at.is_(None)))
        rec = res.scalar_one_or_none()
        if not rec:
            raise HTTPException(status_code=404, detail="مورد پیوند شده یافت نشد.")
        if current_user.role == UserRole.SALES_AGENT:
            owner = getattr(rec, owner_attr)
            if owner != current_user.id:
                raise HTTPException(status_code=403, detail="دسترسی به این رکورد مجاز نیست.")
        return id_val

    async def create_activity(
        self,
        payload: ActivityCreate,
        current_user: User,
    ) -> ActivityResponse:
        assigned_to_id = (
            payload.assigned_to_id
            if (payload.assigned_to_id and current_user.role in [UserRole.ADMIN, UserRole.SALES_MANAGER])
            else current_user.id
        )

        customer_id = await self._validate_link(Customer, payload.customer_id, "owner_id", current_user)
        deal_id = await self._validate_link(Deal, payload.deal_id, "owner_id", current_user)
        lead_id = await self._validate_link(Lead, payload.lead_id, "assigned_to_id", current_user)

        activity = Activity(
            title=payload.title,
            type=payload.type,
            due_date=payload.due_date,
            is_done=payload.is_done,
            assigned_to_id=assigned_to_id,
            customer_id=customer_id,
            deal_id=deal_id,
            lead_id=lead_id,
            note=payload.note,
        )
        self.db.add(activity)
        await self.db.commit()
        await self.db.refresh(activity)

        try:
            await publish_reporting_event(scope="activities")
        except Exception:
            pass

        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(self.db).execute_event(
                "on_activity_created",
                {
                    "id": str(activity.id),
                    "title": activity.title,
                    "type": activity.type.value if hasattr(activity.type, "value") else str(activity.type),
                    "is_done": activity.is_done,
                    "customer_id": str(activity.customer_id) if activity.customer_id else None,
                },
            )
        except Exception:
            logger.exception("automation event on_activity_created failed")

        res = await self.db.execute(
            select(Activity)
            .where(Activity.id == activity.id)
            .options(selectinload(Activity.assigned_to))
        )
        return ActivityResponse.model_validate(res.scalar_one())

    async def update_activity(
        self,
        activity_id: uuid.UUID,
        payload: ActivityUpdate,
        current_user: User,
    ) -> ActivityResponse:
        res = await self.db.execute(
            select(Activity).where(Activity.id == activity_id, Activity.deleted_at.is_(None))
        )
        activity = res.scalar_one_or_none()
        if not activity:
            raise HTTPException(status_code=404, detail="فعالیت یافت نشد.")

        if current_user.role == UserRole.SALES_AGENT and activity.assigned_to_id != current_user.id:
            raise HTTPException(status_code=403, detail="دسترسی غیرمجاز به این فعالیت.")

        update_data = payload.model_dump(exclude_unset=True)
        for field, val in update_data.items():
            setattr(activity, field, val)

        await self.db.commit()
        await self.db.refresh(activity)

        try:
            await publish_reporting_event(scope="activities")
        except Exception:
            pass

        if update_data.get("is_done") is True:
            try:
                from app.services.automation_service import AutomationEngine
                await AutomationEngine(self.db).execute_event(
                    "on_activity_completed",
                    {
                        "id": str(activity.id),
                        "title": activity.title,
                        "type": activity.type.value if hasattr(activity.type, "value") else str(activity.type),
                        "is_done": activity.is_done,
                        "customer_id": str(activity.customer_id) if activity.customer_id else None,
                    },
                )
            except Exception:
                logger.exception("automation event on_activity_completed failed")

        loaded_res = await self.db.execute(
            select(Activity)
            .where(Activity.id == activity.id)
            .options(selectinload(Activity.assigned_to))
        )
        return ActivityResponse.model_validate(loaded_res.scalar_one())

    async def delete_activity(
        self,
        activity_id: uuid.UUID,
        current_user: User,
    ) -> None:
        res = await self.db.execute(
            select(Activity).where(Activity.id == activity_id, Activity.deleted_at.is_(None))
        )
        activity = res.scalar_one_or_none()
        if not activity:
            raise HTTPException(status_code=404, detail="فعالیت یافت نشد.")

        if current_user.role == UserRole.SALES_AGENT and activity.assigned_to_id != current_user.id:
            raise HTTPException(status_code=403, detail="دسترسی غیرمجاز.")

        activity.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()

        try:
            await publish_reporting_event(scope="activities")
        except Exception:
            pass


__all__ = ["ActivityService", "publish_reporting_event"]
