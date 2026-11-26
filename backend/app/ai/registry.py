import inspect
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Set, Type
from pydantic import BaseModel, Field
from langchain_core.tools import BaseTool, StructuredTool
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User

logger = logging.getLogger(__name__)


@dataclass
class CRMToolDefinition:
    name: str
    description: str
    args_schema: Type[BaseModel]
    allowed_roles: Set[str]  # e.g., {"admin", "sales_manager", "sales_agent"}
    is_mutating: bool  # True requires Human-in-the-Loop staging
    handler: Callable


class CRMToolRegistry:
    MANAGEMENT_AWARENESS_TOOLS: Set[str] = {"get_manager_kpis", "get_unassigned_leads"}

    def __init__(self) -> None:
        self._tools: Dict[str, CRMToolDefinition] = {}
        self._audit_logs: List[Dict[str, Any]] = []

    @staticmethod
    def is_role_allowed(tool_def: CRMToolDefinition, role: str) -> bool:
        return role in tool_def.allowed_roles or "all" in tool_def.allowed_roles

    def register(self, tool_def: CRMToolDefinition) -> None:
        """Register a CRM tool definition."""
        self._tools[tool_def.name] = tool_def

    def get_tool(self, name: str) -> Optional[CRMToolDefinition]:
        """Get a tool definition by name."""
        return self._tools.get(name)

    def log_audit_event(self, entry: Dict[str, Any]) -> None:
        """Record an in-memory audit log entry, keeping the latest 200 events."""
        self._audit_logs.append(entry)
        if len(self._audit_logs) > 200:
            self._audit_logs = self._audit_logs[-200:]

    def get_audit_logs(
        self, limit: int = 20, tool_filter: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """Retrieve latest audit logs, newest first, with optional tool filter."""
        filtered = self._audit_logs
        if tool_filter and tool_filter.strip():
            tf = tool_filter.strip().lower()
            filtered = [log for log in filtered if tf in log.get("tool", "").lower()]
        max_items = min(max(1, limit), 50)
        return list(reversed(filtered))[:max_items]

    def get_tools_for_role(self, role: str) -> List[CRMToolDefinition]:
        """Return all tool definitions permitted for a specific user role."""
        return [
            tool
            for tool in self._tools.values()
            if self.is_role_allowed(tool, role)
        ]

    def build_langchain_tools(
        self,
        role: str,
        db: AsyncSession,
        current_user: User,
        state_audit_logs: Optional[List[Dict[str, Any]]] = None,
        include_management_schemas: bool = False,
    ) -> List[BaseTool]:
        """
        Build and return executable LangChain StructuredTools bound to the current
        request session and user, wrapped with FR-017 audit logging interceptors.
        """
        selected_defs = self.get_tools_for_role(role)
        if include_management_schemas:
            seen = {t.name for t in selected_defs}
            for name in sorted(self.MANAGEMENT_AWARENESS_TOOLS):
                tool_def = self._tools.get(name)
                if tool_def and name not in seen:
                    selected_defs.append(tool_def)
                    seen.add(name)

        return [
            self._create_structured_tool(tool_def, db, current_user, role, state_audit_logs)
            for tool_def in selected_defs
        ]

    def _create_structured_tool(
        self,
        tool_def: CRMToolDefinition,
        db: AsyncSession,
        current_user: User,
        role: str,
        state_audit_logs: Optional[List[Dict[str, Any]]],
    ) -> BaseTool:
        handler = tool_def.handler

        async def run_tool(**kwargs: Any) -> Any:
            timestamp = datetime.now(timezone.utc).isoformat()
            log_entry: Dict[str, Any] = {
                "tool": tool_def.name,
                "user_id": str(current_user.id),
                "role": role,
                "timestamp": timestamp,
                "params": kwargs,
                "status": "invoking",
            }

            logger.info(
                "FR-017 Audit: User %s (%s) executing tool %s",
                current_user.id,
                role,
                tool_def.name,
            )

            # Defense-in-depth RBAC guard inside tool execution before any DB query runs
            effective_role = (
                current_user.role.value
                if hasattr(current_user.role, "value")
                else str(current_user.role)
            )
            if not self.is_role_allowed(tool_def, effective_role):
                required_role = "admin" if tool_def.allowed_roles == {"admin"} else "sales_manager"
                log_entry["status"] = "denied"
                if state_audit_logs is not None:
                    state_audit_logs.append(log_entry)
                self.log_audit_event(dict(log_entry))
                return {
                    "error": f"دسترسی به ابزار {tool_def.name} برای نقش {effective_role} مجاز نیست.",
                    "access_restricted": True,
                    "required_role": required_role,
                    "current_role": effective_role,
                }

            try:
                sig = inspect.signature(handler)
                call_kwargs = dict(kwargs)
                if "db" in sig.parameters:
                    call_kwargs["db"] = db
                if "current_user" in sig.parameters:
                    call_kwargs["current_user"] = current_user
                if "user_id" in sig.parameters and "user_id" not in kwargs:
                    call_kwargs["user_id"] = str(current_user.id)

                if inspect.iscoroutinefunction(handler):
                    result = await handler(**call_kwargs)
                else:
                    result = handler(**call_kwargs)

                log_entry["status"] = "success"
                if state_audit_logs is not None:
                    state_audit_logs.append(log_entry)
                self.log_audit_event(dict(log_entry))
                return result
            except Exception as ex:
                log_entry["status"] = "error"
                log_entry["error"] = str(ex)
                if state_audit_logs is not None:
                    state_audit_logs.append(log_entry)
                self.log_audit_event(dict(log_entry))
                logger.error("Error executing tool %s: %s", tool_def.name, ex)
                return {"status": "error", "message": f"خطا در اجرای ابزار {tool_def.name}: {str(ex)}"}

        return StructuredTool.from_function(
            name=tool_def.name,
            description=tool_def.description,
            args_schema=tool_def.args_schema,
            coroutine=run_tool,
        )


# Global tool registry singleton
crm_tool_registry = CRMToolRegistry()


# -------------------------------------------------------------------------
# T066: Admin-only Tool Audit Logs Query Tool (US2, FR-017)
# -------------------------------------------------------------------------

class GetToolAuditLogsInput(BaseModel):
    limit: Optional[int] = Field(
        default=20,
        description="حداکثر تعداد لاگ‌های ممیزی ابزارها برای بازگشت (حداکثر ۵۰)",
    )
    tool_filter: Optional[str] = Field(
        default=None,
        description="فیلتر اختیاری بر اساس نام ابزار",
    )


async def get_tool_audit_logs(
    limit: Optional[int] = 20,
    tool_filter: Optional[str] = None,
    current_user: Optional[User] = None,
) -> Dict[str, Any]:
    """
    Admin-only tool: Returns audit logs of all AI tool executions across users and sessions.
    """
    if current_user is None:
        return {"error": "کاربر احراز هویت نشده است.", "logs": [], "total_count": 0}

    user_role_str = (
        current_user.role.value
        if hasattr(current_user.role, "value")
        else str(current_user.role)
    )
    if user_role_str != "admin":
        return {
            "error": "دسترسی به لاگ‌های ممیزی سیستم منحصراً ویژه مدیر ارشد (ادمین) است.",
            "required_role": "admin",
            "current_role": user_role_str,
            "logs": [],
            "total_count": 0,
        }

    logs = crm_tool_registry.get_audit_logs(limit=limit or 20, tool_filter=tool_filter)
    return {
        "status": "success",
        "total_count": len(logs),
        "logs": logs,
    }


crm_tool_registry.register(
    CRMToolDefinition(
        name="get_tool_audit_logs",
        description="گزارش و بازرسی لاگ‌های ممیزی اجرای ابزارهای هوش مصنوعی سیستم. دسترسی منحصراً ویژه ادمین (مدیر ارشد).",
        args_schema=GetToolAuditLogsInput,
        allowed_roles={"admin"},
        is_mutating=False,
        handler=get_tool_audit_logs,
    )
)
