import asyncio
import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from langchain_core.messages import AIMessage, HumanMessage
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agent import CrmAiAgent
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.activity import Activity, ActivityType
from app.models.deal import Deal, DealStatus
from app.models.lead import Lead, LeadPriority, LeadStatus
from app.models.user import User, UserRole
from app.schemas.ai_chat import (
    AiChatMessageResponse,
    AiChatRequest,
    AiChatResponse,
    AiChatSessionCreate,
    AiChatSessionResponse,
    AiChatSessionUpdate,
    ConfirmActionRequest,
    ConfirmActionResponse,
)
from app.schemas.lead import LeadConvertRequest
from app.services.ai_chat_service import AiChatService
from app.services.lead_service import LeadService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["AI Assistant & Generative UI"])


# -------------------------------------------------------------------------
# Chat Execution Endpoint (FR-001, FR-006, FR-014, T011)
# -------------------------------------------------------------------------

@router.post("/chat", response_model=AiChatResponse)
async def chat_with_assistant(
    payload: AiChatRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Autonomous conversational turn execution with dynamic tool calling,
    Generative UI payload delivery, and persistent DB storage.
    """
    chat_service = AiChatService(db)

    # 1. Resolve or create persistent session
    session = await chat_service.get_or_create_session(
        user_id=current_user.id,
        session_id=payload.session_id,
    )

    # Fetch prior messages window for context sliding window (FR-019)
    recent_db_msgs = await chat_service.get_recent_messages_window(session.id, limit=10)
    prior_messages = []
    for m in recent_db_msgs:
        if m.role == "user":
            prior_messages.append(HumanMessage(content=m.content))
        elif m.role == "assistant":
            prior_messages.append(AIMessage(content=m.content))

    # 2. Persist user message turn
    user_msg = await chat_service.append_message(
        session_id=session.id,
        role="user",
        content=payload.message,
    )

    # 3. Invoke autonomous ReAct agent
    agent = CrmAiAgent(db, current_user)
    result = await agent.process_message(
        message=payload.message,
        session_id=str(session.id),
        rolling_summary=session.summary,
        prior_messages=prior_messages,
    )

    text_content = result.get("text", "")
    widget_type = result.get("widget")
    widget_data = result.get("data")
    reasoning_trace = result.get("reasoning") or result.get("reasoning_trace")

    # 4. Persist assistant message turn
    assistant_msg = await chat_service.append_message(
        session_id=session.id,
        role="assistant",
        content=text_content,
        widget_type=widget_type,
        widget_payload=widget_data,
        reasoning_trace=reasoning_trace,
    )

    # 5. Trigger async Persian auto-titling if initial turn
    if session.title == "گفتگوی جدید":
        background_tasks.add_task(
            chat_service.auto_generate_title,
            session.id,
            payload.message,
        )

    # 6. Trigger async rolling summarization if message history exceeds sliding window (FR-019, T062)
    background_tasks.add_task(
        chat_service.update_rolling_summary,
        session.id,
    )

    return AiChatResponse(
        session_id=session.id,
        message_id=assistant_msg.id,
        text=text_content,
        content=text_content,
        widget=widget_type,
        widget_type=widget_type,
        data=widget_data,
        widget_payload=widget_data,
        reasoning=reasoning_trace,
        reasoning_trace=reasoning_trace,
    )


# -------------------------------------------------------------------------
# Human-in-the-Loop Confirmation Endpoint (FR-018, T010)
# -------------------------------------------------------------------------

@router.post("/confirm-action", response_model=ConfirmActionResponse)
async def confirm_action(
    payload: ConfirmActionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Commit a staged mutating CRM operation after explicit user confirmation in the UI.
    """
    action_type = payload.action_type.upper().strip()
    params = payload.params

    # A: CREATE_ACTIVITY
    if action_type == "CREATE_ACTIVITY":
        title = params.get("title", "").strip()
        if not title:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="عنوان فعالیت نمی‌تواند خالی باشد.",
            )

        raw_type = (params.get("type") or "task").lower()
        try:
            act_type = ActivityType(raw_type)
        except ValueError:
            act_type = ActivityType.TASK

        due_date_str = params.get("due_date")
        if due_date_str:
            try:
                due_date = datetime.fromisoformat(due_date_str.replace("Z", "+00:00"))
            except Exception:
                due_date = datetime.now(timezone.utc)
        else:
            due_date = datetime.now(timezone.utc)

        assigned_to_id = current_user.id
        if params.get("assigned_to_id") and current_user.role in [UserRole.ADMIN, UserRole.SALES_MANAGER]:
            try:
                assigned_to_id = uuid.UUID(str(params["assigned_to_id"]))
            except Exception:
                assigned_to_id = current_user.id

        customer_id = None
        if params.get("customer_id"):
            try:
                customer_id = uuid.UUID(str(params["customer_id"]))
            except Exception:
                pass

        deal_id = None
        if params.get("deal_id"):
            try:
                deal_id = uuid.UUID(str(params["deal_id"]))
            except Exception:
                pass

        lead_id = None
        if params.get("lead_id"):
            try:
                lead_id = uuid.UUID(str(params["lead_id"]))
            except Exception:
                pass

        activity = Activity(
            title=title,
            type=act_type,
            due_date=due_date,
            is_done=False,
            assigned_to_id=assigned_to_id,
            customer_id=customer_id,
            deal_id=deal_id,
            lead_id=lead_id,
            note=params.get("note"),
        )
        db.add(activity)
        await db.commit()
        await db.refresh(activity)

        return ConfirmActionResponse(
            status="success",
            action_type="CREATE_ACTIVITY",
            message=f"فعالیت «{activity.title}» با موفقیت در پایگاه داده پیوند ثبت شد.",
            entity_id=str(activity.id),
        )

    # B: COMPLETE_ACTIVITY
    elif action_type == "COMPLETE_ACTIVITY":
        activity_id_str = params.get("activity_id") or params.get("id")
        if not activity_id_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="شناسه فعالیت ارسالی نامعتبر است.",
            )
        try:
            act_uuid = uuid.UUID(str(activity_id_str))
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="فرمت شناسه فعالیت نامعتبر است.",
            )

        res = await db.execute(
            select(Activity).where(Activity.id == act_uuid, Activity.deleted_at.is_(None))
        )
        activity = res.scalar_one_or_none()
        if not activity:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="فعالیت مورد نظر یافت نشد.",
            )

        if current_user.role == UserRole.SALES_AGENT and activity.assigned_to_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="شما دسترسی لازم برای ویرایش این فعالیت را ندارید.",
            )

        if activity.is_done:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این فعالیت قبلاً تکمیل شده است.",
            )

        activity.is_done = True
        await db.commit()
        await db.refresh(activity)

        return ConfirmActionResponse(
            status="success",
            action_type="COMPLETE_ACTIVITY",
            message=f"فعالیت «{activity.title}» با موفقیت به عنوان انجام شده علامت‌گذاری شد.",
            entity_id=str(activity.id),
        )

    # C: CONVERT_LEAD
    elif action_type == "CONVERT_LEAD":
        lead_id_str = params.get("lead_id") or params.get("id")
        if not lead_id_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="شناسه سرنخ ارسالی نامعتبر است.",
            )
        try:
            lead_uuid = uuid.UUID(str(lead_id_str))
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="فرمت شناسه سرنخ نامعتبر است.",
            )

        res = await db.execute(
            select(Lead).where(Lead.id == lead_uuid, Lead.deleted_at.is_(None))
        )
        lead = res.scalar_one_or_none()
        if not lead:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="سرنخ مورد نظر یافت نشد.",
            )

        if lead.status == LeadStatus.CONVERTED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="این سرنخ قبلاً به مشتری تبدیل شده است.",
            )

        lead_service = LeadService(db)
        convert_req = LeadConvertRequest(
            create_deal=params.get("create_deal", True),
            deal_title=params.get("deal_title") or f"معامله تبدیل سرنخ {lead.full_name}",
            deal_value=params.get("deal_value") or 0,
        )
        convert_res = await lead_service.convert_lead_to_customer(
            lead_id=lead_uuid,
            payload=convert_req,
            current_user=current_user,
        )

        customer_id = str(convert_res["customer"]["id"]) if "customer" in convert_res else None
        return ConfirmActionResponse(
            status="success",
            action_type="CONVERT_LEAD",
            message=f"سرنخ «{lead.full_name}» با موفقیت به مشتری تبدیل شد.",
            entity_id=customer_id,
        )

    # D: UPDATE_DEAL_STAGE (FR-002, T009)
    elif action_type == "UPDATE_DEAL_STAGE":
        deal_id_str = params.get("deal_id") or params.get("id")
        new_stage_id_str = params.get("new_stage_id") or params.get("stage_id")
        if not deal_id_str or not new_stage_id_str:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="شناسه معامله و شناسه مرحله جدید الزامی است.",
            )
        try:
            deal_uuid = uuid.UUID(str(deal_id_str))
            stage_uuid = uuid.UUID(str(new_stage_id_str))
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="فرمت شناسه معامله یا مرحله نامعتبر است.",
            )

        status_enum: Optional[DealStatus] = None
        status_str = params.get("status")
        if status_str:
            try:
                status_enum = DealStatus(str(status_str).lower())
            except ValueError:
                pass

        from app.schemas.deal import DealStageTransition
        from app.services.deal_service import DealService

        deal_service = DealService(db)
        transition_payload = DealStageTransition(
            stage_id=stage_uuid,
            status=status_enum,
            lost_reason_category=params.get("lost_reason_category"),
            lost_reason_notes=params.get("lost_reason_notes"),
        )
        updated_deal = await deal_service.transition_deal_stage(
            deal_id=deal_uuid,
            payload=transition_payload,
            current_user=current_user,
        )

        return ConfirmActionResponse(
            status="success",
            action_type="UPDATE_DEAL_STAGE",
            message=f"مرحله معامله «{updated_deal.title}» با موفقیت به‌روزرسانی شد.",
            entity_id=str(updated_deal.id),
        )

    # E: CREATE_LEAD (FR-003, T008, T009)
    elif action_type == "CREATE_LEAD":
        full_name = (params.get("full_name") or "").strip()
        phone = (params.get("phone") or "").strip()
        if not full_name or not phone:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="نام و شماره تماس سرنخ الزامی است.",
            )

        company_name = params.get("company_name")
        source = params.get("source") or "دستیار هوش مصنوعی"
        raw_priority = (params.get("priority") or "MEDIUM").lower()
        try:
            priority_enum = LeadPriority(raw_priority)
        except ValueError:
            priority_enum = LeadPriority.MEDIUM

        from app.schemas.lead import LeadCreate
        from app.services.lead_service import LeadService

        lead_service = LeadService(db)
        lead_payload = LeadCreate(
            full_name=full_name,
            phone=phone,
            company_name=company_name.strip() if company_name else None,
            source=source,
            priority=priority_enum,
            assigned_to_id=current_user.id if current_user.role == UserRole.SALES_AGENT else None,
        )
        lead_res = await lead_service.create_lead(
            payload=lead_payload,
            current_user=current_user,
        )

        return ConfirmActionResponse(
            status="success",
            action_type="CREATE_LEAD",
            message=f"سرنخ «{lead_res.full_name}» با موفقیت در پایگاه داده پیوند ثبت شد.",
            entity_id=str(lead_res.id),
        )

    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"نوع عملیات «{action_type}» پشتیبانی نمی‌شود.",
        )


# -------------------------------------------------------------------------
# Chat Session Management Endpoints (FR-006, US4, T029)
# -------------------------------------------------------------------------

@router.get("/sessions", response_model=List[AiChatSessionResponse])
async def list_sessions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve all persistent chat sessions for the authenticated user."""
    chat_service = AiChatService(db)
    return await chat_service.list_user_sessions(current_user.id)


@router.post("/sessions", response_model=AiChatSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: Optional[AiChatSessionCreate] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Create a new chat session."""
    chat_service = AiChatService(db)
    title = (payload.title if payload and payload.title else "گفتگوی جدید").strip()
    session = await chat_service.get_or_create_session(
        user_id=current_user.id,
        session_id=None,
        default_title=title,
    )
    return AiChatSessionResponse(
        id=session.id,
        title=session.title,
        created_at=session.created_at,
        updated_at=session.updated_at,
        message_count=0,
    )


@router.get("/sessions/{session_id}/messages", response_model=List[AiChatMessageResponse])
async def get_session_messages(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve message history for a specific session."""
    chat_service = AiChatService(db)
    messages = await chat_service.get_session_messages(current_user.id, session_id)
    return [AiChatMessageResponse.model_validate(m) for m in messages]


@router.patch("/sessions/{session_id}", response_model=AiChatSessionResponse)
async def update_session_title(
    session_id: uuid.UUID,
    payload: AiChatSessionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update or rename a session title."""
    chat_service = AiChatService(db)
    session = await chat_service.update_session_title(
        current_user.id, session_id, payload.title
    )
    return AiChatSessionResponse(
        id=session.id,
        title=session.title,
        created_at=session.created_at,
        updated_at=session.updated_at,
        message_count=0,
    )


@router.delete("/sessions/{session_id}", status_code=status.HTTP_200_OK)
async def delete_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Delete a chat session and all its messages."""
    chat_service = AiChatService(db)
    await chat_service.delete_session(current_user.id, session_id)
    return {"status": "success", "message": "نشست با موفقیت حذف شد."}
