import logging
from typing import Any, Dict, List, Optional
from langchain_core.messages import HumanMessage
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.graph import crm_react_graph, _resolve_provider
from app.ai.state import AgentSessionState
from app.core.config import settings
from app.models.user import User

logger = logging.getLogger(__name__)


class CrmAiAgent:
    """
    Autonomous Role-Aware AI Agent for Peyvand CRM.
    Zero keyword routing: All reasoning, routing, and tool dispatching are
    handled natively by LLM tool-calling inside the LangGraph ReAct state machine.
    """

    def __init__(self, db: AsyncSession, user: User):
        self.db = db
        self.user = user

    async def process_message(
        self,
        message: str,
        session_id: Optional[str] = None,
        rolling_summary: Optional[str] = None,
        prior_messages: Optional[List[Any]] = None,
    ) -> Dict[str, Any]:
        """
        Execute an autonomous conversational turn using the LangGraph ReAct state machine.
        Returns a structured dictionary matching the API contract.
        """
        user_role_str = (
            self.user.role.value
            if hasattr(self.user.role, "value")
            else str(self.user.role)
        )

        initial_messages = list(prior_messages or [])
        # FR-005: wrap the user turn in the boundary tag declared in SYSTEM_PROMPT (graph.py)
        initial_messages.append(
            HumanMessage(content=f"<user_instruction>\n{message}\n</user_instruction>")
        )

        initial_state: AgentSessionState = {
            "session_id": str(session_id) if session_id else "",
            "user_id": str(self.user.id),
            "user_role": user_role_str,
            "user_name": self.user.full_name,
            "db": self.db,
            "current_user": self.user,
            "messages": initial_messages,
            "rolling_summary": rolling_summary,
            "iteration_count": 0,
            "reasoning_steps": [],
            "tool_audit_logs": [],
            "staged_action": None,
            "widget_type": None,
            "widget_data": None,
            "final_text": "",
        }

        try:
            out_state = await crm_react_graph.ainvoke(initial_state)

            final_text = out_state.get("final_text", "")
            if not final_text and out_state.get("messages"):
                last_msg = out_state["messages"][-1]
                content = getattr(last_msg, "content", "")
                final_text = str(content) if content else ""

            if out_state.get("iteration_count", 0) >= 10:
                advisory = "\n\n(توجه: به سقف مجاز مراحل استدلال رسیدیم. جهت دریافت نتیجه دقیق‌تر، پیشنهاد می‌شود دامنه یا فیلترهای پرسش خود را محدودتر فرمایید.)"
                if advisory.strip() not in (final_text or ""):
                    final_text = (final_text or "") + advisory

            widget = out_state.get("widget_type")
            data = out_state.get("widget_data")
            reasoning_steps = out_state.get("reasoning_steps", [])

            reasoning_trace = (
                "\n".join(f"{i+1}. {step}" for i, step in enumerate(reasoning_steps))
                if reasoning_steps
                else None
            )

            return {
                "text": final_text or "درخواست شما بررسی شد.",
                "widget": widget,
                "data": data,
                "reasoning": reasoning_trace,
                "reasoning_trace": reasoning_trace,
                "session_id": session_id,
            }
        except Exception as ex:
            logger.error("CrmAiAgent process_message error: %s", ex, exc_info=True)
            return {
                "text": "متأسفانه در پردازش هوشمند پیام شما مشکلی رخ داد. لطفاً مجدداً تلاش نمایید.",
                "widget": None,
                "data": None,
                "reasoning": f"خطای سیستمی: {str(ex)}",
                "reasoning_trace": f"خطای سیستمی: {str(ex)}",
                "session_id": session_id,
            }
