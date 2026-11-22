from datetime import datetime, timedelta, timezone
import logging
import uuid
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.customer import Customer
from app.models.deal import CurrencyCode, Deal, DealStatus, Pipeline, PipelineStage
from app.models.user import User, UserRole
from app.schemas.customer import CustomerBriefResponse
from app.schemas.deal import (
    BoardDealResponse,
    DealCreate,
    DealResponse,
    DealStageTransition,
    DealUpdate,
    PipelineBoardResponse,
    PipelineBoardStage,
    PipelineStageResponse,
)


def ensure_utc(dt: datetime | None) -> datetime:
    """Normalize naive/aware timestamps to UTC without .replace() offset corruption."""
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class DealService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _fire_deal_event(self, event_trigger: str, deal_data: dict) -> None:
        # One failed automation dispatch never breaks the triggering request (FR boundary)
        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(self.db).execute_event(event_trigger, deal_data)
        except Exception:
            logging.getLogger(__name__).exception(
                "automation event %s failed for deal payload keys=%s", event_trigger, list(deal_data.keys()),
            )

    def _require_lost_reason(self, payload, deal) -> None:
        # FR-005: closing a deal as lost without a reason category is rejected
        going_lost = payload.status is not None and (
            payload.status == DealStatus.LOST or str(payload.status).lower() == "lost"
        )
        if going_lost and not payload.lost_reason_category and not deal.lost_reason_category:
            raise HTTPException(
                status_code=422,
                detail="انتخاب دستهٔ علت از دست رفتن معامله الزامی است.",
            )

    async def get_or_create_default_pipeline(self) -> Pipeline:
        # FR-006a: prefer explicit default; multiple defaults → deterministic (lowest id)
        res = await self.db.execute(
            select(Pipeline)
            .where(Pipeline.deleted_at.is_(None))
            .order_by(Pipeline.id.asc())
            .options(selectinload(Pipeline.stages))
        )
        pipelines = res.scalars().all()
        pipeline = next((p for p in pipelines if p.is_default), None) or (pipelines[0] if pipelines else None)
        if pipeline:
            if not pipeline.stages:
                # Self-heal: pipeline without stages gets an initial stage (FR-006a)
                stage = PipelineStage(
                    pipeline_id=pipeline.id,
                    title="مرحله اولیه",
                    order_index=0,
                    win_probability=10,
                    rotten_days=7,
                    color_token="blue",
                )
                self.db.add(stage)
                await self.db.commit()
                await self.db.refresh(pipeline)
                res2 = await self.db.execute(
                    select(Pipeline).where(Pipeline.id == pipeline.id).options(selectinload(Pipeline.stages))
                )
                return res2.scalar_one()
            return pipeline

        # Create standard pipeline
        pipeline = Pipeline(title="پایپ‌لاین اصلی فروش", is_default=True)
        self.db.add(pipeline)
        await self.db.flush()

        stages_meta = [
            {"title": "تماس اولیه", "order_index": 0, "win": 10, "rotten": 7, "color": "blue"},
            {"title": "ارائه و جلسه", "order_index": 1, "win": 30, "rotten": 5, "color": "purple"},
            {"title": "صدور پیش‌فاکتور", "order_index": 2, "win": 60, "rotten": 4, "color": "amber"},
            {"title": "مذاکره نهایی", "order_index": 3, "win": 80, "rotten": 3, "color": "emerald"},
        ]

        for s in stages_meta:
            stage = PipelineStage(
                pipeline_id=pipeline.id,
                title=s["title"],
                order_index=s["order_index"],
                win_probability=s["win"],
                rotten_days=s["rotten"],
                color_token=s["color"],
            )
            self.db.add(stage)

        await self.db.commit()
        await self.db.refresh(pipeline)

        res2 = await self.db.execute(
            select(Pipeline)
            .where(Pipeline.id == pipeline.id)
            .options(selectinload(Pipeline.stages))
        )
        return res2.scalar_one()

    async def get_pipeline_board(
        self,
        pipeline_id: Optional[uuid.UUID],
        current_user: User,
        status_filter: Optional[str] = "open",
        owner_id: Optional[uuid.UUID] = None,
    ) -> PipelineBoardResponse:
        if not pipeline_id:
            pipeline = await self.get_or_create_default_pipeline()
            pipeline_id = pipeline.id
        else:
            res = await self.db.execute(
                select(Pipeline)
                .where(Pipeline.id == pipeline_id, Pipeline.deleted_at.is_(None))
                .options(selectinload(Pipeline.stages))
            )
            pipeline = res.scalar_one_or_none()
            if not pipeline:
                raise HTTPException(status_code=404, detail="پایپ‌لاین مورد نظر یافت نشد.")

        now = datetime.now(timezone.utc)
        deals_query = select(Deal).where(
            Deal.pipeline_id == pipeline_id,
            Deal.deleted_at.is_(None),
        )

        status_str = (status_filter or "open").lower().strip()
        if status_str == "open":
            deals_query = deals_query.where(Deal.status == DealStatus.OPEN)
        elif status_str == "won":
            deals_query = deals_query.where(Deal.status == DealStatus.WON)
        elif status_str == "lost":
            deals_query = deals_query.where(Deal.status == DealStatus.LOST)
        elif status_str == "all":
            pass
        else:
            deals_query = deals_query.where(Deal.status == DealStatus.OPEN)

        if current_user.role == UserRole.SALES_AGENT:
            deals_query = deals_query.where(Deal.owner_id == current_user.id)
        elif owner_id:
            deals_query = deals_query.where(Deal.owner_id == owner_id)

        deals_query = (
            deals_query
            .options(
                selectinload(Deal.customer).selectinload(Customer.company),
                selectinload(Deal.owner),
            )
            .limit(500)
        )

        deals_res = await self.db.execute(deals_query)
        all_deals = deals_res.scalars().all()

        sorted_stages = sorted(pipeline.stages, key=lambda s: s.order_index)

        board_stages: List[PipelineBoardStage] = []
        total_board_value = 0.0
        total_board_count = 0

        for stage in sorted_stages:
            stage_deals = [d for d in all_deals if d.stage_id == stage.id]
            stage_val = sum(float(d.value) for d in stage_deals)
            total_board_value += stage_val
            total_board_count += len(stage_deals)

            stage_deal_responses: List[BoardDealResponse] = []
            for d in stage_deals:
                days_inactive = (now - ensure_utc(d.last_activity_at or d.created_at)).days
                is_rotten = days_inactive >= stage.rotten_days and d.status == DealStatus.OPEN

                deal_resp = BoardDealResponse.model_validate(d)
                deal_resp.is_rotten = is_rotten
                deal_resp.last_activity_at = ensure_utc(d.last_activity_at or d.created_at)
                if d.customer is not None:
                    deal_resp.customer = CustomerBriefResponse(
                        id=d.customer.id,
                        name=d.customer.name,
                        company_name=d.customer.company.name if d.customer.company else None,
                    )
                stage_deal_responses.append(deal_resp)

            board_stages.append(
                PipelineBoardStage(
                    stage=PipelineStageResponse.model_validate(stage),
                    total_value=stage_val,
                    deal_count=len(stage_deals),
                    deals=stage_deal_responses,
                )
            )

        return PipelineBoardResponse(
            pipeline_id=pipeline.id,
            pipeline_title=pipeline.title,
            total_pipeline_value=total_board_value,
            total_deal_count=total_board_count,
            stages=board_stages,
        )

    async def _resolve_stage(self, payload_stage_id, pipeline_id: uuid.UUID):
        """Validate the requested stage; fall back to the pipeline's first stage.

        A stale/deleted stage_id from the client must never reach the DB as an
        FK violation (spec 007 edge case: deals on inactive/deleted stages)."""
        stages_res = await self.db.execute(
            select(PipelineStage)
            .where(PipelineStage.pipeline_id == pipeline_id)
            .order_by(PipelineStage.order_index)
        )
        stages = stages_res.scalars().all()
        if not stages:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="مرحله‌ای برای این پایپ‌لاین ثبت نشده است. ابتدا یک مرحله ایجاد کنید.",
            )
        if payload_stage_id and any(s.id == payload_stage_id for s in stages):
            return payload_stage_id
        return stages[0].id  # graceful fallback: first active stage

    async def create_deal(self, payload: DealCreate, current_user: User) -> DealResponse:
        pipeline = await self.get_or_create_default_pipeline()
        pipeline_id = payload.pipeline_id or pipeline.id

        owner_id = (
            payload.owner_id
            if (payload.owner_id and current_user.role in [UserRole.ADMIN, UserRole.SALES_MANAGER])
            else current_user.id
        )

        deal = Deal(
            title=payload.title,
            pipeline_id=pipeline_id,
            stage_id=await self._resolve_stage(payload.stage_id, pipeline_id),
            customer_id=payload.customer_id,
            owner_id=owner_id,
            value=payload.value,
            currency=payload.currency,
            expected_close_date=payload.expected_close_date,
            custom_fields=payload.custom_fields,
            last_activity_at=datetime.now(timezone.utc),
        )
        self.db.add(deal)
        await self.db.commit()
        await self.db.refresh(deal)

        await self._fire_deal_event("on_deal_created", {
            "id": str(deal.id),
            "title": deal.title,
            "customer_id": str(deal.customer_id),
            "stage_id": str(deal.stage_id) if deal.stage_id else None,
            "value": float(deal.value),
            "status": deal.status.value if hasattr(deal.status, "value") else str(deal.status),
            "owner_id": str(deal.owner_id),
        })

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache()

        res = await self.db.execute(
            select(Deal)
            .where(Deal.id == deal.id)
            .options(
                selectinload(Deal.customer).selectinload(Customer.company),
                selectinload(Deal.stage),
                selectinload(Deal.owner),
            )
        )
        deal_obj = res.scalar_one()
        resp = DealResponse.model_validate(deal_obj)
        if deal_obj.customer is not None and deal_obj.customer.company is not None and resp.customer is not None:
            resp.customer.company_name = deal_obj.customer.company.name
        return resp

    async def transition_deal_stage(
        self, deal_id: uuid.UUID, payload: DealStageTransition, current_user: User
    ) -> DealResponse:
        res = await self.db.execute(
            select(Deal).where(Deal.id == deal_id, Deal.deleted_at.is_(None))
        )
        deal = res.scalar_one_or_none()
        if not deal:
            raise HTTPException(status_code=404, detail="معامله مورد نظر یافت نشد.")

        if current_user.role == UserRole.SALES_AGENT and deal.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="شما مجوز تغییر مرحله این معامله را ندارید.")

        # RBAC check on deal reopening (Task 6)
        user_role_str = (
            current_user.role.value
            if isinstance(current_user.role, UserRole)
            else str(current_user.role)
        )
        is_terminal = deal.status in (DealStatus.WON, DealStatus.LOST) or str(deal.status).lower() in ("won", "lost")
        reopening = payload.status is not None and (
            payload.status == DealStatus.OPEN or str(payload.status).lower() == "open"
        )
        if is_terminal and user_role_str not in ("admin", "sales_manager"):
            if reopening:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="تنها مدیر سیستم یا مدیر فروش مجاز به بازگشایی مجدد معامله هستند.",
                )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="تنها مدیر سیستم یا مدیر فروش مجاز به ویرایش معامله نهایی‌شده هستند.",
            )
        if is_terminal and payload.stage_id is not None and not reopening:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="امکان تغییر مرحله معامله نهایی‌شده (موفق یا ناموفق) وجود ندارد. ابتدا وضعیت معامله را به «باز» تغییر دهید.",
            )

        self._require_lost_reason(payload, deal)

        deal.stage_id = await self._resolve_stage(payload.stage_id, deal.pipeline_id)
        if payload.status:
            deal.status = payload.status
        if payload.lost_reason_category:
            deal.lost_reason_category = payload.lost_reason_category
        if payload.lost_reason_notes:
            deal.lost_reason_notes = payload.lost_reason_notes

        deal.last_activity_at = datetime.now(timezone.utc)
        await self.db.commit()

        # KPI cache: this mutation moves won/pipeline counts (guard is inside)
        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache()

        await self._fire_deal_event("on_deal_stage_changed", {
            "id": str(deal.id),
            "title": deal.title,
            "customer_id": str(deal.customer_id),
            "stage_id": str(deal.stage_id) if deal.stage_id else None,
            "value": float(deal.value),
            "status": deal.status.value if hasattr(deal.status, "value") else str(deal.status),
            "owner_id": str(deal.owner_id),
        })

        loaded_res = await self.db.execute(
            select(Deal)
            .where(Deal.id == deal.id)
            .options(
                selectinload(Deal.customer).selectinload(Customer.company),
                selectinload(Deal.stage),
                selectinload(Deal.owner),
            )
        )
        deal_obj = loaded_res.scalar_one()
        resp = DealResponse.model_validate(deal_obj)
        if deal_obj.customer is not None and deal_obj.customer.company is not None and resp.customer is not None:
            resp.customer.company_name = deal_obj.customer.company.name
        return resp

    async def update_deal(
        self, deal_id: uuid.UUID, payload: DealUpdate, current_user: User
    ) -> DealResponse:
        res = await self.db.execute(
            select(Deal).where(Deal.id == deal_id, Deal.deleted_at.is_(None))
        )
        deal = res.scalar_one_or_none()
        if not deal:
            raise HTTPException(status_code=404, detail="معامله مورد نظر یافت نشد.")

        if current_user.role == UserRole.SALES_AGENT and deal.owner_id != current_user.id:
            raise HTTPException(status_code=403, detail="شما مجوز ویرایش این معامله را ندارید.")

        # RBAC check on deal reopening (Task 6)
        user_role_str = (
            current_user.role.value
            if isinstance(current_user.role, UserRole)
            else str(current_user.role)
        )
        is_terminal = deal.status in (DealStatus.WON, DealStatus.LOST) or str(deal.status).lower() in ("won", "lost")
        reopening = payload.status is not None and (
            payload.status == DealStatus.OPEN or str(payload.status).lower() == "open"
        )
        if is_terminal and user_role_str not in ("admin", "sales_manager"):
            if reopening:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="تنها مدیر سیستم یا مدیر فروش مجاز به بازگشایی مجدد معامله هستند.",
                )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="تنها مدیر سیستم یا مدیر فروش مجاز به ویرایش معامله نهایی‌شده هستند.",
            )
        if is_terminal and payload.stage_id is not None and not reopening:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="امکان تغییر مرحله معامله نهایی‌شده (موفق یا ناموفق) وجود ندارد. ابتدا وضعیت معامله را به «باز» تغییر دهید.",
            )

        self._require_lost_reason(payload, deal)

        status_changed = payload.status is not None and payload.status != deal.status

        update_data = payload.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(deal, field, value)

        if "stage_id" in update_data and update_data["stage_id"] is not None:
            # never trust a stale client stage_id (spec 007 edge case)
            deal.stage_id = await self._resolve_stage(
                update_data["stage_id"], deal.pipeline_id
            )

        deal.last_activity_at = datetime.now(timezone.utc)
        await self.db.commit()

        if status_changed:
            from app.services.reporting_service import invalidate_reporting_cache
            await invalidate_reporting_cache()

        await self._fire_deal_event("on_deal_stage_changed", {
            "id": str(deal.id),
            "title": deal.title,
            "customer_id": str(deal.customer_id),
            "stage_id": str(deal.stage_id) if deal.stage_id else None,
            "value": float(deal.value),
            "status": deal.status.value if hasattr(deal.status, "value") else str(deal.status),
            "owner_id": str(deal.owner_id),
        })

        loaded_res = await self.db.execute(
            select(Deal)
            .where(Deal.id == deal.id)
            .options(
                selectinload(Deal.customer).selectinload(Customer.company),
                selectinload(Deal.stage),
                selectinload(Deal.owner),
            )
        )
        deal_obj = loaded_res.scalar_one()
        resp = DealResponse.model_validate(deal_obj)
        if deal_obj.customer is not None and deal_obj.customer.company is not None and resp.customer is not None:
            resp.customer.company_name = deal_obj.customer.company.name
        return resp

    async def delete_deal(self, deal_id: uuid.UUID, current_user: User) -> None:
        res = await self.db.execute(
            select(Deal).where(Deal.id == deal_id, Deal.deleted_at.is_(None))
        )
        deal = res.scalar_one_or_none()
        if not deal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="معامله مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and deal.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما مجوز حذف این معامله را ندارید.",
            )

        # FR-003: Dependency check for active activities
        from app.models.activity import Activity
        active_acts_res = await self.db.execute(
            select(func.count())
            .select_from(Activity)
            .where(
                Activity.deal_id == deal.id,
                Activity.is_done == False,
                Activity.deleted_at.is_(None),
            )
        )
        active_acts_count = active_acts_res.scalar() or 0
        if active_acts_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="حذف معامله ممکن نیست: این معامله دارای فعالیت‌های در جریان است. ابتدا فعالیت‌ها را تکمیل یا حذف نمایید.",
            )

        deal.deleted_at = datetime.now(timezone.utc)
        await self.db.commit()

        from app.services.reporting_service import invalidate_reporting_cache
        await invalidate_reporting_cache()

