from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.agent import CrmAiAgent
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User

router = APIRouter(prefix="/ai", tags=["AI Assistant & Generative UI"])


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    text: str
    widget: Optional[str] = None
    data: Optional[Dict[str, Any]] = None


@router.post("/chat", response_model=ChatResponse)
async def chat_with_assistant(
    payload: ChatRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    agent = CrmAiAgent(db, current_user)
    result = await agent.process_message(payload.message)
    return ChatResponse(
        text=result["text"],
        widget=result["widget"],
        data=result["data"],
    )
