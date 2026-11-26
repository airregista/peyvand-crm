import math
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status as http_status
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.automation import AutomationLog, AutomationRule
from app.models.user import User, UserRole
from app.schemas.automation import (
    AutomationLogResponse,
    AutomationLogsPageResponse,
    AutomationRuleCreate,
    AutomationRuleResponse,
    AutomationRuleUpdate,
)

router = APIRouter(prefix="/automations", tags=["Automation Builder"])


async def require_automation_mutator(
    current_user: User = Depends(get_current_user),
) -> User:
    role_str = (
        current_user.role.value
        if isinstance(current_user.role, UserRole)
        else str(current_user.role)
    )
    if role_str not in ("admin", "sales_manager"):
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail="دسترسی غیرمجاز. تنها مدیران سیستم مجاز به تغییر اتوماسیون‌ها هستند.",
        )
    return current_user


@router.get("", response_model=List[AutomationRuleResponse])
async def list_automations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    res = await db.execute(
        select(AutomationRule)
        .options(joinedload(AutomationRule.author))
        .where(AutomationRule.deleted_at.is_(None))
        .order_by(AutomationRule.created_at.desc())
    )
    rules = res.scalars().all()
    return [AutomationRuleResponse.model_validate(r) for r in rules]


@router.get("/{rule_id}/logs", response_model=AutomationLogsPageResponse)
async def get_automation_logs(
    rule_id: uuid.UUID,
    page: int = Query(1, ge=1, description="شماره صفحه"),
    page_size: int = Query(20, ge=1, le=100, description="تعداد در صفحه"),
    status: Optional[str] = Query(None, description="فیلتر وضعیت: executed, cancelled, failed"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    r_res = await db.execute(
        select(AutomationRule).where(AutomationRule.id == rule_id, AutomationRule.deleted_at.is_(None))
    )
    if not r_res.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="قانون اتومیشن یافت نشد.")

    base_q = select(AutomationLog).where(AutomationLog.rule_id == rule_id)
    count_q = select(func.count(AutomationLog.id)).where(AutomationLog.rule_id == rule_id)
    if status:
        base_q = base_q.where(AutomationLog.status == status)
        count_q = count_q.where(AutomationLog.status == status)

    total = (await db.execute(count_q)).scalar() or 0
    offset = (page - 1) * page_size
    logs_res = await db.execute(
        base_q.order_by(AutomationLog.created_at.desc()).offset(offset).limit(page_size)
    )
    logs = logs_res.scalars().all()

    return AutomationLogsPageResponse(
        items=[AutomationLogResponse.model_validate(log) for log in logs],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total > 0 else 1,
    )


@router.get("/{rule_id}", response_model=AutomationRuleResponse)
async def get_automation(
    rule_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    res = await db.execute(
        select(AutomationRule)
        .options(joinedload(AutomationRule.author))
        .where(AutomationRule.id == rule_id, AutomationRule.deleted_at.is_(None))
    )
    rule = res.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="قانون اتومیشن یافت نشد.")
    return AutomationRuleResponse.model_validate(rule)


@router.post("", response_model=AutomationRuleResponse, status_code=http_status.HTTP_201_CREATED)
async def create_automation(
    payload: AutomationRuleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_automation_mutator),
):
    rule = AutomationRule(
        name=payload.name,
        event_trigger=payload.event_trigger,
        conditions=payload.conditions,
        actions=payload.actions,
        is_active=payload.is_active,
        author_id=current_user.id,
    )
    db.add(rule)
    await db.commit()
    await db.refresh(rule)
    return AutomationRuleResponse.model_validate(rule)


@router.patch("/{rule_id}", response_model=AutomationRuleResponse)
async def update_automation(
    rule_id: uuid.UUID,
    payload: AutomationRuleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_automation_mutator),
):
    res = await db.execute(
        select(AutomationRule).where(
            AutomationRule.id == rule_id, AutomationRule.deleted_at.is_(None)
        )
    )
    rule = res.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="قانون اتومیشن یافت نشد.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(rule, field, val)

    await db.commit()
    await db.refresh(rule)
    return AutomationRuleResponse.model_validate(rule)


@router.delete("/{rule_id}", status_code=http_status.HTTP_204_NO_CONTENT)
async def delete_automation(
    rule_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_automation_mutator),
):
    res = await db.execute(
        select(AutomationRule).where(
            AutomationRule.id == rule_id, AutomationRule.deleted_at.is_(None)
        )
    )
    rule = res.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="قانون اتومیشن یافت نشد.")

    await db.delete(rule)
    await db.commit()
    return None
