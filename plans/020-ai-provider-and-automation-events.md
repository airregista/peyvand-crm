# Plan 020: Automation events end-to-end + real LLM behind the AI contract + seeded-phone constants

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3 (direction D2 + D4 — bootcamp scoring criteria)
- **Effort**: M (LangGraph graph + four new pip deps)
- **Risk**: MED (langchain/langgraph dependency install; events are low-risk)
- **Depends on**: plan 003 (trigger-name alignment) MUST land first — this plan extends its enum
- **Category**: direction
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Two flagship bootcamp-bonus features are shells: (1) the automation engine is generic but fires on only 3 events — `customer.created` (which the UI advertises, post-plan-003 removed) and activity events don't exist, so most of the automation builder's visible surface is inert; (2) the "AI assistant" is a 40-line keyword matcher (`any(w in msg_lower)`) wearing a real feature's clothes — the UI even claims "LangGraph + Generative UI" (`ai-assistant-drawer.tsx:121`) while no LLM library exists in requirements. Everything AROUND the AI (drawer, widgets, 3 role-scoped tools, endpoint, config keys) is done — the provider swap is the only missing piece. The bootcamp requirements explicitly score "استفاده از LLM در بخش‌های مختلف CRM" (§۷۰-۷۷) and automation as attractive bonus features.

## Current state

- Engine contract — `backend/app/services/automation_service.py:16-31`: `execute_event(event_trigger, entity_data)` matches rules by exact string equality on `event_trigger`; recursion depth guard at `:19-21`; error boundary `:90-92`.
- Fire sites: `lead_service.py:188` (`on_lead_created`), `deal_service.py:222,268,310` (`on_deal_created`, `on_deal_stage_changed` ×2).
- `customer_service.py` — `create_customer` (~:104-160) does NOT fire any event. Activity completion (PATCH `api/activities.py` toggle done) does not either.
- AI agent — `backend/app/ai/agent.py:14-52`: three `any(w in msg_lower ...)` intent branches → `search_leads_tool` / `get_kpi_tool` / `create_task_tool` → `{text, widget, data}` dict contract. `api/ai_agent.py:24-36` exposes `/ai/chat` with `get_current_user`. `tools.py` already role-scopes (search: agent sees own leads; KPI gated per plan 008).
- Config — `backend/app/core/config.py:26-27`: `GEMINI_API_KEY`, `OPENAI_API_KEY` defined, read by ZERO code. `.env.example:29-30` documents a `LLM_PROVIDER` switch that doesn't exist (plan DX-02/DOCS-04 flag it dead — this plan MAKES it true).
- Frontend — `components/assistant/ai-assistant-drawer.tsx:61-73` renders `{text, widget, data}`; `components/generative-ui/widgets.tsx` implements LEAD_CARD / PIPELINE_METRIC / APPROVAL_ACTION. Label at `:121` claims LangGraph.
- httpx is already in requirements; this plan ADDS the AI stack deps (constitution Principle V mandates LangChain + LangGraph — user decision 2026-11-19): `langchain-core`, `langgraph`, `langchain-openai`, `langchain-google-genai` to `backend/requirements.txt`.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_automation_events.py tests/test_ai_agent.py -q` | pass |
| Frontend gates | `cd frontend && npm run typecheck && npm run lint` | exit 0 |
| Manual AI smoke | dev server + drawer conversation | LLM answers; widget renders |

## Scope

**In scope**:
- `backend/app/services/automation_service.py` — extend `AUTOMATION_EVENTS` (plan 003's constant)
- `backend/app/services/customer_service.py` — fire `on_customer_created`
- `backend/app/api/activities.py` — fire `on_activity_completed` (and `on_activity_created` if create exists — check the router)
- `backend/app/schemas/automation.py` — extend `ALLOWED_AUTOMATION_EVENTS`
- `frontend/src/app/(dashboard)/automations/page.tsx` — re-add the customer option (plan 003 removed it) + activity option
- `backend/app/ai/agent.py` — refactor: expose `detect_intent` / `execute_tool` / `fallback_text` on `CrmAiAgent`; `process_message` delegates to the graph
- `backend/app/ai/graph.py` (create) — LangGraph `StateGraph` (route → tools → narrate) per constitution Principle V (user decision 2026-11-19: LangGraph, not raw REST)
- `backend/requirements.txt` — add `langchain-core`, `langgraph`, `langchain-openai`, `langchain-google-genai`
- `backend/app/core/config.py` — real `LLM_PROVIDER` handling
- `frontend/src/components/assistant/ai-assistant-drawer.tsx:121` — truthful label
- `backend/tests/test_automation_events.py`, `backend/tests/test_ai_agent.py` (create)

**Out of scope** (do NOT touch):
- Generative UI widget contracts (LEAD_CARD etc. stay as-is — the LLM must emit the SAME widget names or plain text)
- Implementing `create_task`/`notify_manager` automation actions (separate follow-up; not requested here)
- Streaming responses (single-shot JSON in/out for v1)
- Any change to tool functions' RBAC (plan 008 owns that)

## Git workflow

No git repo. If git exists: branch `advisor/020-ai-and-events`, commits per unit.

## Steps

### Step 1: Fire customer + activity events

1. In `customer_service.py` `create_customer`, after the customer commit+refresh (find the exact point — after `await self.db.commit()` near :155):

```python
        # Fire automation event (pattern: lead_service.py:188)
        try:
            from app.services.automation_service import AutomationEngine
            await AutomationEngine(self.db).execute_event(
                "on_customer_created",
                {"id": str(customer.id), "name": customer.name, "phone": customer.phone, "email": customer.email or ""},
            )
        except Exception:
            import logging
            logging.getLogger(__name__).exception("automation event on_customer_created failed")
```

(Match the plan-009 boundary style; if 009's `_fire_deal_event` helper pattern exists, mirror its shape.)

2. In `api/activities.py`: find the create handler and the done-toggle PATCH. After each successful commit, fire `on_activity_created` / `on_activity_completed` with `{"id", "title", "type", "is_done", "customer_id"}`. Use the same guarded pattern.

**Verify**: pytest green; manual: create a rule (via API or UI) `on_customer_created` → create a customer → `execution_count` increments / action enqueues (sandbox logs show it).

### Step 2: Extend the allowed-events enum (backend + UI)

1. `automation_service.py`: add `"on_customer_created"`, `"on_activity_created"`, `"on_activity_completed"` to `AUTOMATION_EVENTS` (plan 003's constant).
2. `schemas/automation.py`: mirror in `ALLOWED_AUTOMATION_EVENTS` (plan 003's validator list — keep the two lists in sync or import one from the other; prefer schemas importing from services IF no import cycle results — test it; otherwise duplicate with the cross-check test from plan 003 guarding drift).
3. `automations/page.tsx`: re-add `<option value="on_customer_created">مشتری جدید ثبت شد</option>` and add `<option value="on_activity_completed">فعالیت انجام شد</option>` (labels in Persian, matching existing option style at :260-262).

**Verify**: typecheck + lint; plan 003's cross-check test (`test_all_allowed_events_have_fire_sites`) — EXTEND its file-reading list to include `customer_service.py` and `activities.py` so the new events are covered by the drift guard.

### Step 3: LangGraph agent behind the contract

> Constitution Principle V mandates LangChain + LangGraph — user decision 2026-11-19 chose LangGraph over a raw-REST provider. Design: the existing keyword matcher stays as the **route** node (zero LLM cost), tools run in the **tools** node, the LLM narrates in the **narrate** node. The `{text, widget, data}` dict contract is UNCHANGED — the drawer needs zero changes.

1. `backend/requirements.txt` — append `langchain-core`, `langgraph`, `langchain-openai`, `langchain-google-genai` (pin to what `pip install` resolves at execution time; verify imports after install).

2. `backend/app/ai/graph.py` (create):

```python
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
    return {
        "tool_name": agent.detect_intent(state["message"]),
        "fallback_text": agent.fallback_text(state["message"]),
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
```

   Executor notes (binding):
   - LangGraph passes db/user objects through `AgentState` untouched (request-scoped, never serialized) — do not add checkpointer/persistence; single-shot `ainvoke` per request.
   - If graph wiring errors persist after consulting the pinned `langgraph` docs, STOP per STOP conditions — the fallback path is the release-blocking contract, not the graph machinery.

3. In `agent.py`: refactor `CrmAiAgent` to expose `detect_intent(message) -> str | None`, `execute_tool(name, message) -> {"payload": dict, "widget": str | None, "data": dict | None}`, and `fallback_text(message) -> str` — extracted from the current keyword branches, logic unchanged. `process_message` becomes a thin adapter:

```python
        # Graph routes → tools → narrates; matcher provides intent + fallback
        out = await crm_graph.ainvoke({"message": message, "db": db, "user": user})
        return {"text": out["text"], "widget": out.get("widget"), "data": out.get("data")}
```

   (The adapter reads `widget`/`data` straight from graph output — `tool_node` (step 3.2) puts them into state; keep the drawer contract `{text, widget, data}` exact. For plain-chat turns widget/data are `None` — the drawer already handles that.)

4. `config.py`: add `LLM_PROVIDER: str | None = None` (values: `gemini` | `openai` | None). `_resolve_provider` (defined in `agent.py`, exported): explicit setting if a matching key exists; else `"gemini"` if `GEMINI_API_KEY` set; else `"openai"` if `OPENAI_API_KEY` set; else None.

**Verify**: `pip install` ok; `python -c "from app.ai.graph import crm_graph; print('graph ok')"` → graph ok. Without keys → drawer behaves exactly as today (matcher fallback). With a key in `.env` → real LLM narration (manual smoke only — do NOT put a key in tests).

### Step 4: Truthful UI label

`ai-assistant-drawer.tsx:121`: the "LangGraph + Generative UI" label — with the LangGraph graph shipped (step 3), the claim becomes TRUE. Keep the label as-is; no change needed.

**Verify**: grep for `LangGraph` in frontend → 1 match (the truthful label). If step 3 was STOPped (graph not shipped), change the label to `"دستیار هوشمند + Generative UI"` and make the grep 0 matches instead.

### Step 5: Tests

1. `backend/tests/test_automation_events.py` (DB-marked per plan 010 conventions):

```python
"""Customer/activity events fire (D4)."""
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db
```

Cases: seed an active rule on `on_customer_created` with a `send_sms` action → create customer via service → assert the rule's `execution_count` incremented (query it) and an ARQ job was attempted (monkeypatch `get_arq_pool`/`create_pool` to a recorder — if plan 018's shared pool landed, patch `app.core.arq_pool.get_arq_pool`; else patch `create_pool` in automation_service). Mirror one activity-toggle case.

2. `backend/tests/test_ai_agent.py`:

```python
"""AI agent contract: fallback matcher unchanged; LangGraph narration path returns contract dict."""
import uuid as uuid_mod
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import pytest

from app.ai.agent import CrmAiAgent
from app.models.user import User, UserRole


def _user():
    u = User(full_name="t", phone="09360000000", role=UserRole.SALES_MANAGER, is_active=True)
    u.id = uuid_mod.uuid4()
    return u


@pytest.mark.asyncio
async def test_contract_shape_fallback():
    agent = CrmAiAgent(AsyncMock(), _user())
    out = await agent.process_message("سلام")
    assert set(out.keys()) == {"text", "widget", "data"}


@pytest.mark.asyncio
async def test_graph_narration_used_when_provider_set():
    agent = CrmAiAgent(AsyncMock(), _user())
    with patch("app.ai.graph._llm") as mock_llm, \
         patch("app.ai.graph._resolve_provider", return_value=("gemini", "test-key")):
        mock_llm.return_value.ainvoke = AsyncMock(
            return_value=SimpleNamespace(text=lambda: "پاسخ مدل زبانی")
        )
        out = await agent.process_message("آمار فروش")
    assert out["text"] == "پاسخ مدل زبانی"
```

(Adapt patch targets to the actual `graph.py` structure — the goals: narration path produces the text, no network in tests, and no real key needed.)

**Verify**: both files pass; full suite green.

## Test plan

- Event-firing tests with recorder-patched pool (no real Redis needed).
- Contract-shape tests keep the drawer integration safe regardless of provider.
- Manual: drawer conversation with a real key (KPI question → narrated numbers; leads question → LEAD_CARD widget still renders).
- plan 003's drift-guard test extended to the new events.

## Done criteria

- [ ] `on_customer_created` + activity events fire with guarded boundaries
- [ ] Schema enum, engine constant, and UI options all include the new events (drift test green)
- [ ] `process_message` contract unchanged; LLM narration active when a key exists; matcher fallback otherwise
- [ ] LangGraph graph shipped (`app/ai/graph.py` importable; `crm_graph.ainvoke` used by `process_message`) — UI "LangGraph" label now truthful and kept
- [ ] pytest green; frontend gates green; `plans/README.md` row updated

## STOP conditions

- `get_kpi_tool`/`search_leads_tool` signatures changed by plan 008 beyond the audit description — adapt call sites; report if the widget contract can't hold.
- `pip install` of the AI stack fails or the four packages conflict with existing requirements (pydantic version clash is the likely one) — report the resolver output; do not force-install or downgrade other packages to make it fit.
- Graph wiring errors persist after consulting the pinned `langgraph` docs — keep the matcher-fallback path working, ship without the LLM narration, mark the graph TODO, report (the fallback path is the release-blocking contract, not the graph machinery). If shipped without the graph, also change the UI label per Step 4's fallback instruction.
- Activity router has no create/toggle handlers as described — report the actual shape.

## Maintenance notes

- Widget expansion (charts etc.) is the natural next AI increment — the contract supports new widget names without backend changes beyond the tool data.
- `create_task`/`notify_manager` automation actions remain unimplemented (UI options stay removed per plan 003) — implementing them is a small follow-up with clear value.
- Reviewers: confirm the system prompt does not leak internal schemas and the tool payload keys sent to the LLM contain no PII beyond what the tools already expose (same data, same audience).
