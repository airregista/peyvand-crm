from typing import Any, Dict, List
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.tools import create_task_tool, get_kpi_tool, search_leads_tool
from app.core.config import settings
from app.models.user import User


def _resolve_provider() -> tuple[str, str] | None:
    """Explicit LLM_PROVIDER wins if its key exists; else first set key.

    Returns (provider, api_key) or None when no provider is configured —
    the graph then narrates with the offline keyword-matcher fallback."""
    provider = (settings.LLM_PROVIDER or "").strip().lower() or None
    if provider == "gemini" and settings.GEMINI_API_KEY:
        return ("gemini", settings.GEMINI_API_KEY)
    if provider == "openai" and settings.OPENAI_API_KEY:
        return ("openai", settings.OPENAI_API_KEY)
    if provider is None:
        if settings.GEMINI_API_KEY:
            return ("gemini", settings.GEMINI_API_KEY)
        if settings.OPENAI_API_KEY:
            return ("openai", settings.OPENAI_API_KEY)
    return None


class CrmAiAgent:
    def __init__(self, db: AsyncSession, user: User):
        self.db = db
        self.user = user

    def detect_intent(self, message: str) -> str | None:
        """Keyword matcher as intent router — extracted from the old branches, logic unchanged."""
        msg_lower = message.lower().strip()
        if any(w in msg_lower for w in ["لید", "سرنخ", "مشتری جدید", "leads"]):
            return "leads"
        if any(w in msg_lower for w in ["آمار", "گزارش", "فروش", "عملکرد", "درآمد", "kpi"]):
            return "kpi"
        if any(w in msg_lower for w in ["تسک", "وظیفه", "یادآوری", "جلسه", "تماس"]):
            return "task"
        return None

    async def execute_tool(self, name: str, message: str) -> Dict[str, Any]:
        """Runs the role-scoped tool for the routed intent; payload feeds narration."""
        if name == "leads":
            leads = await search_leads_tool(self.db, "", self.user)
            return {"payload": {"leads": leads}, "widget": "LEAD_CARD", "data": {"leads": leads}}
        if name == "kpi":
            kpis = await get_kpi_tool(self.db, self.user)
            return {"payload": kpis, "widget": "PIPELINE_METRIC", "data": kpis}
        if name == "task":
            task = await create_task_tool(self.db, message, 24, self.user)
            return {"payload": task, "widget": "APPROVAL_ACTION", "data": task}
        return {"payload": {}, "widget": None, "data": None}

    def fallback_text(self, message: str, tool_name: str | None = None) -> str:
        """Matcher-era canned text — used verbatim when no LLM provider is configured."""
        if tool_name == "leads":
            return f"درود {self.user.full_name}. فهرست آخرین سرنخ‌های ثبت شده در سامانه پیوند به همراه اولویت‌ها به شرح زیر است:"
        if tool_name == "kpi":
            return "خلاصه شاخص‌های مالی و وضعیت پایپ‌لاین فروش شما آماده است:"
        if tool_name == "task":
            return "وظیفه پیگیری در تقویم کاری شما برای فردا با موفقیت زمان‌بندی شد."
        return (
            f"سلام {self.user.full_name} عزیز. من دستیار هوش مصنوعی پیوند (Peyvand CRM) هستم. "
            "می‌توانید از من بخواهید سرنخ‌های جدید را نشان دهم، گزارش درآمد را محاسبه کنم، یا وظایف کاری را در تقویم ثبت نمایم."
        )

    async def process_message(self, message: str) -> Dict[str, Any]:
        # Graph routes → tools → narrates; matcher provides intent + fallback
        from app.ai.graph import crm_graph

        out = await crm_graph.ainvoke({"message": message, "db": self.db, "user": self.user})
        return {"text": out["text"], "widget": out.get("widget"), "data": out.get("data")}
