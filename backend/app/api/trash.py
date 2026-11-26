import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_role
from app.core.database import get_db
from app.models.user import User, UserRole
from app.services.trash_service import TrashService, _slice_windows

router = APIRouter(prefix="/trash", tags=["Trash Bin"])


def get_trash_service(db: AsyncSession = Depends(get_db)) -> TrashService:
    return TrashService(db)


@router.get("")
async def list_trash_items(
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(50, ge=1, le=100, description="تعداد در هر صفحه (حداکثر ۱۰۰)"),
    entity_type: Optional[str] = Query(None, description="فیلتر نوع موجودیت: customer, lead, deal, company, campaign"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: Optional[TrashService] = Depends(get_trash_service),
):
    svc = service if isinstance(service, TrashService) else TrashService(db)
    return await svc.list_trash(page=page, page_size=page_size, entity_type=entity_type)


@router.post("/{entity_type}/{item_id}/restore")
async def restore_trash_item(
    entity_type: str,
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
    service: Optional[TrashService] = Depends(get_trash_service),
):
    svc = service if isinstance(service, TrashService) else TrashService(db)
    return await svc.restore_item(entity_type=entity_type, item_id=item_id, current_user=current_user)


@router.delete("/{entity_type}/{item_id}/purge", status_code=status.HTTP_204_NO_CONTENT)
async def purge_trash_item(
    entity_type: str,
    item_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN])),
    service: Optional[TrashService] = Depends(get_trash_service),
):
    svc = service if isinstance(service, TrashService) else TrashService(db)
    await svc.purge_item(entity_type=entity_type, item_id=item_id, current_user=current_user)
    return None


__all__ = ["router", "list_trash_items", "restore_trash_item", "purge_trash_item", "_slice_windows"]
