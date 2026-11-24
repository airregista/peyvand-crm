import inspect
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Set, Type
from pydantic import BaseModel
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
    def __init__(self) -> None:
        self._tools: Dict[str, CRMToolDefinition] = {}

    def register(self, tool_def: CRMToolDefinition) -> None:
        """Register a CRM tool definition."""
        self._tools[tool_def.name] = tool_def

    def get_tool(self, name: str) -> Optional[CRMToolDefinition]:
        """Get a tool definition by name."""
        return self._tools.get(name)

    def get_tools_for_role(self, role: str) -> List[CRMToolDefinition]:
        """Return all tool definitions permitted for a specific user role."""
        return [
            tool
            for tool in self._tools.values()
            if role in tool.allowed_roles or "all" in tool.allowed_roles
        ]

    def build_langchain_tools(
        self,
        role: str,
        db: AsyncSession,
        current_user: User,
        state_audit_logs: Optional[List[Dict[str, Any]]] = None,
    ) -> List[BaseTool]:
        """
        Build and return executable LangChain StructuredTools bound to the current
        request session and user, wrapped with FR-017 audit logging interceptors.
        """
        permitted_defs = self.get_tools_for_role(role)
        langchain_tools: List[BaseTool] = []

        for tool_def in permitted_defs:
            langchain_tools.append(self._create_structured_tool(tool_def, db, current_user, role, state_audit_logs))

        return langchain_tools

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
                return result
            except Exception as ex:
                log_entry["status"] = "error"
                log_entry["error"] = str(ex)
                if state_audit_logs is not None:
                    state_audit_logs.append(log_entry)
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
