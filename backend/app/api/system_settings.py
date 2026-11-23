import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.database import get_db
from app.models.user import User, UserRole
from app.schemas.system_setting import SystemSettingResponse, SystemSettingUpdateRequest
from app.services.system_setting_service import SystemSettingService

router = APIRouter(prefix="/admin/settings", tags=["System Settings"])


def get_system_setting_service(db: AsyncSession = Depends(get_db)) -> SystemSettingService:
    return SystemSettingService(db)


@router.get("", response_model=List[SystemSettingResponse])
async def list_system_settings(
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    service: SystemSettingService = Depends(get_system_setting_service),
):
    settings = await service.get_all_settings()
    return settings


@router.put("/{key}", response_model=SystemSettingResponse)
async def update_system_setting(
    key: str,
    payload: SystemSettingUpdateRequest,
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    service: SystemSettingService = Depends(get_system_setting_service),
):
    setting = await service.get_setting(key)
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="تنظیمات سیستمی مورد نظر یافت نشد",
        )

    updated = await service.update_setting(
        key=key,
        value=payload.value,
        description=payload.description,
        updated_by_id=current_user.id,
    )
    return updated
