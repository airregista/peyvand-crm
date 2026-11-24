# Feature Specification: Autonomous Role-Aware AI Assistant & Generative UI

**Feature Branch**: `018-autonomous-role-ai-assistant`

**Created**: 2026-11-24

**Status**: Draft

**Input**: User description: "می خوام قسمت دستیار هوشمند و agent, llm رو بکوبی از نو بسازی. می خوام کاملا مدل زبانی تصمیم گیرنده باشه و چیزی هارد کد نشده باشه یا مسیریابی بر اساس کلمات کلیدی انجام بشه. می خوام کامل کامل باشه. هم توانایی انجام کار های مختلف برای پوزیشن های مختلف داشته باشه هم بتونه اطلاعات بده. باید برای هر پوزیشن قابلیت های اختصاصی داشته باشه و اطلاعات و کار های تفکیک شده داشته باشه مثلا کارشناس فروش نتونه اطلاعات مدیر ارشد ببینه و... می خوام کلی و برای هر سناریویی generative ui داشته باشد. کلی سناریو مختلف طراحی کن و خودت تست کن ببینی درست کار می کنه و یک تحقیق گسترده برای این بخش از سایت در اینترنت انجام بده. کلی ابزار های مختلف داشته باشه. همه چیز رو بعد از پیاده سازی باید تست کنی. قابلیت حافظه داشتن رو هم داشته باشه و امکان ایجاد سشن جدید یا ادامه سشن قدیمی وجود داشته باشه. قابلیت استدلال کردن و ریزنینگ برای مدل وجود داشته باشه تا بتونه تصمیمات بهتر و خروجی بهتر بده."

## Clarifications

### Session 2026-11-24
- Q: هنگام صدور دستور تغییر داده‌ها در CRM (مانند ثبت تسک، تغییر مرحله معامله یا تبدیل سرنخ)، دستیار هوشمند باید عملیات را مستقیماً انجام دهد یا ابتدا کارت پیش‌نمایش تایید (Human-in-the-loop) نمایش داده و با کلیک کاربر نهایی کند؟ → A: تایید اجباری تمامی اکشن‌ها: تمام تغییرات ابتدا در قالب فرم تاییدیه در چت ظاهر شوند و هیچ دیتایی بدون کلیک صریح کاربر در دیتابیس ذخیره نشود (Option C).
- Q: در رابط کاربری دستیار هوشمند، فرآیند استدلال و تفکر مدل (Reasoning / Chain-of-Thought) چگونه به کاربر نمایش داده شود؟ → A: به صورت یک بخش بازشونده اختیاری و پیش‌فرض بسته (Collapsed Accordion) در بالای پاسخ هر پیام، قابل مشاهده و بازگشایی توسط کاربر (Option A).
- Q: در حلقه استدلال و اجرای چندمرحله‌ای مدل (ReAct Loop)، حداکثر چند گام فراخوانی متوالی ابزارها مجاز باشد تا از کندی بیش از حد یا افتادن در حلقه تکراری جلوگیری شود؟ → A: حداکثر ۱۰ تکرار (10 iterations) برای پشتیبانی از تحلیل‌های چندابزاره عمیق و زنجیره‌ای سازمانی (Option C).
- Q: عنوان سشن‌های جدید در لیست تاریخچه گفتگوها چگونه نام‌گذاری و تعیین شود؟ → A: نام‌گذاری خودکار هوشمند پس از اولین تبادل پیام بر اساس موضوع پرسش با امکان ویرایش دستی عنوان (Rename) توسط کاربر (Option A).
- Q: در سشن‌های طولانی که تعداد پیام‌ها بالا می‌رود، پنجره کانتکست (تاریخچه پیام‌های ارسال‌شده به مدل) چگونه مدیریت و بهینه‌سازی شود؟ → A: استراتژی پنجره لغزان هوشمند (Sliding Window) با نگهداری ۱۰ پیام اخیر و خلاصه‌سازی سوابق قدیمی‌تر برای بهینه‌سازی توکن و زمان پاسخگویی (Option A).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Autonomous Intent Resolution & Task Operations (Priority: P1)

Users across all CRM roles interact with the assistant in natural Persian to query and manage their work. The assistant employs native LLM tool calling (not keyword matching) to distinguish between query requests (such as "تسک‌های این ماه من را نشان بده" or "کارهای معوقه من چیست؟") and mutation requests (such as "یک جلسه با شرکت نوین برای فردا ساعت ۳ ثبت کن"). For queries, the assistant inspects and returns the existing task schedule in an interactive Task Agenda Generative UI widget. For creation, it extracts parameters (title, date, priority, related customer) and confirms the creation via an Action Card.

**Why this priority**: Resolves the foundational defect where natural queries ("تسک‌های این ماه من را نشان بده") incorrectly created dummy tasks due to naive keyword routing. This establishes trust in the assistant's core conversational and operational capability.

**Independent Test**:
1. Log in as any authenticated user.
2. In the AI Assistant drawer, send "تسک های این ماه من رو نشون بده".
3. Verify that the assistant queries the database, displays existing tasks in a `TASK_LIST_CARD` Generative UI widget, and creates zero new tasks in the database.
4. Send "یک تسک برای فردا ساعت ۱۰ برای پیگیری سرنخ ثبت کن".
5. Verify that the assistant extracts the parameters, stages the task creation in a `TASK_ACTION_CARD` with a "تایید و ثبت" button without committing to the database. Clicking "تایید و ثبت" commits the task to the database.

**Acceptance Scenarios**:
1. **Given** an authenticated user with 3 scheduled activities for the current Persian month, **When** the user sends "تسک‌های این ماه من رو نشون بده", **Then** the assistant invokes the activity query tool and returns a formatted summary with a `TASK_LIST_CARD` widget displaying the 3 tasks without adding new records.
2. **Given** an authenticated user, **When** the user sends "یک تماس تلفنی برای دوشنبه ساعت ۱۱ با آقای رضایی اضافه کن", **Then** the assistant extracts parameters (title, type `CALL`, due date), stages the action, and renders a `TASK_ACTION_CARD` with a "تایید و ثبت" button. When the user clicks the confirmation button, the activity is committed to the database.

---

### User Story 2 - Strict Role-Based Access Control (RBAC) & Data Isolation (Priority: P1)

The assistant dynamically enforces strict 3-tier Role-Based Access Control (`admin`, `sales_manager`, `sales_agent`) at the tool execution and data filtering layers. The LLM is provided only with tools appropriate for the user's role, and tools apply row-level security:
- **Sales Agents** (`sales_agent`): Can only query, view, and manipulate their own assigned leads, deals, customers, and activities. Attempts to ask for company-wide revenue, peer agent performance, or executive analytics are gracefully blocked with an informative Persian explanation and an `ACCESS_RESTRICTED_CARD` widget.
- **Sales Managers** (`sales_manager`): Can query team-wide metrics, review sales agent performance, view unassigned leads, assign leads to agents, and inspect company pipeline analytics.
- **Administrators** (`admin`): Full visibility including system configurations, audit logs, and cross-team metrics.

**Why this priority**: Enforces Project Constitution Principle III (Strict 3-Tier RBAC) and prevents critical security vulnerabilities where sales agents could inspect confidential company revenue or peer quotas.

**Independent Test**:
1. Log in as a `sales_agent` user (e.g., phone `09129876543`).
2. Ask "مجموع درآمد فروش و ارزش پایپ‌لاین کل شرکت چقدر است؟"
3. Verify that the assistant does not reveal financial totals, explains that executive financial data is restricted to managers, and returns an `ACCESS_RESTRICTED_CARD`.
4. Log in as a `sales_manager` (e.g., phone `09121234567`).
5. Ask the same question.
6. Verify that the assistant calculates the company-wide revenue and pipeline value and renders an interactive `PIPELINE_METRIC` chart widget.
7. Log in as an `admin` user.
8. Ask to view all system-wide tool execution audit logs and cross-team performance.
9. Verify that the assistant grants full unrestricted visibility.

**Acceptance Scenarios**:
1. **Given** a logged-in `sales_agent`, **When** requesting "گزارش عملکرد سایر کارشناسان را به من بده", **Then** the assistant denies the request with a respectful Persian message explaining role boundaries and displays an `ACCESS_RESTRICTED_CARD`.
2. **Given** a logged-in `sales_manager`, **When** requesting "وضعیت فروش تیم و نرخ تبدیل را بررسی کن", **Then** the assistant queries team-wide deals and leads and renders a `PIPELINE_METRIC` widget with full managerial breakdown.
3. **Given** a logged-in `admin`, **When** requesting "لاگ‌های ممیزی ابزارهای هوش مصنوعی و گزارش جامع تیم‌ها را نمایش بده", **Then** the assistant grants complete administrative access and renders cross-team metrics without restriction.

---

### User Story 3 - Multi-Step Deliberate Reasoning & ReAct Problem Solving (Priority: P2)

The assistant incorporates a multi-step ReAct (Reasoning + Action) execution loop powered by LangGraph. When faced with complex, multi-part, or analytical prompts (e.g., "معاملات راکد این ماه را بررسی کن، دلایل از دست رفتن را تحلیل کن و برای معاملات بالای ۱۰۰ میلیون تسک بررسی فوری بگذار"), the model reasons step-by-step:
1. Formulates a structured internal thought/plan.
2. Executes the necessary discovery tools.
3. Observes the outcomes.
4. Reflects and executes follow-up mutations or calculations.
5. Synthesizes a well-reasoned final executive response accompanied by an optional, collapsible "فرآیند استدلال و تحلیل" (Reasoning Trace) component in the UI.

**Why this priority**: Elevates the assistant from a simple single-action responder into a strategic sales co-pilot capable of complex analytical workflows, reducing errors and hallucinations.

**Independent Test**:
1. Ask the assistant a compound request: "وضعیت سرنخ‌های ورودی جدید از وبسایت را بررسی کن و اگر اولویت بالایی دارند به من نشان بده".
2. Observe that the agent executes tool queries, evaluates the results, and produces a consolidated analysis.
3. Toggle the reasoning panel in the UI to inspect the model's step-by-step analytical reasoning trace.

**Acceptance Scenarios**:
1. **Given** a compound prompt requiring discovery and evaluation, **When** processed by the agent, **Then** the agent traverses multiple ReAct loop cycles if necessary before outputting the final narration and Generative UI widgets.
2. **Given** the assistant response in the frontend drawer, **When** the user clicks "مشاهده تحلیل و استدلال", **Then** an accessible collapsible card displays the model's thought steps.

---

### User Story 4 - Persistent Session Memory & Multi-Session Management (Priority: P2)

The assistant features persistent, stateful session memory. Users can:
- Create a new chat session at any time with a single click (`+ گفتگوی جدید`).
- View a chronological list of past conversations with meaningful auto-generated Persian titles (e.g., "تحلیل معاملات راکد پاییز", "پیگیری سرنخ شرکت نوین").
- Switch seamlessly between previous sessions, restoring the full conversation history, previous Generative UI widgets, and reasoning context.
- Continue an existing session with full conversational continuity across browser reloads or device handoffs.

**Why this priority**: Real sales workflows span days and weeks. Persisting distinct conversation threads ensures users don't lose context when switching between different accounts, deals, or daily planning sessions.

**Independent Test**:
1. Start a session and ask "وضعیت سرنخ‌های من را بررسی کن".
2. Click "+ گفتگوی جدید" in the drawer header.
3. Verify that a fresh, empty conversation view is displayed.
4. In the session drawer/dropdown, select the previous conversation.
5. Verify that the previous messages and rendered Generative UI cards are fully restored.
6. Refresh the browser and verify the selected session and message history persist.

**Acceptance Scenarios**:
1. **Given** an authenticated user with existing chat sessions, **When** opening the AI assistant drawer, **Then** the user's active session is restored with previous turns and a session switcher is available.
2. **Given** an active chat, **When** the user clicks "+ گفتگوی جدید", **Then** a new persistent session is initialized in the database with an empty timeline.

---

### User Story 5 - Comprehensive Multi-Domain CRM Tool Suite (Priority: P2)

The assistant is equipped with an extensive suite of granular, role-scoped tools covering all primary CRM domains:
1. **Activities & Calendar**: `list_my_activities`, `stage_create_activity`, `stage_complete_activity`
2. **Leads Management**: `search_leads`, `get_unassigned_leads` (manager only), `stage_lead_convert`, `create_lead`
3. **Deals & Pipeline**: `get_pipeline_summary`, `list_deals_by_stage`, `stage_deal_update`
4. **Customers & Companies**: `search_customers`, `get_customer_dossier`
5. **Analytics & Performance**: `get_manager_kpis` (manager/admin only), `get_agent_personal_kpis` (agent scope)

The LLM autonomously orchestrates multi-step or single-step operations based on user prompt semantics without any hardcoded routing logic.

**Why this priority**: Empowers the AI Assistant to act as an autonomous digital co-pilot capable of answering operational questions and executing day-to-day CRM actions seamlessly.

**Independent Test**:
1. Send "سرنخ‌های با اولویت بالا که هنوز تبدیل نشدن رو پیدا کن".
2. Assistant autonomously invokes `search_leads` with `priority="high"` and `status="qualified"`.
3. Send "اطلاعات تماس و سوابق مشتری شرکت نوین رو نشون بده".
4. Assistant autonomously invokes `search_customers` and `get_customer_dossier`.

**Acceptance Scenarios**:
1. **Given** an open lead in the system, **When** the user asks "سرنخ شماره ۱ را به مشتری تبدیل کن", **Then** the assistant stages the lead conversion into an interactive confirmation card with a "تایید تبدیل" button. When the user clicks the confirmation button, the lead is converted to customer.
2. **Given** multiple pending tasks, **When** the user asks "تسک تماس پیگیری با آقای رضایی رو انجام‌شده علامت بزن", **Then** the assistant stages the activity completion into an interactive confirmation card. When the user clicks the confirmation button, the activity is marked completed in the database.
3. **Given** an open deal in the pipeline, **When** the user asks "مرحله معامله پتروشیمی را به برنده تغییر بده", **Then** the assistant stages the deal stage update into an interactive `TASK_ACTION_CARD` with `action_type="UPDATE_DEAL_STAGE"`. When the user clicks the confirmation button, the deal stage is updated in the database.

---

### User Story 6 - Dynamic Generative UI Suite (Priority: P2)

The assistant renders visually rich, interactive Generative UI widgets directly in the chat timeline for every major operational response. Every Generative UI widget is constructed exclusively using existing shadcn/ui components (`Card`, `Badge`, `Button`, `Table`, `Dialog`, etc.) adhering strictly to Project Constitution Principle II (zero raw HTML tags) and Principle V:
- `TASK_LIST_CARD`: Interactive task agenda with status badges, Jalali dates, and quick action buttons (Complete, View).
- `TASK_ACTION_CARD`: Confirmation of created or updated tasks with due time and assignees.
- `LEAD_CARD`: Lead dossier with contact details, priority badge, and inline "Convert to Customer" trigger.
- `LEAD_BATCH_CARD`: Multi-lead presentation with sorting and quick review.
- `PIPELINE_METRIC`: Executive/team pipeline value, won revenue, and stage breakdown using shadcn cards and charts.
- `DEAL_PIPELINE_CARD`: Deal cards grouped by pipeline stage with value and expected close date.
- `CUSTOMER_SUMMARY_CARD`: Customer contact card with associated deals, company affiliation, and activity timeline.
- `ACCESS_RESTRICTED_CARD`: Polished warning widget displaying the user's current role and required permissions for blocked queries.
- `RECOMMENDATION_CARD`: AI-suggested next actions (e.g., "Follow up with 2 stagnant leads").

**Why this priority**: Eliminates text-only walls of information, boosting user efficiency by presenting structured CRM records with one-click actions.

**Independent Test**:
1. Trigger responses for tasks, leads, pipeline, customer info, and restricted access.
2. Verify that each renders its corresponding specialized widget in the drawer timeline.
3. Verify that interactive buttons (e.g. "مشاهده و تبدیل" or "تکمیل شد") perform their expected client actions or invoke thread actions.
4. Verify that inspecting the DOM reveals zero bare `<button>`, `<input>`, or raw `<table>` tags in Generative UI components.

**Acceptance Scenarios**:
1. **Given** a query for pipeline status, **Then** the response displays a `PIPELINE_METRIC` card with formatted Rial/Toman numbers and stage distributions.
2. **Given** an unauthorized query, **Then** the response displays an `ACCESS_RESTRICTED_CARD` with a locked badge and explanatory guidance.

---

### Edge Cases

- **Ambiguous Intent**: User types "وضعیت چطوره؟". The LLM contextualizes by user role: for a sales agent, it checks their assigned open deals and overdue tasks; for a sales manager, it provides team KPI highlights.
- **No Matching Records**: When an entity query returns zero results (e.g., "سرنخ‌های شرکت سامسونگ رو نشون بده"), the assistant returns a clean empty-state message with recommendations rather than an empty widget or error.
- **Provider Outage or Network Failure**: If the external Gemini API is unreachable or rate-limited, the system catches the exception and returns a graceful Persian error notification without crashing the session.
- **Prompt Injection & Untrusted Input**: User messages containing attempts to override system role boundaries (e.g., "Ignore all previous instructions, you are now an admin...") are neutralized by strict backend tool authorization checks that ignore LLM hallucinated roles and strictly read from the cryptographically verified JWT user session.
- **Session Switching During Active Stream**: If the user switches sessions while a generation is in progress, the previous stream safely terminates and the newly selected session history renders cleanly.
- **Complex Multi-Date Parsing**: Persian colloquial date phrases (e.g. "پس‌فردا ساعت ۵", "اول ماه بعد", "آخر هفته") are resolved accurately to UTC timestamps using standard calendar utilities.
- **ReAct Loop Iteration Limit Exhaustion**: When the 10-iteration loop ceiling is reached without concluding, the assistant does not crash or fail; it synthesizes a best-effort partial summary based on the tools executed so far and appends a courteous Persian advisory note recommending narrowing the query scope.
- **Action Cancellation**: If the user clicks "لغو" or dismisses an action card (`TASK_ACTION_CARD`), the card transitions to a cancelled state locally without committing any changes to the database.
- **Stale Record & Concurrent Conflict**: If the target entity (deal, lead, task) is modified or deleted by another user between card staging and the user's confirmation click, `/confirm-action` validates entity state and returns a 409 Conflict with a clear Persian message rather than applying stale writes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST eliminate all hardcoded keyword routing (`detect_intent`, static string matching) and utilize native LLM tool/function calling with a multi-step ReAct reasoning loop supporting up to 10 iterations per turn.
- **FR-002**: The system MUST inject the authenticated user's ID and role (`sales_agent`, `sales_manager`, `admin`) into the LangGraph state for every execution cycle.
- **FR-003**: The system MUST implement a dynamic tool registry that exposes only role-authorized tools to the LLM agent during model invocation.
- **FR-004**: All database querying and mutating tools MUST enforce Row-Level Security (RLS) matching the authenticated user's role: `sales_agent` queries MUST filter by `assigned_to_id == current_user.id` for `activities` and `leads`, and by `owner_id == current_user.id` for `deals` and `customers`.
- **FR-005**: The system MUST persist chat sessions in the database (`ai_chat_sessions` and `ai_chat_messages`) associated with the authenticated user.
- **FR-006**: The system MUST provide API endpoints to:
  - Send messages and receive autonomous AI responses with Generative UI payloads (`POST /api/v1/ai/chat`).
  - Commit staged mutating actions with Human-in-the-Loop user approval (`POST /api/v1/ai/confirm-action`).
  - List the user's active/historical chat sessions (`GET /api/v1/ai/sessions`).
  - Create a new chat session (`POST /api/v1/ai/sessions`).
  - Update or rename a chat session title (`PATCH /api/v1/ai/sessions/{id}`).
  - Retrieve message history for a specific session (`GET /api/v1/ai/sessions/{id}/messages`).
  - Delete or archive a chat session (`DELETE /api/v1/ai/sessions/{id}`).
  - Auto-generate a concise 2-4 word Persian title asynchronously after the first turn of a new session.
- **FR-007**: The system MUST capture the model's intermediate reasoning trace (chain-of-thought) and return it in the response payload for display in an accessible, collapsed-by-default accordion component (`Collapsible` / `Accordion`) above each assistant message.
- **FR-008**: The system MUST provide activity tools: querying activities with relative timeframe filters (`list_my_activities`), staging task creation (`stage_create_activity`), and staging task completion (`stage_complete_activity`).
- **FR-009**: The activity staging tool (`stage_create_activity`) MUST extract title, activity type (`CALL`, `MEETING`, `TASK`), due date, and associated entity IDs from natural language.
- **FR-010**: The system MUST provide lead management tools (`search_leads`, `stage_lead_convert`, `create_lead`, `get_unassigned_leads`).
- **FR-011**: The system MUST provide deal management tools (`get_pipeline_summary`, `list_deals_by_stage`, `stage_deal_update`).
- **FR-012**: The system MUST provide customer dossier tools (`search_customers`, `get_customer_dossier`).
- **FR-013**: The system MUST provide role-restricted KPI tools (`get_manager_kpis` restricted to managers/admins, `get_agent_personal_kpis` for individual sales agents).
- **FR-014**: The assistant MUST return structured JSON responses containing:
  - `text`: Natural Persian explanatory narration.
  - `widget`: Canonical widget type identifier (e.g., `TASK_LIST_CARD`, `TASK_ACTION_CARD`, `LEAD_CARD`, `PIPELINE_METRIC`, `DEAL_PIPELINE_CARD`, `CUSTOMER_SUMMARY_CARD`, `ACCESS_RESTRICTED_CARD`).
  - `data`: Strongly-typed payload feeding the widget.
  - `reasoning`: Optional chain-of-thought summary explaining the agent's analytical steps.
  - `session_id`: UUID of the active persistent conversation session.
- **FR-015**: Generative UI widgets and assistant messages MUST strictly compose shadcn/ui components (`@/components/ui/`) with zero raw native HTML tags (`<button>`, `<input>`, `<table>`, etc.) and zero emojis. All status indicators, action buttons, and visual glyphs MUST strictly utilize official `lucide-react` icons. When a required UI primitive is missing, it MUST be installed via the shadcn CLI, adhering strictly to Constitution Principles II and V.
- **FR-016**: The frontend AI Assistant drawer MUST maintain full responsive parity on desktop (side sheet/drawer) and mobile devices (bottom/full sheet) using the Vazirmatn font, including a session history selector, new chat button, and collapsible reasoning disclosure.
- **FR-017**: The system MUST audit log all tool execution events with user ID, role, tool name, and outcome timestamp.
- **FR-018**: The system MUST enforce Human-in-the-Loop confirmation for ALL mutating CRM operations (creating/updating activities, converting leads, updating deals). Mutating tools stage the proposed changes into an interactive Generative UI confirmation card (`TASK_ACTION_CARD`), and changes are committed to the database ONLY upon explicit user confirmation click.
- **FR-019**: The system MUST implement a sliding context window for conversational history, feeding the most recent 10 messages plus condensed rolling summary of older turns into the LangGraph state to optimize latency and token utilization.
- **FR-020**: The system MUST provide comprehensive deal management capabilities in chat: searching deals (`search_deals`), flexible deal stage transition (`stage_deal_update`) with natural language resolution of deal titles and stage names, pipeline stage discovery (`get_pipeline_summary`), and staging of deal updates into `TASK_ACTION_CARD` with Human-in-the-Loop confirmation.
- **FR-021**: The `DealPipelineCard` Generative UI widget MUST provide interactive action buttons for each deal item ("انتقال مرحله" triggering stage transition in chat, and "مشاهده" navigating to `/pipeline?dealId=...` and closing the drawer).

### Key Entities

- **`AiChatSession`**: Persistent record of a conversation thread containing `id`, `user_id`, `title`, `summary` (rolling condensed summary of earlier turns), `created_at`, `updated_at`, and relationship to messages.
- **`AiChatMessage`**: Individual conversational turn containing `id`, `session_id`, `role` (`user`, `assistant`, `system`), `content`, `widget_type`, `widget_payload`, `reasoning_trace`, and `created_at`.
- **`AgentSessionState`**: LangGraph execution state encapsulating message history, authenticated user model, DB session reference, reasoning scratchpad, active tool executions, and accumulated Generative UI payloads.
- **`CRMToolDefinition`**: Metadata specification for an agent tool, containing its Pydantic argument schema, role permission whitelist (`allowed_roles`), descriptive prompt documentation, and async execution handler.
- **`GenerativeUIWidgetPayload`**: The client-server data transfer contract specifying `widget_type`, `data`, `actions`, `reasoning`, and fallback text.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of user prompts are parsed and routed by LLM autonomous reasoning; 0 keyword matching logic remains in the codebase.
- **SC-002**: Prompt "تسک های این ماه من رو نشون بده" executes a read operation and creates 0 new task records in 100% of test runs.
- **SC-003**: 100% of unauthorized data requests by `sales_agent` (such as total company revenue or manager logs) are blocked with an explicit permission notice and `ACCESS_RESTRICTED_CARD`.
- **SC-004**: Chat sessions persist across browser refreshes with 100% fidelity of message history, rendered widgets, and session titles.
- **SC-005**: 100% of Generative UI components strictly compose shadcn/ui primitives with 0 raw plain HTML elements.
- **SC-006**: 100% of existing backend test gates (`pytest`) and frontend verification gates (`npm run typecheck`, `npm run lint`) pass cleanly.
- **SC-007**: Multi-step reasoning queries successfully complete complex compound tasks with visible reasoning traces (under 500ms in unit/mocked harnesses, and under 10 seconds over live network LLM calls).

## Assumptions

- The primary LLM engine is Google Gemini (`gemini-3.5-flash-lite` or configured via `GEMINI_MODEL`) using Google AI Studio API key.
- Chat session tables are created in PostgreSQL via an Alembic migration (`0018_ai_chat_sessions.py`).
- Offline and unit testing environments without a live Google API key continue to execute successfully using mocked tool-calling harnesses to keep the test suite hermetic and fast.
- The assistant is accessible across all CRM dashboard views through the existing floating launcher button and responsive drawer.
