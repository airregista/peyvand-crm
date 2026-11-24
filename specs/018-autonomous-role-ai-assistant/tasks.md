---
description: "Task list for Autonomous Role-Aware AI Assistant & Generative UI implementation"
---

# Tasks: Autonomous Role-Aware AI Assistant & Generative UI

**Input**: Design documents from `specs/018-autonomous-role-ai-assistant/` (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)

**Prerequisites**: `plan.md` (complete), `spec.md` (complete), `constitution.md` (v1.5.0 ratified)

**Tests**: Included and mandatory per user instruction ("همه چیز رو بعد از پیاده سازی باید تست کنی").

**Organization**: Tasks are grouped by foundational infrastructure and user stories to enable independent implementation and verification of each capability.

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no blocking dependencies)
- **[Story]**: Maps task to user stories from `spec.md` ([US1] to [US6])
- Includes exact file paths in all descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialization of modular tool directories, schemas, and UI widget foundations.

- [X] T001 Create backend modular tool package directory in `backend/app/ai/tools/__init__.py`
- [X] T002 [P] Create frontend Generative UI types definition in `frontend/src/components/generative-ui/types.ts` for all 9 widgets (including `DealPipelineCardProps`, `CustomerSummaryCardProps`, `RecommendationCardProps`)
- [X] T003 [P] Verify and install required shadcn/ui components (`card`, `badge`, `button`, `sheet`, `collapsible`, `table`, `dialog`, `scroll-area`, `accordion`) in `frontend/src/components/ui/`
- [X] T004 [P] Implement frontend AI client service in `frontend/src/lib/ai-api.ts` for `/chat`, `/sessions`, and `/confirm-action` endpoints

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database tables, Alembic migration, tool audit logging, and state management that MUST be complete before user stories begin.

**⚠️ CRITICAL**: All user stories depend on these models and base graph infrastructure.

- [X] T005 Create SQLAlchemy models `AiChatSession` (including `summary` column and composite index `ix_ai_chat_sessions_user_updated`) and `AiChatMessage` (including composite index `ix_ai_chat_messages_session_created`) in `backend/app/models/ai_chat.py` with foreign keys, cascading deletes, and UTC datetime defaults (F-12)
- [X] T006 Create Alembic migration script `backend/alembic/versions/0018_ai_chat_sessions.py` for `ai_chat_sessions` and `ai_chat_messages` tables with composite indexes (`ix_ai_chat_sessions_user_updated`, `ix_ai_chat_messages_session_created`) and `downgrade()` support, and apply it with `alembic upgrade head` (F-12)
- [X] T007 [P] Define Pydantic v2 schemas in `backend/app/schemas/ai_chat.py` with field aliases (`text`/`content`, `widget`/`widget_type`, `data`/`widget_payload`, `reasoning`/`reasoning_trace`) for session CRUD, chat requests, and Generative UI responses
- [X] T008 [P] Define `AgentSessionState` TypedDict with `Annotated[list[BaseMessage], add_messages]` reducer, `rolling_summary`, and `tool_audit_logs` in `backend/app/ai/state.py`
- [X] T009 Implement dynamic tool registry `CRMToolRegistry` with role-based filtering (`allowed_roles`) and tool execution audit logging interceptor (FR-017) in `backend/app/ai/registry.py`
- [X] T010 Implement action staging and confirmation endpoint `POST /api/v1/ai/confirm-action` in `backend/app/api/ai_agent.py` supporting `CREATE_ACTIVITY`, `COMPLETE_ACTIVITY`, `CONVERT_LEAD`, and `UPDATE_DEAL_STAGE`
- [X] T011 Refactor existing endpoint `POST /api/v1/ai/chat` in `backend/app/api/ai_agent.py` to accept optional `session_id` and return unified response schema

**Checkpoint**: Foundation ready - database tables created, audit logging interceptor in place, and tool registry structure operational.

---

## Phase 3: User Story 1 - Autonomous Intent Resolution & Task Operations (Priority: P1) 🎯 MVP

**Goal**: Complete elimination of keyword routing (`detect_intent`). Autonomous LLM tool calling that accurately distinguishes task queries from creation, returning `TASK_LIST_CARD` without writing data, and staging task creation into `TASK_ACTION_CARD` with Human-in-the-Loop confirmation.

**Independent Test**:
1. Send `"تسک های این ماه من رو نشون بده"` → Assistant queries existing activities, returns `TASK_LIST_CARD`, and creates 0 new rows in the database.
2. Send `"یک تسک برای فردا ساعت ۱۰ ثبت کن"` → Assistant stages parameters in `TASK_ACTION_CARD` without DB commit until user clicks "تایید و ثبت".

### Tests for User Story 1
- [X] T012 [P] [US1] Write test in `backend/tests/test_ai_agent.py` asserting prompt "تسک های این ماه من رو نشون بده" executes a read query and inserts 0 records, returning `TASK_LIST_CARD`

### Implementation for User Story 1
- [X] T013 [US1] Implement activity tools `list_my_activities`, `stage_create_activity`, and `stage_complete_activity` in `backend/app/ai/tools/activities.py` supporting timeframe filters (`today`, `this_week`, `this_month`, `overdue`) with row-level security
- [X] T014 [US1] Build LangGraph autonomous intent router and ReAct execution node in `backend/app/ai/graph.py` removing `detect_intent` and binding activity tools
- [X] T015 [US1] Implement `CrmAiAgent.process_message` in `backend/app/ai/agent.py` to invoke the autonomous graph and return structured widget payloads
- [X] T016 [US1] Build interactive `TaskListCard` and `TaskActionCard` in `frontend/src/components/generative-ui/task-widgets.tsx` using shadcn `Card`, `Badge`, and `Button` with Lucide icons (zero plain HTML, zero emojis, with "تایید و ثبت" button invoking `/api/v1/ai/confirm-action`)
- [X] T017 [US1] Connect `TaskListCard` and `TaskActionCard` into `frontend/src/components/assistant/ai-assistant-drawer.tsx`

**Checkpoint**: User Story 1 fully functional as MVP. Natural Persian queries for tasks no longer create dummy tasks.

---

## Phase 4: User Story 2 - Strict 3-Tier RBAC & Data Isolation (Priority: P1)

**Goal**: Dynamic 3-tier role enforcement (`sales_agent`, `sales_manager`, `admin`) at tool binding and query execution. Sales agents cannot view company financial totals or peer performance, receiving an `ACCESS_RESTRICTED_CARD`.

**Independent Test**:
1. Authenticate as `sales_agent`, ask `"مجموع درآمد فروش شرکت چقدر است؟"` → Denied with `ACCESS_RESTRICTED_CARD`.
2. Authenticate as `sales_manager`, ask same question → Returns `PIPELINE_METRIC` with company-wide revenue totals.

### Tests for User Story 2
- [X] T018 [P] [US2] Write tests in `backend/tests/test_ai_agent.py` asserting `sales_agent` querying company revenue returns `ACCESS_RESTRICTED_CARD` with `won_revenue is None`, while `sales_manager` receives financial metrics

### Implementation for User Story 2
- [X] T019 [P] [US2] Implement managerial financial tool `get_manager_kpis` and personal performance tool `get_agent_personal_kpis` in `backend/app/ai/tools/kpis.py` with strict role guards
- [X] T020 [US2] Register role-whitelisted KPI tools in `backend/app/ai/registry.py` ensuring `sales_agent` never receives manager-tier tools in their LangGraph tool schema, with prompt guard for `ACCESS_RESTRICTED_CARD`
- [X] T021 [P] [US2] Build `AccessRestrictedCard` in `frontend/src/components/generative-ui/security-widgets.tsx` using shadcn `Card`, `Badge variant="destructive"`, and `Lock`/`ShieldAlert` Lucide icons (zero emojis)
- [X] T022 [US2] Integrate `AccessRestrictedCard` into `frontend/src/components/generative-ui/widgets.tsx` and test permission denial handling in `frontend/src/components/assistant/ai-assistant-drawer.tsx`

**Checkpoint**: Role-based access control strictly enforced. Unauthorized prompts blocked with security cards.

---

## Phase 5: User Story 3 - Multi-Step Deliberate Reasoning & ReAct Problem Solving (Priority: P2)

**Goal**: Support compound multi-step reasoning cycles (up to 10 iterations) with intermediate thought steps captured in `reasoning_trace` and presented in an accessible, collapsed-by-default accordion component.

**Independent Test**:
1. Send a compound analytical prompt → Model traverses multiple ReAct loop cycles.
2. Click "فرآیند استدلال و تصمیم‌گیری" in the UI → Accordion smoothly expands revealing thought steps.

### Tests for User Story 3
- [X] T023 [P] [US3] Write test in `backend/tests/test_ai_agent.py` verifying multi-step ReAct loop traverses discovery + reasoning steps with a 10-iteration ceiling and populates `reasoning_trace`

### Implementation for User Story 3
- [X] T024 [US3] Implement multi-step tool-calling ReAct loop and loop counter in `backend/app/ai/graph.py` enforcing `iteration_count <= 10` and capturing intermediate thought steps
- [X] T025 [P] [US3] Build `ReasoningTrace` component in `frontend/src/components/assistant/reasoning-trace.tsx` using shadcn `Collapsible` / `Accordion` (collapsed by default, zero emojis, Lucide `BrainCircuit` / `Sparkles`)
- [X] T026 [US3] Integrate `ReasoningTrace` into `frontend/src/components/assistant/ai-assistant-drawer.tsx` to display collapsible thought steps above each assistant response

**Checkpoint**: Chain-of-thought visible in UI. Complex analytical prompts executed accurately without infinite loops.

---

## Phase 6: User Story 4 - Persistent Session Memory & Multi-Session Management (Priority: P2)

**Goal**: Persistent conversation threads in PostgreSQL (`ai_chat_sessions`), RESTful session switching, async Persian 2-4 word auto-titling, and sliding context window (last 10 messages + rolling summary).

**Independent Test**:
1. Click `+ گفتگوی جدید` → Creates fresh session in database and clears timeline.
2. Reload browser → Active session and past message history persist.
3. Switch between past sessions → Messages, widgets, and reasoning traces restore with 100% fidelity.

### Tests for User Story 4
- [X] T027 [P] [US4] Write tests in `backend/tests/test_ai_agent.py` for `/api/v1/ai/sessions` (list, create, update title, delete, fetch messages)

### Implementation for User Story 4
- [X] T028 [US4] Implement session CRUD service in `backend/app/services/ai_chat_service.py` with sliding window (last 10 messages + rolling summary) and title generator
- [X] T029 [US4] Implement REST endpoints in `backend/app/api/ai_agent.py` for `GET/POST /sessions`, `GET /sessions/{id}/messages`, `PATCH /sessions/{id}`, and `DELETE /sessions/{id}`
- [X] T030 [P] [US4] Build `SessionHistorySelect` in `frontend/src/components/assistant/session-history-select.tsx` with session dropdown, title edit, and "+ گفتگوی جدید" button
- [X] T031 [US4] Integrate multi-session state management in `frontend/src/components/assistant/ai-assistant-drawer.tsx` supporting seamless session switching and message history restore

**Checkpoint**: Multi-session persistent conversation memory fully operational across page reloads.

---

## Phase 7: User Story 5 - Comprehensive Multi-Domain CRM Tool Suite (Priority: P2)

**Goal**: Full coverage of core CRM domains: Leads, Deals, Customers, Activities, and KPIs with native parameter extraction and autonomous orchestration.

**Independent Test**:
1. `"سرنخ‌های شرکت نوین را پیدا کن"` → Invokes `search_leads` and returns `LEAD_CARD`.
2. `"خلاصه پایپ‌لاین فروش را بده"` → Invokes `get_pipeline_summary` and returns `DEAL_PIPELINE_CARD`.
3. `"پرونده مشتری آقای رضایی را نشان بده"` → Invokes `get_customer_dossier` and returns `CUSTOMER_SUMMARY_CARD`.

### Implementation for User Story 5
- [X] T032 [P] [US5] Implement lead management tools `search_leads`, `stage_lead_convert`, `create_lead`, and `get_unassigned_leads` in `backend/app/ai/tools/leads.py` with RLS
- [X] T033 [P] [US5] Implement deal and pipeline tools `get_pipeline_summary`, `list_deals_by_stage`, and `stage_deal_update` in `backend/app/ai/tools/deals.py`
- [X] T034 [P] [US5] Implement customer tools `search_customers` and `get_customer_dossier` in `backend/app/ai/tools/customers.py`
- [X] T035 [US5] Register all domain tools in `backend/app/ai/registry.py` and bind them dynamically to `crm_graph` based on user role
- [X] T036 [US5] Add comprehensive integration test in `backend/tests/test_ai_agent.py` executing multi-domain prompts across leads, deals, and customers

**Checkpoint**: Assistant autonomously coordinates across all 5 primary CRM domains.

---

## Phase 8: User Story 6 - Dynamic Generative UI Suite (Priority: P2)

**Goal**: High-fidelity, interactive Generative UI widgets for all CRM records, composed 100% with shadcn/ui components (`@/components/ui/`), zero plain HTML tags, and zero emojis.

**Independent Test**:
1. Inspect DOM of rendered widgets → 0 bare `<button>`, `<input>`, or raw `<table>` tags.
2. Verify all icons render `lucide-react` SVG glyphs with 0 emoji characters.

### Implementation for User Story 6
- [X] T037 [P] [US6] Build `LeadCardList` and `LeadBatchCard` in `frontend/src/components/generative-ui/lead-widgets.tsx` using shadcn `Card`, `Badge`, and `Button` with Lucide icons
- [X] T038 [P] [US6] Build `PipelineMetricWidget` and `DealPipelineCard` in `frontend/src/components/generative-ui/metric-widgets.tsx` using shadcn primitives and Persian currency formatters
- [X] T039 [P] [US6] Build `CustomerSummaryCard` in `frontend/src/components/generative-ui/customer-widgets.tsx` with activity history and associated deals
- [X] T040 [US6] Re-export all widgets in `frontend/src/components/generative-ui/widgets.tsx` and wire dynamic rendering in `frontend/src/components/assistant/ai-assistant-drawer.tsx`
- [X] T041 [US6] Audit all Generative UI components in `frontend/src/components/generative-ui/` and `frontend/src/components/assistant/` to verify 100% absence of raw HTML elements (`<button>`, `<table>`, etc.) and 100% absence of emojis per Constitution v1.5.0

**Checkpoint**: Generative UI suite complete, interactive, and fully compliant with design system rules.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Verification gates, test coverage, and documentation.

- [X] T042 Execute backend test suite `cd backend && pytest tests/test_ai_agent.py -v` and ensure 100% pass rate
- [X] T043 Execute full backend test suite `cd backend && pytest -q` and verify all existing 227+ tests remain green
- [X] T044 Run frontend typecheck and lint `cd frontend && npm run typecheck && npm run lint` and verify 0 errors
- [X] T045 Perform live end-to-end walkthrough in browser verifying natural Persian prompts, task creation confirmation, session switching, and RBAC security per `specs/018-autonomous-role-ai-assistant/quickstart.md`

---

## Phase 10: Generative UI Button Interactivity & Drawer UX Polish (User Feedback)

**Goal**: Address user review findings on live UI: fix button interactivity across all Generative UI widgets, fix header close button overlap with "جدید", and remove "LangGraph + Generative UI" subtitle.

### Implementation for Phase 10
- [X] T046 [US6] Fix AI Assistant Drawer header layout in `frontend/src/components/assistant/ai-assistant-drawer.tsx`: remove "LangGraph + Generative UI" subtitle and add proper padding/separation so the close button ('X') does not overlap the "+ جدید" button
- [X] T047 [US6] Wire `onCompleteTask` action handler in `frontend/src/components/assistant/ai-assistant-drawer.tsx` and `frontend/src/components/generative-ui/task-widgets.tsx` so clicking "تکمیل" marks the task completed via `confirmAiAction` with immediate optimistic UI feedback
- [X] T048 [US6] Wire `onCancel` action handler in `frontend/src/components/generative-ui/task-widgets.tsx` and `ai-assistant-drawer.tsx` so clicking "انصراف" immediately cancels the staged action and updates the card to a cancelled state
- [X] T049 [US6] Wire `onConvertLead` in `frontend/src/components/generative-ui/lead-widgets.tsx` and `ai-assistant-drawer.tsx` with dual capabilities: navigate to `/leads` (closing drawer) and a direct assistant trigger to stage conversion in chat
- [X] T050 [US6] Fix route navigation in `frontend/src/components/generative-ui/metric-widgets.tsx` and `ai-assistant-drawer.tsx` (`DealPipelineCard`): change invalid `/deals` route to `/pipeline`, close drawer upon navigation, and support interactive click
- [X] T051 [US6] Wire `onViewCustomerDossier` in `frontend/src/components/generative-ui/customer-widgets.tsx` and `ai-assistant-drawer.tsx`: close drawer upon navigation to `/customers` and support interactive click
- [X] T052 [US6] Verify all interactive Generative UI buttons and header layout fixes live in the browser using the browser agent

---

## Phase 11: Deal Management Capabilities & Interactive Card Actions (User Feedback)

**Goal**: Full autonomous deal management in AI chat: searching deals by title/criteria, natural language deal stage transitions (resolving deal title and stage name/status), Human-in-the-Loop staging into `TASK_ACTION_CARD`, and interactive "انتقال مرحله" button on `DealPipelineCard`.

### Implementation for Phase 11
- [X] T053 [US5] Implement `search_deals` tool and enhance `stage_deal_update` in `backend/app/ai/tools/deals.py` with flexible deal title and stage name/status resolution (UUID or name)
- [X] T054 [US5] Register `search_deals` in `backend/app/ai/registry.py` and export in `backend/app/ai/tools/__init__.py`
- [X] T055 [US5] Fix LangGraph Generative UI widget detection in `backend/app/ai/graph.py`: map `stage_deal_update` and `stage_lead_convert` to `TASK_ACTION_CARD`, and `search_deals` to `DEAL_PIPELINE_CARD`
- [X] T056 [US5] Enhance `UPDATE_DEAL_STAGE` confirmation handler in `backend/app/api/ai_agent.py` to support `status` update (OPEN, WON, LOST) and update `last_activity_at`
- [X] T057 [US6] Add "انتقال مرحله" action button with Lucide `Sparkles` icon on each deal card in `frontend/src/components/generative-ui/metric-widgets.tsx` and update types in `frontend/src/components/generative-ui/types.ts`
- [X] T058 [US6] Wire `onUpdateDealStage` in `frontend/src/components/assistant/ai-assistant-drawer.tsx` to prompt the assistant to stage the deal transition in chat
- [X] T059 Write automated test in `backend/tests/test_ai_agent.py` verifying deal search, deal stage staging by title, and widget generation
- [X] T060 Execute test gates (`pytest tests/test_ai_agent.py -v`, `npm run typecheck`, `npm run lint`) and live browser verification with browser subagent

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion — **BLOCKS all user stories**.
- **User Story 1 (Phase 3 - MVP)**: Depends on Foundational completion.
- **User Story 2 (Phase 4)**: Depends on US1 completion.
- **User Story 3 (Phase 5)**: Depends on US1 completion.
- **User Story 4 (Phase 6)**: Depends on US1 completion.
- **User Story 5 (Phase 7)**: Depends on US1 & US2 completion.
- **User Story 6 (Phase 8)**: Depends on US1 through US5 tool payloads.
- **Polish (Phase 9)**: Runs after all user stories are complete.

### Parallel Opportunities
- Setup tasks `T002`, `T003`, `T004` can execute in parallel.
- Foundational tasks `T007`, `T008` can execute in parallel.
- Tool implementations across leads, deals, customers (`T032`, `T033`, `T034`) can execute in parallel.
- Generative UI widget implementations (`T037`, `T038`, `T039`) can execute in parallel.

---

## Implementation Strategy

### MVP Delivery (User Story 1)
1. Complete Setup (`T001`-`T004`)
2. Complete Foundational (`T005`-`T011`)
3. Complete User Story 1 (`T012`-`T017`)
4. **Validate**: Natural Persian task queries ("تسک های این ماه من رو نشون بده") return `TASK_LIST_CARD` without creating records.

### Incremental Feature Expansion
1. Add User Story 2 (`T018`-`T022`): Strict RBAC & Data Isolation.
2. Add User Story 3 (`T023`-`T026`): ReAct Reasoning Trace.
3. Add User Story 4 (`T027`-`T031`): Persistent Multi-Session Memory.
4. Add User Story 5 (`T032`-`T036`): Multi-Domain CRM Tools.
5. Add User Story 6 (`T037`-`T041`): Full Generative UI Suite.
6. Run Final Gates (`T042`-`T045`).


---

## Phase 12: Convergence

**Goal**: Address all gaps, discrepancies, and unbuilt scope identified during the multi-agent convergence audit to achieve 100% convergence across specification, architectural plan, and code implementation.

- [X] T061 Enforce Human-in-the-Loop staging for lead creation by converting `create_lead` into `stage_create_lead` returning `TASK_ACTION_CARD` with `is_mutating=True` in `backend/app/ai/tools/leads.py` and implementing `CREATE_LEAD` handler in `POST /api/v1/ai/confirm-action` per FR-018 and Clarification Option C (contradicts)
- [X] T062 Implement automatic rolling summarization condensing conversations exceeding 10 turns into `AiChatSession.summary` in `backend/app/services/ai_chat_service.py` per FR-008 and US4 (missing)
- [X] T063 Implement proactive smart recommendations tool `get_smart_recommendations` in `backend/app/ai/tools/insights.py`, register in `backend/app/ai/registry.py`, map to `RECOMMENDATION_CARD` in `backend/app/ai/graph.py`, and build `RecommendationCard` in `frontend/src/components/generative-ui/recommendation-widget.tsx` per FR-014 and US6 (missing)
- [X] T064 Add preemptive Row-Level Security permission check in `stage_lead_convert` to prevent sales agents from staging conversion cards for unassigned leads in `backend/app/ai/tools/leads.py` per FR-010 and US2 (partial)
- [X] T065 Isolate database session lifecycle in `auto_generate_title` background task using `AsyncSessionLocal()` instead of request-scoped dependency in `backend/app/services/ai_chat_service.py` per FR-006 and US4 (partial)
- [X] T066 Implement persistent tool audit log storage and add admin-restricted `get_tool_audit_logs` tool in `backend/app/ai/registry.py` per FR-017 and US2/AC3 (partial)
- [X] T067 Emit `LEAD_BATCH_CARD` when `search_leads` returns multiple results in `backend/app/ai/graph.py` per FR-014 and US6 (partial)
- [X] T068 Append Persian polite advisory note suggesting query scope narrowing when ReAct loop hits 10-iteration limit in `backend/app/ai/graph.py` per FR-001 Edge Cases (partial)
- [X] T069 Synchronize confirmed status (`status: "confirmed"`) to parent message object in `frontend/src/components/assistant/ai-assistant-drawer.tsx` upon successful action confirmation per FR-021 and US6 (partial)
- [X] T070 Clean up legacy `backend/app/ai/tools.py` file to avoid shadowing modular package `backend/app/ai/tools/` per Plan Modular Structure (unrequested)
- [X] T071 Execute complete test suite verification (`pytest tests/test_ai_agent.py -v`, `pytest -q`, `npm run typecheck`, `npm run lint`) and verify all convergence tasks pass quality gates per SC-006 (partial)
