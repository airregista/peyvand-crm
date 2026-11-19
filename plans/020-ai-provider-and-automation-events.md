# Plan 020: Automation events end-to-end + real LLM behind the AI contract + seeded-phone constants

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3 (direction D2 + D4 — bootcamp scoring criteria)
- **Effort**: M (LLM part grows with provider choice)
- **Risk**: MED (new external dependency for the LLM; events are low-risk)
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
- httpx is already in requirements (async HTTP client — no new dependency needed for a REST-based LLM call).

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
- `backend/app/ai/agent.py` — LLM provider behind the existing `process_message` contract, keyword matcher as fallback
- `backend/app/ai/provider.py` (create) — Gemini/OpenAI REST client (httpx; no SDK dependency)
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

### Step 3: LLM provider behind the contract

1. `backend/app/ai/provider.py` (create):

```python
"""LLM provider — Gemini/OpenAI via plain REST (httpx already in requirements).
Falls back to the keyword matcher when no key is set (offline/dev safe)."""
import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "تو دستیار فروش CRM پیوند هستی. فقط فارسی پاسخ بده. "
    "اگر کاربر درباره سرنخ‌ها، آمار فروش یا ایجاد تسک می‌پرسد، داده‌های ابزار را خلاصه و دقیق گزارش کن. "
    "داده‌ای خارج از ابزارها از خودت نساز."
)


async def call_llm(message: str, tool_results: dict | None, provider: str, api_key: str) -> str | None:
    """One-shot completion. Returns text or None on failure (caller falls back)."""
    try:
        user_content = message if not tool_results else (
            f"{message}\n\n[داده ابزار — فقط برای پاسخ استفاده شود]: {tool_results}"
        )
        if provider == "gemini":
            async with httpx.AsyncClient(timeout=30) as client:
                r = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
                    headers={"x-goog-api-key": api_key},
                    json={
                        "system_instruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                        "contents": [{"role": "user", "parts": [{"text": user_content}]}],
                    },
                )
                r.raise_for_status()
                return r.json()["candidates"][0]["content"]["parts"][0]["text"]
        if provider == "openai":
            async with httpx.AsyncClient(timeout=30) as client:
                r = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [
                            {"role": "system", "content": SYSTEM_PROMPT},
                            {"role": "user", "content": user_content},
                        ],
                    },
                )
                r.raise_for_status()
                return r.json()["choices"][0]["message"]["content"]
    except Exception as exc:
        logger.warning("LLM call failed (%s): %s", provider, exc)
        return None
    return None
```

Endpoint shapes (Gemini `generateContent`, OpenAI `chat/completions`) are the providers' public documented APIs — verify against current docs if a call fails; keep the None-fallback contract sacred.

2. In `agent.py`, restructure `process_message`: intent detection (existing keyword logic — keep it as the ROUTER, it decides which TOOL to call), then:

```python
        # LLM narrates tool output when configured; keyword matcher is the fallback text
        provider = _resolve_provider()   # from settings: LLM_PROVIDER explicit, else first set key
        if provider:
            llm_text = await call_llm(message, tool_payload, provider_name, api_key)
            text = llm_text or fallback_text
        else:
            text = fallback_text
        return {"text": text, "widget": widget, "data": data}
```

The `{text, widget, data}` contract is UNCHANGED — the drawer needs zero changes.

3. `config.py`: add `LLM_PROVIDER: str | None = None` (values: `gemini` | `openai` | None). `_resolve_provider`: explicit setting if a matching key exists; else `"gemini"` if `GEMINI_API_KEY` set; else `"openai"` if `OPENAI_API_KEY` set; else None.

**Verify**: without keys → drawer behaves exactly as today (matcher). With a key set in `.env` → real LLM narration (manual smoke only — do NOT put a key in tests).

### Step 4: Truthful UI label

`ai-assistant-drawer.tsx:121`: change the "LangGraph + Generative UI" label to `"دستیار هوشمند + Generative UI"` (or `"LLM-powered"` — truthful either way; Persian matches the UI language).

**Verify**: grep for `LangGraph` in frontend → 0 matches.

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
"""AI agent contract: fallback matcher unchanged; provider path returns contract dict."""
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
async def test_llm_text_used_when_provider_set():
    agent = CrmAiAgent(AsyncMock(), _user())
    with patch("app.ai.agent.call_llm", new=AsyncMock(return_value="پاسخ مدل زبانی")):
        out = await agent.process_message("آمار فروش")
    assert out["text"] == "پاسخ مدل زبانی"
```

(Adapt patch target to where `call_llm` is imported in agent.py — patch the agent module's name binding.)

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
- [ ] No "LangGraph" label in the UI
- [ ] pytest green; frontend gates green; `plans/README.md` row updated

## STOP conditions

- `get_kpi_tool`/`search_leads_tool` signatures changed by plan 008 beyond the audit description — adapt call sites; report if the widget contract can't hold.
- LLM REST shapes rejected repeatedly — keep the None-fallback, mark the provider call TODO-verify, report (the fallback path is the release-blocking contract, not the provider).
- Activity router has no create/toggle handlers as described — report the actual shape.

## Maintenance notes

- Widget expansion (charts etc.) is the natural next AI increment — the contract supports new widget names without backend changes beyond the tool data.
- `create_task`/`notify_manager` automation actions remain unimplemented (UI options stay removed per plan 003) — implementing them is a small follow-up with clear value.
- Reviewers: confirm the system prompt does not leak internal schemas and the tool payload keys sent to the LLM contain no PII beyond what the tools already expose (same data, same audience).
