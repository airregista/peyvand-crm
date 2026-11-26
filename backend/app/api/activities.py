import uuid
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.activity import ActivityType
from app.models.user import User
from app.schemas.activity import (
    ActivityCreate,
    ActivityResponse,
    ActivityUpdate,
)
from app.schemas.common import PaginatedResponse
from app.services.activity_service import ActivityService

router = APIRouter(prefix="/activities", tags=["Activities & Tasks"])


def get_activity_service(db: AsyncSession = Depends(get_db)) -> ActivityService:
    return ActivityService(db)


@router.get("", response_model=PaginatedResponse[ActivityResponse])
async def list_activities(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه (حداکثر ۱۰۰)"),
    from_date: Optional[datetime] = Query(None),
    to_date: Optional[datetime] = Query(None),
    is_done: Optional[bool] = Query(None),
    activity_type: Optional[ActivityType] = Query(None),
    lead_id: Optional[uuid.UUID] = Query(None),
    customer_id: Optional[uuid.UUID] = Query(None),
    deal_id: Optional[uuid.UUID] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ActivityService(db)
    return await service.list_activities(
        current_user=current_user,
        page=page,
        page_size=page_size,
        from_date=from_date,
        to_date=to_date,
        is_done=is_done,
        activity_type=activity_type,
        lead_id=lead_id,
        customer_id=customer_id,
        deal_id=deal_id,
    )


@router.post("", response_model=ActivityResponse, status_code=status.HTTP_201_CREATED)
async def create_activity(
    payload: ActivityCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ActivityService(db)
    return await service.create_activity(payload=payload, current_user=current_user)


@router.patch("/{activity_id}", response_model=ActivityResponse)
async def update_activity(
    activity_id: uuid.UUID,
    payload: ActivityUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ActivityService(db)
    return await service.update_activity(activity_id=activity_id, payload=payload, current_user=current_user)


@router.delete("/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_activity(
    activity_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    service = ActivityService(db)
    await service.delete_activity(activity_id=activity_id, current_user=current_user)
    return None
