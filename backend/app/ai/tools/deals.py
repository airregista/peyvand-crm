import uuid
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.deal import Deal, DealStatus, Pipeline, PipelineStage
from app.models.user import User, UserRole


# -------------------------------------------------------------------------
# Schemas for Deal Tool Arguments
# -------------------------------------------------------------------------

class GetPipelineSummaryInput(BaseModel):
    pipeline_id: Optional[Union[uuid.UUID, str]] = Field(default=None, description="شناسه پایپ‌لاین فروش (UUID)")


class ListDealsByStageInput(BaseModel):
    stage_id: Optional[str] = Field(default=None, description="شناسه مرحله پایپ‌لاین")
    stage_name: Optional[str] = Field(default=None, description="نام مرحله پایپ‌لاین مانند 'مذاکره نهایی'")


class SearchDealsInput(BaseModel):
    query: Optional[str] = Field(default=None, description="عبارت جستجو در عنوان معامله یا نام سازمان")
    stage_name: Optional[str] = Field(default=None, description="نام مرحله مانند 'مذاکره نهایی', 'قرارداد', 'پیشنهاد قیمت'")
    status: Optional[str] = Field(default=None, description="وضعیت معامله: 'OPEN', 'WON', 'LOST'")
    limit: Optional[int] = Field(default=10, description="حداکثر تعداد نتایج (پیش‌فرض ۱۰)")


class StageDealUpdateInput(BaseModel):
    deal_id: Optional[str] = Field(default=None, description="شناسه معامله (UUID) یا نام معامله")
    deal_title: Optional[str] = Field(default=None, description="عنوان یا نام معامله برای جستجو و یافتن معامله")
    new_stage_id: Optional[str] = Field(default=None, description="شناسه مرحله مقصد (UUID) یا نام مرحله")
    new_stage_name: Optional[str] = Field(default=None, description="نام مرحله مقصد مانند 'مذاکره نهایی', 'قرارداد', 'برنده', 'باخته'")
    status: Optional[str] = Field(default=None, description="وضعیت معامله در صورت نیاز: 'OPEN', 'WON', 'LOST'")


# -------------------------------------------------------------------------
# Tool Handlers
# -------------------------------------------------------------------------

async def get_pipeline_summary(
    pipeline_id: Optional[Union[uuid.UUID, str]] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Returns pipeline summary grouped by stages with deal counts and values.
    Enforces Row-Level Security: sales_agent sees only their owned deals.
    Optional pipeline_id scopes metrics to the designated pipeline.
    """
    if db is None or current_user is None:
        return {"stages": [], "total_pipeline_value": 0}

    p_uuid: Optional[uuid.UUID] = None
    if pipeline_id:
        if isinstance(pipeline_id, uuid.UUID):
            p_uuid = pipeline_id
        else:
            try:
                p_uuid = uuid.UUID(str(pipeline_id))
            except Exception:
                p_uuid = None

    # Fetch default or specified pipeline with stages
    query_p = select(Pipeline).options(selectinload(Pipeline.stages))
    if p_uuid:
        query_p = query_p.where(Pipeline.id == p_uuid)
    res_p = await db.execute(query_p)
    pipeline = res_p.scalars().first()

    if not pipeline:
        return {"stage": "عمومی", "stage_name_fa": "کل پایپ‌لاین", "deals": [], "total_stage_value": 0}

    stages = sorted(pipeline.stages, key=lambda s: s.order_index)
    total_val = 0.0

    # Query deals scoped to pipeline stages and user role
    stage_ids = [s.id for s in stages]
    deal_query = select(Deal).where(Deal.deleted_at.is_(None))
    if stage_ids:
        deal_query = deal_query.where(Deal.stage_id.in_(stage_ids))
    if current_user.role == UserRole.SALES_AGENT:
        deal_query = deal_query.where(Deal.owner_id == current_user.id)

    deal_res = await db.execute(deal_query)
    all_deals = deal_res.scalars().all()

    deal_items = []
    for d in all_deals:
        val = float(d.value or 0)
        total_val += val
        deal_items.append({
            "id": str(d.id),
            "title": d.title,
            "value": val,
            "currency": "تومان",
            "company_name": "",
            "status": d.status.value.upper() if hasattr(d.status, "value") else str(d.status).upper(),
        })

    primary_stage_title = stages[0].title if stages else "پایپ‌لاین فروش"
    stages_meta = [{"id": str(s.id), "title": s.title, "order_index": s.order_index} for s in stages]

    return {
        "stage": str(stages[0].id) if stages else "all",
        "stage_name_fa": primary_stage_title,
        "deals": deal_items[:10],
        "available_stages": stages_meta,
        "total_stage_value": total_val,
        "total_pipeline_value": total_val,
    }


async def list_deals_by_stage(
    stage_id: Optional[str] = None,
    stage_name: Optional[str] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    List deals filtered by pipeline stage with RLS enforcement.
    """
    if db is None or current_user is None:
        return {"deals": [], "total_stage_value": 0}

    query = select(Deal).where(Deal.deleted_at.is_(None))
    if current_user.role == UserRole.SALES_AGENT:
        query = query.where(Deal.owner_id == current_user.id)

    stage_title_fa = "نامشخص"
    if stage_id:
        try:
            s_uuid = uuid.UUID(stage_id)
            query = query.where(Deal.stage_id == s_uuid)
            res_s = await db.execute(select(PipelineStage).where(PipelineStage.id == s_uuid))
            stage_obj = res_s.scalar_one_or_none()
            if stage_obj:
                stage_title_fa = stage_obj.title
        except Exception:
            pass
    elif stage_name:
        res_s = await db.execute(
            select(PipelineStage).where(PipelineStage.title.ilike(f"%{stage_name.strip()}%"))
        )
        stage_obj = res_s.scalars().first()
        if stage_obj:
            query = query.where(Deal.stage_id == stage_obj.id)
            stage_title_fa = stage_obj.title

    query = query.order_by(Deal.created_at.desc()).limit(10)
    res = await db.execute(query)
    deals = res.scalars().all()

    total_val = sum(float(d.value or 0) for d in deals)
    items = [
        {
            "id": str(d.id),
            "title": d.title,
            "value": float(d.value or 0),
            "currency": "تومان",
            "status": d.status.value.upper() if hasattr(d.status, "value") else str(d.status).upper(),
        }
        for d in deals
    ]

    return {
        "stage": stage_id or "filtered",
        "stage_name_fa": stage_title_fa,
        "deals": items,
        "total_stage_value": total_val,
    }


async def search_deals(
    query: Optional[str] = None,
    stage_name: Optional[str] = None,
    status: Optional[str] = None,
    limit: Optional[int] = 10,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Search deals by title, stage, or status with Row-Level Security.
    """
    if db is None or current_user is None:
        return {"deals": [], "total_stage_value": 0}

    stmt = select(Deal).where(Deal.deleted_at.is_(None))
    if current_user.role == UserRole.SALES_AGENT:
        stmt = stmt.where(Deal.owner_id == current_user.id)

    if query and query.strip():
        q_clean = query.strip()
        stmt = stmt.where(Deal.title.ilike(f"%{q_clean}%"))

    if status and status.strip():
        s_clean = status.strip().lower()
        try:
            enum_status = DealStatus(s_clean)
            stmt = stmt.where(Deal.status == enum_status)
        except ValueError:
            pass

    if stage_name and stage_name.strip():
        st_clean = stage_name.strip()
        stage_sub = select(PipelineStage.id).where(PipelineStage.title.ilike(f"%{st_clean}%"))
        stmt = stmt.where(Deal.stage_id.in_(stage_sub))

    max_records = min(max(1, limit or 10), 30)
    stmt = stmt.order_by(Deal.created_at.desc()).limit(max_records)
    res = await db.execute(stmt)
    deals = res.scalars().all()

    total_val = sum(float(d.value or 0) for d in deals)
    items = [
        {
            "id": str(d.id),
            "title": d.title,
            "value": float(d.value or 0),
            "currency": "تومان",
            "status": d.status.value.upper() if hasattr(d.status, "value") else str(d.status).upper(),
        }
        for d in deals
    ]

    title_label = f"نتایج جستجو: {query}" if query else "معاملات یافت‌شده"
    if stage_name:
        title_label += f" (مرحله {stage_name})"

    return {
        "stage": "search",
        "stage_name_fa": title_label,
        "deals": items,
        "total_stage_value": total_val,
        "count": len(items),
    }


async def stage_deal_update(
    deal_id: Optional[str] = None,
    deal_title: Optional[str] = None,
    new_stage_id: Optional[str] = None,
    new_stage_name: Optional[str] = None,
    status: Optional[str] = None,
    db: Optional[AsyncSession] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Stage updating a deal stage for user review with flexible resolution.
    Accepts deal_id (UUID or name) or deal_title, and new_stage_id (UUID) or new_stage_name.
    Returns TASK_ACTION_CARD payload without committing to DB.
    """
    if db is None or current_user is None:
        return {"error": "دسترسی به پایگاه داده موجود نیست."}

    # 1. Resolve Deal
    deal: Optional[Deal] = None
    target_deal_ref = deal_id or deal_title

    if not target_deal_ref:
        return {"error": "شناسه یا عنوان معامله جهت انتقال الزامی است."}

    # Try UUID
    try:
        deal_uuid = uuid.UUID(str(target_deal_ref).strip())
        res_d = await db.execute(
            select(Deal).where(Deal.id == deal_uuid, Deal.deleted_at.is_(None))
        )
        deal = res_d.scalar_one_or_none()
    except Exception:
        pass

    # Try fuzzy title search if not resolved by UUID
    if not deal:
        search_term = str(deal_title or deal_id).strip()
        # Clean common prefixes
        search_term = search_term.replace("معامله", "").replace("قرارداد", "").strip() or search_term
        query_deal = select(Deal).where(
            Deal.title.ilike(f"%{search_term}%"),
            Deal.deleted_at.is_(None),
        )
        if current_user.role == UserRole.SALES_AGENT:
            query_deal = query_deal.where(Deal.owner_id == current_user.id)
        res_d = await db.execute(query_deal.order_by(Deal.created_at.desc()))
        deal = res_d.scalars().first()

    if not deal:
        return {"error": f"معامله‌ای با عنوان یا شناسه «{target_deal_ref}» یافت نشد."}

    # RLS permission check
    if current_user.role == UserRole.SALES_AGENT and deal.owner_id != current_user.id:
        return {"error": "شما دسترسی لازم برای تغییر مرحله معامله سایر همکاران را ندارید."}

    # 2. Resolve Stage
    stage: Optional[PipelineStage] = None
    target_stage_ref = new_stage_id or new_stage_name

    # Try UUID
    if target_stage_ref:
        try:
            stage_uuid = uuid.UUID(str(target_stage_ref).strip())
            res_s = await db.execute(select(PipelineStage).where(PipelineStage.id == stage_uuid))
            stage = res_s.scalar_one_or_none()
        except Exception:
            pass

    # Try stage name search
    if not stage and target_stage_ref:
        s_term = str(target_stage_ref).strip().lower()

        # Handle semantic status/stage mappings
        if any(w in s_term for w in ["برنده", "won", "موفق"]):
            status = "WON"
            s_term = "قرارداد"
        elif any(w in s_term for w in ["باخته", "lost", "ناموفق"]):
            status = "LOST"

        # Search stages belonging to deal's pipeline or default
        stage_query = select(PipelineStage)
        if deal.pipeline_id:
            stage_query = stage_query.where(PipelineStage.pipeline_id == deal.pipeline_id)

        res_all_stages = await db.execute(stage_query.order_by(PipelineStage.order_index))
        all_stages = res_all_stages.scalars().all()

        for st in all_stages:
            if s_term in st.title.lower() or st.title.lower() in s_term:
                stage = st
                break

        # If still not found and status is WON/LOST, use the last stage or first matching
        if not stage and all_stages:
            if status == "WON":
                stage = all_stages[-1]
            else:
                stage = all_stages[0]

    # Fallback if no target stage given
    if not stage:
        # Move to next stage in pipeline
        if deal.pipeline_id:
            res_stages = await db.execute(
                select(PipelineStage)
                .where(PipelineStage.pipeline_id == deal.pipeline_id)
                .order_by(PipelineStage.order_index)
            )
            stages_list = res_stages.scalars().all()
            if stages_list:
                current_idx = next(
                    (i for i, s in enumerate(stages_list) if s.id == deal.stage_id),
                    -1,
                )
                if current_idx >= 0 and current_idx + 1 < len(stages_list):
                    stage = stages_list[current_idx + 1]
                else:
                    stage = stages_list[-1]

    if not stage:
        return {"error": "مرحله مقصد مورد نظر یافت نشد. لطفاً نام مرحله را مشخص نمایید."}

    final_status = status or (deal.status.value if hasattr(deal.status, "value") else str(deal.status))

    staged_params = {
        "deal_id": str(deal.id),
        "new_stage_id": str(stage.id),
        "status": final_status,
    }

    return {
        "action_type": "UPDATE_DEAL_STAGE",
        "title": f"انتقال معامله «{deal.title}» به مرحله «{stage.title}»",
        "staged_params": staged_params,
        "status": "pending_confirmation",
    }
