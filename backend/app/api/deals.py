import csv
import io
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, require_role
from app.core.database import get_db
from app.models.deal import Deal, DealStatus
from app.models.user import User, UserRole
from app.schemas.deal import (
    DealCreate,
    DealResponse,
    DealStageTransition,
    DealUpdate,
    PipelineBoardResponse,
)
from app.utils.csv_sanitize import sanitize_csv_cell
from app.services.deal_service import DealService

router = APIRouter(prefix="/deals", tags=["Deals & Pipelines"])


def get_deal_service(db: AsyncSession = Depends(get_db)) -> DealService:
    return DealService(db)


@router.get("/export", response_class=Response)
async def export_deals_csv(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])),
):
    """Export all deals as UTF-8-sig CSV for Excel compatibility (Admin & Manager only)."""
    res = await db.execute(
        select(Deal)
        .where(Deal.deleted_at.is_(None))
        .options(
            selectinload(Deal.customer),
            selectinload(Deal.stage),
            selectinload(Deal.owner),
        )
        .order_by(Deal.created_at.desc())
    )
    deals = res.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow([
        "عنوان معامله",
        "مشتری",
        "مرحله کاریز",
        "مبلغ",
        "ارز",
        "وضعیت",
        "علت باخت",
        "کارشناس مسئول",
        "تاریخ ثبت",
    ])

    status_labels = {
        DealStatus.OPEN: "باز / در جریان",
        DealStatus.WON: "برنده (موفق)",
        DealStatus.LOST: "باخته (ناموفق)",
    }

    for d in deals:
        cust_name = d.customer.name if d.customer else ""
        stage_name = d.stage.title if d.stage else ""
        owner_name = d.owner.full_name if d.owner else ""
        writer.writerow([
            sanitize_csv_cell(d.title),
            sanitize_csv_cell(cust_name),
            sanitize_csv_cell(stage_name),
            float(d.value) if d.value is not None else 0.0,
            d.currency.value if hasattr(d.currency, "value") else str(d.currency),
            status_labels.get(d.status, str(d.status)),
            sanitize_csv_cell(d.lost_reason_category or ""),
            sanitize_csv_cell(owner_name),
            d.created_at.strftime("%Y-%m-%d %H:%M") if d.created_at else "",
        ])

    csv_data = output.getvalue().encode("utf-8-sig")
    return Response(
        content=csv_data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=peyvand_deals.csv"},
    )


@router.get("/board", response_model=PipelineBoardResponse)
async def get_default_board(
    pipeline_id: Optional[uuid.UUID] = Query(None),
    current_user: User = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    return await service.get_pipeline_board(pipeline_id=pipeline_id, current_user=current_user)


@router.get("/pipeline/{pipeline_id}", response_model=PipelineBoardResponse)
async def get_pipeline_board(
    pipeline_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    return await service.get_pipeline_board(pipeline_id=pipeline_id, current_user=current_user)


@router.post("", response_model=DealResponse, status_code=status.HTTP_201_CREATED)
async def create_deal(
    payload: DealCreate,
    current_user: User = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    return await service.create_deal(payload=payload, current_user=current_user)


@router.patch("/{deal_id}/stage", response_model=DealResponse)
async def transition_deal_stage(
    deal_id: uuid.UUID,
    payload: DealStageTransition,
    current_user: User = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    return await service.transition_deal_stage(
        deal_id=deal_id, payload=payload, current_user=current_user
    )


@router.patch("/{deal_id}", response_model=DealResponse)
async def update_deal(
    deal_id: uuid.UUID,
    payload: DealUpdate,
    current_user: User = Depends(get_current_user),
    service: DealService = Depends(get_deal_service),
):
    return await service.update_deal(
        deal_id=deal_id, payload=payload, current_user=current_user
    )
