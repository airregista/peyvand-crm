from typing import Any, Dict, List
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.tools import create_task_tool, get_kpi_tool, search_leads_tool
from app.core.config import settings
from app.models.user import User


class CrmAiAgent:
    def __init__(self, db: AsyncSession, user: User):
        self.db = db
        self.user = user

    async def process_message(self, message: str) -> Dict[str, Any]:
        msg_lower = message.lower().strip()

        # Intent 1: Leads inquiry
        if any(w in msg_lower for w in ["لید", "سرنخ", "مشتری جدید", "leads"]):
            leads = await search_leads_tool(self.db, "", self.user)
            return {
                "text": f"درود {self.user.full_name}. فهرست آخرین سرنخ‌های ثبت شده در سامانه پیوند به همراه اولویت‌ها به شرح زیر است:",
                "widget": "LEAD_CARD",
                "data": {"leads": leads},
            }

        # Intent 2: Sales Metrics / KPI
        if any(w in msg_lower for w in ["آمار", "گزارش", "فروش", "عملکرد", "درآمد", "kpi"]):
            kpis = await get_kpi_tool(self.db, self.user)
            return {
                "text": "خلاصه شاخص‌های مالی و وضعیت پایپ‌لاین فروش شما آماده است:",
                "widget": "PIPELINE_METRIC",
                "data": kpis,
            }

        # Intent 3: Task creation / schedule
        if any(w in msg_lower for w in ["تسک", "وظیفه", "یادآوری", "جلسه", "تماس"]):
            task = await create_task_tool(self.db, message, 24, self.user)
            return {
                "text": f"وظیفه پیگیری در تقویم کاری شما برای فردا با موفقیت زمان‌بندی شد.",
                "widget": "APPROVAL_ACTION",
                "data": task,
            }

        # General conversational response
        return {
            "text": (
                f"سلام {self.user.full_name} عزیز. من دستیار هوش مصنوعی پیوند (Peyvand CRM) هستم. "
                "می‌توانید از من بخواهید سرنخ‌های جدید را نشان دهم، گزارش درآمد را محاسبه کنم، یا وظایف کاری را در تقویم ثبت نمایم."
            ),
            "widget": None,
            "data": None,
        }
