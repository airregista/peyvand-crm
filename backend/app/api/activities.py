import logging
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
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

router = APIRouter(prefix="/activities", tags=["Activities & Tasks"])


@router.get("", response_model=PaginatedResponse[ActivityResponse])
async def list_activities(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه (حداکثر ۱۰۰)"),
    from_date: Optional[datetime] = Query(None),
    to_date: Optional[datetime] = Query(None),
    is_done: Optional[bool] = Query(None),
    activity_type: Optional[ActivityType] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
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

    query = query.order_by(Activity.due_date.asc())
    return await paginate(db, query, page, page_size, mapper=ActivityResponse.model_validate)


@router.post("", response_model=ActivityResponse, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assigned_to_id = (
        payload.assigned_to_id
        if (payload.assigned_to_id and current_user.role in [UserRole.ADMIN, UserRole.SALES_MANAGER])
        else current_user.id
    )

    async def _validate_link(model, id_val, owner_attr: str):
        if id_val is None:
            return None
        res = await db.execute(select(model).where(model.id == id_val, model.deleted_at.is_(None)))
        rec = res.scalar_one_or_none()
        if not rec:
            raise HTTPException(status_code=404, detail="مورد پیوند شده یافت نشد.")
        if current_user.role == UserRole.SALES_AGENT:
            owner = getattr(rec, owner_attr)
            if owner != current_user.id:
                raise HTTPException(status_code=403, detail="دسترسی به این رکورد مجاز نیست.")
        return id_val

    customer_id = await _validate_link(Customer, payload.customer_id, "owner_id")
    deal_id = await _validate_link(Deal, payload.deal_id, "owner_id")
    lead_id = await _validate_link(Lead, payload.lead_id, "assigned_to_id")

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
    db.add(activity)
    await db.commit()
    await db.refresh(activity)

    try:
        from app.services.reporting_service import publish_reporting_event
        await publish_reporting_event(scope="activities")
    except Exception:
        pass

    # Fire automation event (pattern: customer_service.create_customer)
    # One failed automation dispatch never breaks the triggering request
    try:
        from app.services.automation_service import AutomationEngine
        await AutomationEngine(db).execute_event(
            "on_activity_created",
            {"id": str(activity.id), "title": activity.title, "type": activity.type.value
             if hasattr(activity.type, "value") else str(activity.type),
             "is_done": activity.is_done, "customer_id": str(activity.customer_id) if activity.customer_id else None},
        )
    except Exception:
        logging.getLogger(__name__).exception("automation event on_activity_created failed")

    res = await db.execute(
        select(Activity)
        .where(Activity.id == activity.id)
        .options(selectinload(Activity.assigned_to))
    )
    return ActivityResponse.model_validate(res.scalar_one())


@router.patch("/{activity_id}", response_model=ActivityResponse)
async def update_activity(
    activity_id: uuid.UUID,
    payload: ActivityUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(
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

    await db.commit()
    await db.refresh(activity)

    try:
        from app.services.reporting_service import publish_reporting_event
        await publish_reporting_event(scope="activities")
    except Exception:
        pass

    # Fire automation event on done-toggle (pattern: customer_service.create_customer)
    if update_data.get("is_done") is True:
        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(db).execute_event(
                "on_activity_completed",
                {"id": str(activity.id), "title": activity.title, "type": activity.type.value
                 if hasattr(activity.type, "value") else str(activity.type),
                 "is_done": activity.is_done, "customer_id": str(activity.customer_id) if activity.customer_id else None},
            )
        except Exception:
            logging.getLogger(__name__).exception("automation event on_activity_completed failed")

    loaded_res = await db.execute(
        select(Activity)
        .where(Activity.id == activity.id)
        .options(selectinload(Activity.assigned_to))
    )
    return ActivityResponse.model_validate(loaded_res.scalar_one())


@router.delete("/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_activity(
    activity_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(
        select(Activity).where(Activity.id == activity_id, Activity.deleted_at.is_(None))
    )
    activity = res.scalar_one_or_none()
    if not activity:
        raise HTTPException(status_code=404, detail="فعالیت یافت نشد.")

    if current_user.role == UserRole.SALES_AGENT and activity.assigned_to_id != current_user.id:
        raise HTTPException(status_code=403, detail="دسترسی غیرمجاز.")

    activity.deleted_at = func.now()
    await db.commit()

    try:
        from app.services.reporting_service import publish_reporting_event
        await publish_reporting_event(scope="activities")
    except Exception:
        pass
    return None
