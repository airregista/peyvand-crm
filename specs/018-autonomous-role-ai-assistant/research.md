# Research & Technical Decisions: Autonomous Role-Aware AI Assistant

**Branch**: `018-autonomous-role-ai-assistant` | **Feature Directory**: `specs/018-autonomous-role-ai-assistant`

## 1. Architectural Decisions & Research Findings

### Decision 1: LangGraph ReAct Agent with Native Tool Calling (Zero Keyword Routing)
- **Decision**: Replace `detect_intent` keyword matcher in `backend/app/ai/agent.py` entirely with a native LangGraph ReAct workflow using `ChatGoogleGenerativeAI(model="gemini-3.5-flash-lite")` with tool binding (`llm.bind_tools(...)`).
- **Rationale**:
  - The previous architecture failed because Persian word matching routed any sentence containing "تسک" directly to task creation, bypassing reading/querying.
  - Gemini 3.5 Flash Lite supports native tool-calling, multi-step tool execution, and Persian parameter extraction.
  - LangGraph provides explicit control over the state graph, node transitions, conditional tool execution, recursion depth limit (10 iterations), and state persistence.
- **Alternatives Considered**:
  - *Regex/Fuzzy Keyword Matching*: Rejected because natural human language ("تسک‌های این ماهم رو نشون بده" vs "یک تسک برای فردا بگذار") cannot be reliably separated by keywords alone.
  - *Custom Zero-Shot Router Prompt*: Redundant when native tool calling with LangGraph tool definitions accomplishes both intent classification and parameter extraction in one step.

### Decision 2: Strict 3-Tier RBAC & Data Isolation at the Tool Registry & Data Layer
- **Decision**:
  - Implement a dynamic tool registry (`CRMToolRegistry`) that returns only the subset of tools authorized for the user's role (`sales_agent`, `sales_manager`, `admin`).
  - At the tool execution layer, enforce Row-Level Security (RLS) in SQLAlchemy queries (`assigned_to_id == current_user.id` for `sales_agent`).
  - Return `ACCESS_RESTRICTED_CARD` Generative UI widget if an agent asks for company-wide revenue, peer performance, or management analytics.
- **Rationale**:
  - Enforces Project Constitution Principle III.
  - Passing only role-authorized tools to the LLM drastically reduces hallucinations and prevents model attempts to execute admin/manager functions.
  - Backend validation ensures that even if a prompt injection attempts to forge a manager role, cryptographically verified JWT identity limits the query filter.
- **Alternatives Considered**:
  - *Single toolset for all roles with in-prompt role instructions*: Rejected because LLMs can be tricked via prompt injection into ignoring system instructions. Tools must be gated at the API schema and execution level.

### Decision 3: Human-in-the-Loop Confirmation for Data Mutations (FR-018)
- **Decision**:
  - Mutating operations (`create_activity`, `update_deal_stage`, `convert_lead_to_customer`) are staged by the tool without immediately committing to the database.
  - The tool returns a staged action payload with `widget="TASK_ACTION_CARD"`, `widget="LEAD_CONVERT_CARD"`, or `widget="CONFIRM_MUTATION"`.
  - The frontend Generative UI renders an interactive card with a "تایید و ثبت" button.
  - Upon user click, the frontend calls a dedicated confirmation endpoint (`POST /api/v1/ai/confirm-action`) with the staged action token/payload, which verifies permissions and commits the change.
- **Rationale**:
  - Satisfies Clarification Q1 (Option C). Prevents accidental data corruption or rogue LLM tool calls.
  - Users have full transparency and control over what is written to their CRM database.
- **Alternatives Considered**:
  - *Direct LLM write without confirmation*: Rejected by user in clarification session due to hallucination risks.

### Decision 4: Persistent Multi-Session Memory & Database Schema
- **Decision**:
  - Create two dedicated PostgreSQL tables: `ai_chat_sessions` and `ai_chat_messages` via Alembic migration `0006_ai_chat_sessions.py`.
  - Provide RESTful session CRUD endpoints under `/api/v1/ai/sessions`.
  - Provide asynchronous Persian auto-titling for new sessions using a lightweight 2-4 word prompt after the first conversational turn.
  - Sliding context window: Load the last 10 messages for prompt execution, with a condensed rolling summary of older turns injected into the system prompt.
- **Rationale**:
  - Satisfies Clarification Q4 (Option A) and Q5 (Option A).
  - Eliminates in-memory session loss upon browser reload.
  - Keeps LLM latency fast (<5s) and token consumption minimal regardless of chat thread length.
- **Alternatives Considered**:
  - *Redis-only session storage*: Rejected because chat history needs relational linkage to users, long-term searchability, and durable retention across Redis restarts.

### Decision 5: Accessible Reasoning Trace (Reasoning / Chain-of-Thought)
- **Decision**:
  - Extract the intermediate tool call reasoning, thoughts, and plan steps during the LangGraph execution cycle.
  - Store the reasoning trace in `ai_chat_messages.reasoning_trace` and return it in `ChatResponse.reasoning`.
  - In the frontend, render an accessible shadcn `Collapsible` / `Accordion` component titled "فرآیند استدلال و تصمیم‌گیری" that is collapsed by default above the assistant response.
- **Rationale**:
  - Satisfies Clarification Q2 (Option A).
  - Increases trust and explainability for enterprise CRM users without cluttering the main reading view.
- **Alternatives Considered**:
  - *Displaying thoughts inline in message text*: Clutters the chat interface.
  - *Modal popup*: Interrupts user reading flow. Collapsible accordion inside the timeline is standard shadcn pattern.

### Decision 6: Zero Emojis & Standardized Shadcn/Lucide Icons (Constitution v1.5.0)
- **Decision**:
  - Zero emojis in all AI assistant responses, reasoning traces, and Generative UI widgets.
  - Use `lucide-react` icons exclusively (`Calendar`, `CheckCircle2`, `AlertCircle`, `User`, `TrendingUp`, `Sparkles`, `Clock`, etc.).
  - Install any missing shadcn components via CLI (`npx shadcn@latest add ...`).
- **Rationale**:
  - Strict compliance with Constitution Principle II and Principle V as ratified in v1.5.0. Professional enterprise CRM aesthetic.
