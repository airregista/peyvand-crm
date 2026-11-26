# Implementation Plan: Autonomous Role-Aware AI Assistant & Generative UI

**Branch**: `018-autonomous-role-ai-assistant` | **Date**: 2026-11-24 | **Spec**: [specs/018-autonomous-role-ai-assistant/spec.md](spec.md)

**Input**: Feature specification from `specs/018-autonomous-role-ai-assistant/spec.md`

## Summary

Complete overhaul and re-architecting of the Peyvand CRM AI Assistant subsystem (`app/ai`). The new architecture eliminates all static keyword matching (`detect_intent`), transitioning to a fully autonomous LangGraph ReAct multi-step agent powered by Google Gemini (`gemini-3.5-flash-lite`). It establishes strict 3-tier Role-Based Access Control (`sales_agent`, `sales_manager`, `admin`) at both the tool registry and data query levels, enforces Human-in-the-Loop confirmation cards before committing any data mutations, provides persistent multi-session chat memory in PostgreSQL (`ai_chat_sessions` and `ai_chat_messages`), delivers an accessible, collapsible reasoning trace accordion, and renders rich Generative UI widgets built strictly from shadcn/ui components (`@/components/ui/`) with zero plain HTML tags and zero emojis.

## Technical Context

**Language/Version**: Python 3.11+ (Backend), TypeScript / Node.js 20+ (Frontend)

**Primary Dependencies**:
- Backend: `fastapi`, `langchain`, `langgraph`, `langchain-google-genai`, `sqlalchemy[asyncio]`, `alembic`, `pydantic v2`
- Frontend: `next.js 14+ (App Router)`, `shadcn/ui` (Radix primitives), `tailwindcss`, `lucide-react`, `zustand`, `@tanstack/react-query`

**Storage**:
- Relational: PostgreSQL 16 (Primary store with asyncpg driver, tables: `ai_chat_sessions`, `ai_chat_messages`, `activities`, `deals`, `leads`, `users`)
- Cache/Queue: Redis (TTL-based rate limiting, OTP, async worker queue)

**Testing**:
- Backend: `pytest` (async pytest, hermetic mock harnesses for offline unit tests, live integration tests)
- Frontend: `npm run typecheck`, `npm run lint`

**Target Platform**: Web application (Responsive desktop workstations and mobile viewports)

**Project Type**: Full-stack web application (FastAPI backend + Next.js frontend)

**Performance Goals**:
- P95 agent response time under 5 seconds for compound multi-step reasoning turns
- Sliding context window maintaining fast token processing (<1000 tokens per prompt)

**Constraints**:
- Absolute prohibition of hardcoded keyword routing (`detect_intent`)
- 100% shadcn/ui components in Generative UI; zero plain/raw HTML elements (`<button>`, `<table>`, etc.)
- Zero emojis across the entire UI and AI narration; standard `lucide-react` icons only (Constitution v1.5.0)
- Human-in-the-Loop mandatory confirmation for all database mutations (FR-018)
- Maximum 10 ReAct loop iterations per turn

**Scale/Scope**:
- Multi-session concurrent conversations per user
- 13 distinct CRM domain tools across Activities, Leads, Deals, Customers, and Reporting

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Requirement | Assessment | Compliance Status |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All features specified and planned before coding | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created | **PASSED** |
| **II. Design System & Component Purity** | Zero raw HTML tags; zero emojis; mandatory shadcn/ui components; Vazirmatn font; RTL | All Generative UI widgets compose `@/components/ui/` primitives; zero emojis; Lucide icons | **PASSED** |
| **III. Backend Clean Architecture & Strict RBAC** | Strict 3-tier isolation (`admin`, `sales_manager`, `sales_agent`) | Dynamic tool registry filters tools by role; queries enforce row-level security (`assigned_to_id` for activities/leads, `owner_id` for deals/customers) | **PASSED** |
| **IV. Asynchronous Queueing** | Long operations offloaded to background workers | Title generation and heavy tasks handled asynchronously | **PASSED** |
| **V. Agentic AI & Generative UI** | LangGraph orchestration, interactive UI widgets | LangGraph ReAct agent with 10-turn cap, structured widget delivery | **PASSED** |
| **VI. Ponytail Simplicity** | Minimal working diff, no dead boilerplate, platform standard first | Native LangGraph tool calling, standard DB models, simple REST endpoints | **PASSED** |

## Project Structure

### Documentation (this feature)

```text
specs/018-autonomous-role-ai-assistant/
├── spec.md              # Feature specification & user requirements
├── plan.md              # Implementation plan (this file)
├── research.md          # Technical research & architectural decisions
├── data-model.md        # Database schema, state models & lifecycle
├── quickstart.md        # Verification and end-to-end testing guide
├── contracts/           # API and Generative UI contracts
│   ├── api-contracts.md
│   └── generative-ui-contracts.md
├── checklists/
│   └── requirements.md  # Spec quality checklist (16/16 verified)
└── tasks.md             # Implementation tasks (/speckit-tasks output)
```

### Source Code (repository layout)

```text
backend/
├── alembic/versions/
│   └── 0006_ai_chat_sessions.py             # Migration for ai_chat_sessions and ai_chat_messages
├── app/
│   ├── ai/
│   │   ├── __init__.py
│   │   ├── agent.py                         # Autonomous agent facade & session orchestration
│   │   ├── graph.py                         # LangGraph ReAct state machine with tool execution
│   │   ├── state.py                         # AgentSessionState TypedDict
│   │   ├── registry.py                      # Dynamic role-scoped CRMToolRegistry
│   │   └── tools/                           # Granular domain tools
│   │       ├── __init__.py
│   │       ├── activities.py                # list_my_activities, stage_activity, complete_activity
│   │       ├── leads.py                     # search_leads, stage_lead_convert, create_lead
│   │       ├── deals.py                     # get_pipeline_summary, list_deals, stage_deal_update
│   │       ├── customers.py                 # search_customers, get_customer_dossier
│   │       └── kpis.py                      # get_manager_kpis, get_agent_personal_kpis
│   ├── api/
│   │   └── ai_agent.py                      # REST endpoints for /chat, /sessions, /confirm-action
│   ├── models/
│   │   └── ai_chat.py                       # AiChatSession & AiChatMessage SQLAlchemy models
│   └── schemas/
│       └── ai_chat.py                       # Pydantic v2 schemas for chat requests/responses
└── tests/
    └── test_ai_agent.py                     # Pytest suite for RBAC, ReAct, and zero keyword routing

frontend/
├── src/
│   ├── components/
│   │   ├── assistant/
│   │   │   ├── ai-assistant-drawer.tsx      # Main drawer with session switcher and quick prompts
│   │   │   ├── session-history-select.tsx   # Session switcher & + new chat trigger
│   │   │   └── reasoning-trace.tsx          # Collapsible accordion for ReAct chain-of-thought
│   │   └── generative-ui/
│   │       ├── widgets.tsx                  # Core widget exports
│   │       ├── task-widgets.tsx             # TASK_LIST_CARD, TASK_ACTION_CARD
│   │       ├── lead-widgets.tsx             # LEAD_CARD, LEAD_BATCH_CARD
│   │       ├── metric-widgets.tsx           # PIPELINE_METRIC, DEAL_PIPELINE_CARD
│   │       ├── customer-widgets.tsx         # CUSTOMER_SUMMARY_CARD, RECOMMENDATION_CARD
│   │       └── security-widgets.tsx         # ACCESS_RESTRICTED_CARD
│   └── lib/
│       └── ai-api.ts                        # Client API bindings for /ai/chat, /ai/sessions, /ai/confirm-action
```

**Structure Decision**: Web application layout adhering to the existing `backend/` (FastAPI) and `frontend/` (Next.js) directories, cleanly separating backend domain tools and frontend shadcn Generative UI widgets.

## Complexity Tracking

> **Constitution compliance verified with 0 unjustified violations.**

| Component / Pattern | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| LangGraph ReAct Loop | Multi-step reasoning and dynamic tool execution | Single-step zero-shot router cannot handle compound analytical queries or parameter validation |
| Dedicated Chat Tables (`ai_chat_sessions`) | Persistent multi-session memory across reloads | In-memory or local-storage state loses history on device/browser change and cannot be audited |
| Action Staging & Confirmation Endpoint | Human-in-the-Loop safety (FR-018) | Uncontrolled direct model writes cause data errors and violate user trust |
