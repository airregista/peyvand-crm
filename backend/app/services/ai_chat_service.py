import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.ai_chat import AiChatMessage, AiChatSession
from app.models.user import User

logger = logging.getLogger(__name__)


class AiChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_or_create_session(
        self,
        user_id: uuid.UUID,
        session_id: Optional[uuid.UUID] = None,
        default_title: str = "گفتگوی جدید",
    ) -> AiChatSession:
        """Fetch an existing session belonging to user, or create a new one."""
        if session_id:
            res = await self.db.execute(
                select(AiChatSession).where(
                    AiChatSession.id == session_id,
                    AiChatSession.user_id == user_id,
                )
            )
            session = res.scalar_one_or_none()
            if session:
                return session

        # Create new session
        new_session = AiChatSession(
            user_id=user_id,
            title=default_title,
        )
        self.db.add(new_session)
        await self.db.commit()
        await self.db.refresh(new_session)
        return new_session

    async def list_user_sessions(self, user_id: uuid.UUID) -> List[Dict[str, Any]]:
        """List all chat sessions for user ordered by updated_at desc, with message counts."""
        # Query sessions with message count
        query = (
            select(
                AiChatSession,
                func.count(AiChatMessage.id).label("message_count"),
            )
            .outerjoin(AiChatMessage, AiChatMessage.session_id == AiChatSession.id)
            .where(AiChatSession.user_id == user_id)
            .group_by(AiChatSession.id)
            .order_by(desc(AiChatSession.updated_at))
        )
        res = await self.db.execute(query)
        rows = res.all()

        results = []
        for session_obj, count in rows:
            results.append({
                "id": session_obj.id,
                "title": session_obj.title,
                "created_at": session_obj.created_at,
                "updated_at": session_obj.updated_at,
                "message_count": count or 0,
            })
        return results

    async def get_session_messages(
        self, user_id: uuid.UUID, session_id: uuid.UUID
    ) -> List[AiChatMessage]:
        """Fetch all messages for a session after verifying user ownership."""
        # Verify ownership
        res_s = await self.db.execute(
            select(AiChatSession).where(
                AiChatSession.id == session_id,
                AiChatSession.user_id == user_id,
            )
        )
        if not res_s.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="نشست گفتگو یافت نشد یا دسترسی غیرمجاز است.",
            )

        res_m = await self.db.execute(
            select(AiChatMessage)
            .where(AiChatMessage.session_id == session_id)
            .order_by(AiChatMessage.created_at.asc())
        )
        return list(res_m.scalars().all())

    async def update_session_title(
        self, user_id: uuid.UUID, session_id: uuid.UUID, title: str
    ) -> AiChatSession:
        """Rename an existing chat session."""
        res = await self.db.execute(
            select(AiChatSession).where(
                AiChatSession.id == session_id,
                AiChatSession.user_id == user_id,
            )
        )
        session = res.scalar_one_or_none()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="نشست گفتگو یافت نشد یا دسترسی غیرمجاز است.",
            )

        session.title = title.strip() or "گفتگوی جدید"
        session.updated_at = datetime.now(timezone.utc)
        await self.db.commit()
        await self.db.refresh(session)
        return session

    async def delete_session(self, user_id: uuid.UUID, session_id: uuid.UUID) -> None:
        """Delete an existing chat session with cascading deletes."""
        res = await self.db.execute(
            select(AiChatSession).where(
                AiChatSession.id == session_id,
                AiChatSession.user_id == user_id,
            )
        )
        session = res.scalar_one_or_none()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="نشست گفتگو یافت نشد یا دسترسی غیرمجاز است.",
            )

        await self.db.delete(session)
        await self.db.commit()

    async def append_message(
        self,
        session_id: uuid.UUID,
        role: str,
        content: str,
        widget_type: Optional[str] = None,
        widget_payload: Optional[Dict[str, Any]] = None,
        reasoning_trace: Optional[str] = None,
    ) -> AiChatMessage:
        """Append a message turn to the session and update the session updated_at."""
        message = AiChatMessage(
            session_id=session_id,
            role=role,
            content=content,
            widget_type=widget_type,
            widget_payload=widget_payload,
            reasoning_trace=reasoning_trace,
        )
        self.db.add(message)

        # Update parent session's updated_at
        res = await self.db.execute(
            select(AiChatSession).where(AiChatSession.id == session_id)
        )
        session = res.scalar_one_or_none()
        if session:
            session.updated_at = datetime.now(timezone.utc)

        await self.db.commit()
        await self.db.refresh(message)
        return message

    async def get_recent_messages_window(
        self, session_id: uuid.UUID, limit: int = 10
    ) -> List[AiChatMessage]:
        """Fetch the last N messages for context sliding window in chronological order."""
        subquery = (
            select(AiChatMessage)
            .where(AiChatMessage.session_id == session_id)
            .order_by(desc(AiChatMessage.created_at))
            .limit(limit)
        )
        res = await self.db.execute(subquery)
        messages = list(res.scalars().all())
        messages.reverse()  # Chronological order
        return messages

    async def auto_generate_title(
        self, session_id: uuid.UUID, first_user_message: str
    ) -> str:
        """
        Generate a concise 2-4 word Persian title based on the first user message.
        Falls back to a clean trimmed excerpt if LLM title generation is skipped.
        """
        try:
            from app.core.config import settings

            if settings.GEMINI_API_KEY:
                from langchain_google_genai import ChatGoogleGenerativeAI
                from langchain_core.messages import SystemMessage, HumanMessage

                model_name = getattr(settings, "GEMINI_MODEL", "gemini-3.5-flash-lite") or "gemini-3.5-flash-lite"
                llm = ChatGoogleGenerativeAI(
                    model=model_name,
                    google_api_key=settings.GEMINI_API_KEY,
                    temperature=0.2,
                )
                prompt = (
                    "برای این پیام کاربر در سامانه CRM، یک عنوان کوتاه ۲ تا ۴ کلمه‌ای فارسی جذاب و دقیق بدون نقل‌قول یا علامت نقطه بنویس:\n"
                    f"{first_user_message}"
                )
                response = await llm.ainvoke([HumanMessage(content=prompt)])
                title = response.content.strip().replace('"', "").replace("'", "")
                if 2 <= len(title) <= 50:
                    res = await self.db.execute(
                        select(AiChatSession).where(AiChatSession.id == session_id)
                    )
                    session = res.scalar_one_or_none()
                    if session and session.title == "گفتگوی جدید":
                        session.title = title
                        await self.db.commit()
                    return title
        except Exception as ex:
            logger.warning("Async title generation failed: %s", ex)

        # Fallback: clean excerpt
        words = first_user_message.strip().split()
        fallback_title = " ".join(words[:4]) if words else "گفتگوی جدید"
        res = await self.db.execute(
            select(AiChatSession).where(AiChatSession.id == session_id)
        )
        session = res.scalar_one_or_none()
        if session and session.title == "گفتگوی جدید":
            session.title = fallback_title
            await self.db.commit()
        return fallback_title
