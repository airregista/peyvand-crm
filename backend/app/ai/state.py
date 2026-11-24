from typing import Annotated, Any, Dict, List, Optional, TypedDict
from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User


class AgentSessionState(TypedDict, total=False):
    # Session metadata
    session_id: str
    user_id: str
    user_role: str
    user_name: str

    # Request-scoped services (never persisted directly into DB message tables)
    db: AsyncSession
    current_user: User

    # Conversational messages with LangGraph reducer
    messages: Annotated[List[BaseMessage], add_messages]
    rolling_summary: Optional[str]  # Condensed summary of older messages

    # ReAct execution control & observability
    iteration_count: int  # Capped at 10 (FR-001)
    reasoning_steps: List[str]  # Collapsible thought steps
    tool_audit_logs: List[Dict[str, Any]]  # Audit logs per FR-017

    # Action staging & UI delivery (FR-018)
    staged_action: Optional[Dict[str, Any]]  # For Human-in-the-Loop mutations
    widget_type: Optional[str]
    widget_data: Optional[Dict[str, Any]]
    final_text: str
