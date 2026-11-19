import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.automation import AutomationRule
from app.models.user import User, UserRole
from app.schemas.automation import (
    AutomationRuleCreate,
    AutomationRuleResponse,
    AutomationRuleUpdate,
)

router = APIRouter(prefix="/automations", tags=["Automation Builder"])


@router.get("", response_model=List[AutomationRuleResponse])
async def list_automations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    res = await db.execute(
        select(AutomationRule)
        .where(AutomationRule.deleted_at.is_(None))
        .order_by(AutomationRule.created_at.desc())
    )
    rules = res.scalars().all()
    return [AutomationRuleResponse.model_validate(r) for r in rules]


@router.post("", response_model=AutomationRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_automation(
    payload: AutomationRuleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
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
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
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


@router.delete("/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_automation(
    rule_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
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
