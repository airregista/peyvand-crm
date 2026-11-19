"""LangGraph agent (constitution Principle V). Without an API key the graph
still runs: narrate falls back to the keyword matcher's text (offline/dev safe).

shortcut: single-tool-per-turn routing, no multi-turn ReAct loop — upgrade when
the assistant gains follow-up questions or multi-step tool chains."""
import logging

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from typing_extensions import TypedDict

from app.ai.agent import CrmAiAgent, _resolve_provider

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "تو دستیار فروش CRM پیوند هستی. فقط فارسی پاسخ بده. "
    "اگر کاربر درباره سرنخ‌ها، آمار فروش یا ایجاد تسک می‌پرسد، داده‌های ابزار را خلاصه و دقیق گزارش کن. "
    "داده‌ای خارج از ابزارها از خودت نساز."
)


class AgentState(TypedDict, total=False):
    message: str
    user: object          # request-scoped User; never serialized
    db: object            # request-scoped AsyncSession; never serialized
    tool_name: str | None
    tool_payload: dict
    widget: str | None
    data: dict | None
    fallback_text: str
    text: str


def _llm(provider: str, api_key: str):
    if provider == "gemini":
        return ChatGoogleGenerativeAI(model="gemini-2.0-flash", google_api_key=api_key)
    return ChatOpenAI(model="gpt-4o-mini", api_key=api_key, timeout=30)


def route_node(state: AgentState) -> AgentState:
    """Keyword matcher as intent router (zero LLM cost)."""
    agent = CrmAiAgent(state["db"], state["user"])
    tool_name = agent.detect_intent(state["message"])
    return {
        "tool_name": tool_name,
        "fallback_text": agent.fallback_text(message=state["message"], tool_name=tool_name),
    }


async def tool_node(state: AgentState) -> AgentState:
    """Runs the role-scoped tool; records payload + widget/data for the drawer."""
    agent = CrmAiAgent(state["db"], state["user"])
    out = await agent.execute_tool(state["tool_name"], state["message"])
    return {"tool_payload": out["payload"], "widget": out["widget"], "data": out["data"]}


async def narrate_node(state: AgentState) -> AgentState:
    """LLM narrates tool output; matcher's fallback text if LLM absent/fails.

    Plain-chat turns (tool_name None, no payload) narrate the message alone."""
    resolved = _resolve_provider()
    if resolved is None:
        return {"text": state["fallback_text"]}
    name, key = resolved
    tool_context = state.get("tool_payload")
    content = state["message"] if not tool_context else (
        f"{state['message']}\n\n[داده ابزار — فقط برای پاسخ استفاده شود]: {tool_context}"
    )
    try:
        llm = _llm(name, key)
        response = await llm.ainvoke([
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=content),
        ])
        return {"text": response.text()}
    except Exception as exc:
        logger.warning("LLM narration failed: %s", exc)
        return {"text": state["fallback_text"]}


_builder = StateGraph(AgentState)
_builder.add_node("route", route_node)
_builder.add_node("tools", tool_node)
_builder.add_node("narrate", narrate_node)
_builder.set_entry_point("route")
_builder.add_conditional_edges(
    "route",
    lambda s: "tools" if s["tool_name"] is not None else "narrate",
)
_builder.add_edge("tools", "narrate")
_builder.add_edge("narrate", END)

crm_graph = _builder.compile()
