# Tasks: 001-crm-core (سامانه CRM پیوند | Peyvand CRM)

**Input**: Design documents from `/specs/001-crm-core/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/api-spec.md`, `quickstart.md`)  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `data-model.md`, `contracts/api-spec.md`, `.specify/memory/constitution.md`

## Organization
Tasks are strictly organized by user story (US1 through US9) in priority order (P1, P2, P3) to enable independent implementation, testing, and verified MVP delivery.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with exact file path`
- **[P]**: Parallelizable (different files, no direct dependencies on incomplete tasks)
- **[Story]**: User story mapping (e.g. `[US1]`, `[US2]`, `[US3]`)
- Every task includes an explicit action and exact project-relative file path.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Scaffolding workspace, Docker environment, and base application containers.

- [X] T001 Create project directories (`backend/app/`, `backend/uploads/`, `frontend/src/`, `docker/`) and `.env.example` in repo root
- [X] T002 Initialize FastAPI backend dependencies in `backend/requirements.txt` (`fastapi`, `uvicorn`, `sqlalchemy>=2.0`, `asyncpg`, `alembic`, `pydantic>=2.0`, `redis>=5.0`, `arq>=0.28`, `python-multipart`) verified against Conda environment `ai_bootcamp`
- [X] T003 [P] Initialize Next.js 14+ frontend with TypeScript, Tailwind CSS, Lucide React, and TanStack Query in `frontend/package.json`
- [X] T004 [P] Configure semantic design tokens (Electric Lime `--accent: 82 72% 52%`, soft slate background, obsidian dark mode) and RTL Vazirmatn font in `frontend/src/app/globals.css` matching `template/peyvand_crm.tsx`, and scaffold universal layout shell (persistent desktop sidebar + mobile Sheet/Drawer) in `frontend/src/components/layout/shell.tsx`
- [X] T005 [P] Setup `docker-compose.yml` for PostgreSQL 16 (port 5432) and Redis 7 (port 6379) with persistent volumes and healthchecks

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core database connections, Redis caching, async queue workers, pagination wrappers, and base API middleware.

**⚠️ CRITICAL**: No user story implementation can proceed until this phase completes.

- [X] T006 Setup SQLAlchemy 2.0 async engine, base model with timestamp mixins (`created_at`, `updated_at`, `deleted_at`), and DB session dependency in `backend/app/core/database.py` and configure `backend/alembic/env.py`
- [X] T007 [P] Implement Redis client manager for OTP and rate-limiting (`get_redis`) in `backend/app/core/redis.py`
- [X] T008 [P] Configure ARQ async background worker connection and settings in `backend/app/workers/worker.py`
- [X] T009 [P] Configure Pydantic v2 base schemas, generic `PaginatedResponse[T]` wrapper (`items: List[T]`, `total: int`, `page: int`, `page_size: int`, `total_pages: int`), CORS, and global exception handlers in `backend/app/main.py`
- [X] T010 [P] Implement frontend API client with JWT interceptor, TanStack Query provider, and base fetch wrapper in `frontend/src/lib/api.ts`

**Checkpoint**: Core foundation ready. User story implementation can now begin.

---

## Phase 3: User Story 1 - Secure OTP Login & Strict 3-Tier RBAC (Priority: P1) 🎯 MVP

**Goal**: Secure mobile OTP authentication via Redis with JWT token generation, admin approval queue for new registrations, and strict 3-tier role enforcement (`admin`, `sales_manager`, `sales_agent`).

**Independent Test**: Request an OTP for a mobile number, verify code stored in Redis, receive JWT token, and verify that `sales_agent` receives 403 on manager endpoints while `sales_manager` succeeds.

- [X] T011 [P] [US1] Create `User` SQLAlchemy model with columns (`id UUID PK`, `phone VARCHAR(15) UNIQUE NOT NULL`, `full_name VARCHAR(100) NOT NULL`, `email VARCHAR(255) UNIQUE NULLABLE`, `role user_role NOT NULL DEFAULT 'sales_agent'`, `is_active BOOLEAN NOT NULL DEFAULT FALSE`) in `backend/app/models/user.py`
- [X] T012 [P] [US1] Implement OTP generation, Redis storage (`otp:{phone}` with `EX 120`, max 3 attempts), and rate limiter (`otp_rate:{phone}` max 5 requests per 10 mins) in `backend/app/services/otp_service.py`
- [X] T013 [P] [US1] Implement JWT token creation (access token 60m TTL + refresh token 7d TTL) and decoding with HS256 in `backend/app/core/security.py`
- [X] T014 [US1] Implement FastAPI RBAC dependencies (`get_current_user`, `require_role(["admin", "sales_manager"])`, `check_record_access`) in `backend/app/api/deps.py`
- [X] T015 [US1] Implement auth endpoints (`POST /auth/otp/request`, `POST /auth/otp/verify`, `GET /auth/me`) handling new user registration with inactive state (`is_active = False`) and admin approval queue in `backend/app/api/auth.py`
- [X] T016 [P] [US1] Build Persian OTP Login UI using shadcn `Card`, `Input`, `Button`, and Vazirmatn typography in `frontend/src/app/(auth)/login/page.tsx`
- [X] T017 [US1] Build Auth context provider with JWT storage, user profile state, and role-based route protection in `frontend/src/lib/auth-context.tsx`
- [X] T018 [US1] Write automated pytest tests for OTP request/verify, Redis TTL expiration, attempt throttling, and 403 Forbidden enforcement in `backend/tests/test_auth_rbac.py`

**Checkpoint**: User Story 1 complete. Full authentication and role security operational (MVP).

---

## Phase 4: User Story 2 - Customer & Organization Management (Priority: P1)

**Goal**: Manage individual customers and organizations with unified `/customers` tabbed navigation, strict phone deduplication, interaction timeline logging, and role-scoped ownership.

**Independent Test**: Create a customer, update contact details via granular PATCH, verify unique phone constraint, and confirm sales agents see only their own assigned customers.

- [X] T019 [P] [US2] Create `Customer` (`id UUID PK`, `name VARCHAR(150) NOT NULL`, `phone VARCHAR(20) UNIQUE NOT NULL`, `email VARCHAR(255)`, `company_id UUID FK NULLABLE`, `source VARCHAR(100) DEFAULT 'Direct'`, `owner_id UUID FK NOT NULL`, `tags TEXT[] DEFAULT '{}'`, `custom_fields JSONB DEFAULT '{}'`, `deleted_at TIMESTAMPTZ`) and `Company` models in `backend/app/models/customer.py`
- [X] T020 [P] [US2] Implement Customer & Company service with phone deduplication, owner assignment, timeline event generation, and soft-delete filtering in `backend/app/services/customer_service.py`
- [X] T021 [US2] Implement REST API router `/customers` with standardized offset pagination (`PaginatedResponse[CustomerResponse]`), granular partial updates (`PATCH /customers/{id}` via `model_dump(exclude_unset=True)`), and role scoping in `backend/app/api/customers.py`
- [X] T022 [P] [US2] Register shadcn/ui components (`table`, `badge`, `dialog`, `dropdown-menu`, `tabs`, `pagination`, `select`, `input`) in `frontend/src/components/ui/`
- [X] T023 [US2] Build unified Customer management page with tabs for "اشخاص حقیقی" and "شرکت‌ها و سازمان‌ها", search, tag filters, and pagination bar in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T024 [US2] Build Customer detail profile drawer with contact editing, company linking, and chronological interaction timeline in `frontend/src/components/customers/customer-profile-sheet.tsx`

**Checkpoint**: Customer and Organization management functional with tabbed views and role isolation.

---

## Phase 5: User Story 3 - Lead Management, Dedup & Conversion (Priority: P1)

**Goal**: Full Lead lifecycle (`NEW` → `CONTACTED` → `QUALIFIED` → `CONVERTED` / `LOST`), duplicate phone prevention against both Leads and Customers with direct Deal creation alert, Round-Robin distribution, and atomic conversion.

**Independent Test**: Ingest a lead, verify duplicate phone block (both against leads and customers), transition through qualification, and execute atomic conversion to create Customer and optional Deal.

- [X] T025 [P] [US3] Create `Lead` SQLAlchemy model (`id UUID PK`, `full_name VARCHAR(150) NOT NULL`, `phone VARCHAR(20) UNIQUE NOT NULL`, `email VARCHAR(255)`, `company_name VARCHAR(150)`, `source VARCHAR(100) DEFAULT 'Manual'`, `status lead_status DEFAULT 'new'`, `priority lead_priority DEFAULT 'medium'`, `assigned_to_id UUID FK`, `converted_customer_id UUID FK`, `deleted_at TIMESTAMPTZ`) in `backend/app/models/lead.py`
- [X] T026 [P] [US3] Implement Lead service with phone uniqueness validation, Customer cross-dedup checking (`PHONE_EXISTS_AS_CUSTOMER`), Round-Robin auto-distribution, and atomic conversion transaction in `backend/app/services/lead_service.py`
- [X] T027 [US3] Implement Leads API router (`GET /leads`, `POST /leads`, `PATCH /leads/{id}`, `POST /leads/{id}/convert`) with `PaginatedResponse[LeadResponse]` in `backend/app/api/leads.py`
- [X] T028 [US3] Build Leads dashboard with priority/status badges, source filters, agent filters, and pagination controls in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T029 [US3] Build Lead creation modal with Customer cross-dedup alert banner (offering direct "ایجاد معامله جدید" action) and Lead Conversion dialog with optional Deal creation toggle in `frontend/src/components/leads/lead-convert-dialog.tsx`

**Checkpoint**: Leads lifecycle complete with intelligent deduplication, Round-Robin, and atomic conversion.

---

## Phase 6: User Story 4 - Visual Sales Pipeline / Kanban (Priority: P1)

**Goal**: Interactive Kanban pipeline board with customizable stages, drag-and-drop transitions, touch-friendly dual-mode mobile interaction (long-press drag + card quick buttons), multi-currency (`TOMAN`, `USD`, `EUR`), rotten deal indicators, and mandatory lost reasons.

**Independent Test**: Drag a deal between stages, verify stage update and column monetary recalculations, verify sales agents see only their own deals, and verify lost reason modal triggers on `LOST`.

- [X] T030 [P] [US4] Create `Pipeline`, `PipelineStage` (`title VARCHAR(100)`, `order_index INT`, `win_probability INT DEFAULT 10`, `rotten_days INT NOT NULL DEFAULT 7`, `color_token VARCHAR(50)`), and `Deal` (`value NUMERIC(15, 2) NOT NULL DEFAULT 0`, `currency currency_code NOT NULL DEFAULT 'TOMAN'`, `status deal_status DEFAULT 'open'`, `lost_reason_category VARCHAR(100)`, `lost_reason_notes TEXT`, `deleted_at TIMESTAMPTZ`) models in `backend/app/models/deal.py`
- [X] T031 [US4] Implement Deals service with column value aggregation by currency, rotten deal detection (`last_activity > rotten_days`), and lost reason audit logging in `backend/app/services/deal_service.py`
- [X] T032 [US4] Implement Deals API router (`GET /deals/pipeline/{id}`, `PATCH /deals/{id}/stage`, `PATCH /deals/{id}`) with role-scoped querying in `backend/app/api/deals.py`
- [X] T033 [US4] Build interactive Kanban pipeline board with column monetary summaries, stale deal warning badges, and mobile long-press drag and drop in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T034 [US4] Build Deal quick-create dialog, deal detail drawer, and mandatory Lost Reason selection modal in `frontend/src/components/deals/deal-sheet.tsx`

**Checkpoint**: Pipeline Kanban board operational with touch support, rotten indicators, and lost reason tracking.

---

## Phase 7: User Story 5 - Tasks, Activities & Notifications (Priority: P2)

**Goal**: Task and calendar scheduling (Calls, Meetings, Tasks, Notes) with due date alerts, UTC-to-Jalali conversion, and real-time in-app notification short polling (30–45s).

**Independent Test**: Schedule a task for a customer, verify it appears in the Jalali calendar, and verify the notification bell endpoint polls and returns due task alerts.

- [X] T035 [P] [US5] Create `Activity` SQLAlchemy model (`id UUID PK`, `title VARCHAR(200) NOT NULL`, `type activity_type DEFAULT 'task'`, `due_date TIMESTAMPTZ NOT NULL`, `is_done BOOLEAN DEFAULT FALSE`, `assigned_to_id UUID FK NOT NULL`, `customer_id UUID FK`, `deal_id UUID FK`, `lead_id UUID FK`, `note TEXT`, `deleted_at TIMESTAMPTZ`) in `backend/app/models/activity.py`
- [X] T036 [US5] Implement Activity service and API router (`GET /activities`, `POST /activities`, `PATCH /activities/{id}`) with date-range filters and granular PATCH in `backend/app/api/activities.py`
- [X] T037 [US5] Implement Notification short polling endpoint (`GET /api/v1/notifications/poll`) returning unread due tasks and stale deal alerts in `backend/app/api/notifications.py`
- [X] T038 [US5] Build Tasks & Calendar interface with Jalali Month, Week, and Day views and task completion checkboxes in `frontend/src/app/(dashboard)/calendar/page.tsx`
- [X] T039 [US5] Build Header Notification Bell component with TanStack Query 35s short polling, badge counter, and Toast alerts in `frontend/src/components/layout/notification-bell.tsx`

**Checkpoint**: Calendar, task tracking, and notification bell polling active.

---

## Phase 8: User Story 6 - Sales Manager Analytics & Leaderboard (Priority: P2)

**Goal**: Executive dashboard for Sales Managers displaying company-wide KPIs (new leads, won revenue, win rate) and balanced 4-metric Agent Performance Leaderboard (strictly 403 for sales agents).

**Independent Test**: Query manager analytics endpoints with manager token, verify accurate aggregations and 4-metric ranking, and verify sales agents receive 403 Forbidden.

- [X] T040 [US6] Implement manager KPI aggregation queries and 4-metric agent performance calculator (Won Revenue, Won Deals, Win Rate %, Completed Activities) in `backend/app/services/reporting_service.py`
- [X] T041 [US6] Implement Reporting router (`GET /reporting/kpi`, `GET /reporting/agent-performance`) with `require_role(["admin", "sales_manager"])` guard in `backend/app/api/reporting.py`
- [X] T042 [US6] Build Sales Manager Dashboard with KPI cards, revenue trend charts, and sortable Agent Leaderboard table in `frontend/src/app/(dashboard)/reporting/page.tsx`

**Checkpoint**: Manager reporting dashboard complete with strict RBAC boundary.

---

## Phase 9: User Story 7 - Messaging & Campaigns with Async Redis Queue (Priority: P2)

**Goal**: Marketing campaign engine (SMS & Email) with multi-criteria audience segmentation, live recipient count preview, and async dispatch via ARQ queue worker with 3-stage exponential backoff.

**Independent Test**: Create a campaign with audience filters, verify live recipient calculation, click Launch, and verify jobs are processed in the Redis worker with delivery logs updated.

- [X] T043 [P] [US7] Create `Campaign` (`channel campaign_channel`, `template_content TEXT`, `target_filter JSONB`, `status campaign_status DEFAULT 'draft'`, `total_recipients INT DEFAULT 0`, `sent_count INT DEFAULT 0`) and `CampaignLog` models in `backend/app/models/campaign.py`
- [X] T044 [US7] Implement async ARQ worker jobs (`send_sms_task`, `send_email_task`, `dispatch_campaign_batch`) with 3-stage exponential backoff retry and mock sandbox logging in `backend/app/workers/tasks.py`
- [X] T045 [US7] Implement Campaigns API router (`POST /campaigns`, `POST /campaigns/{id}/launch`, `GET /campaigns/preview-count`) with audience query evaluator in `backend/app/api/campaigns.py`
- [X] T046 [US7] Build Campaign Builder UI with message template editor, audience filter builder, live recipient counter, and dispatch progress bar in `frontend/src/app/(dashboard)/campaigns/page.tsx`

**Checkpoint**: Async marketing campaigns executing through Redis worker without blocking web server.

---

## Phase 10: File Attachments (FR-020) & Trash Bin (FR-016) (Priority: P2)

**Goal**: Secure local file storage (`backend/uploads/`) for Customers, Deals, and Activities (10MB limit, MIME check) and Trash Bin management for soft-deleted records with manual restore and permanent purge.

**Independent Test**: Upload a 5MB PDF attachment to a deal, download it with authorization, soft-delete the deal, verify it appears in Trash Bin, and test restore/purge actions.

- [X] T047 [P] [FR-020] Create `Attachment` SQLAlchemy model (`id UUID PK`, `file_name VARCHAR(255)`, `file_path VARCHAR(500)`, `file_size INT`, `mime_type VARCHAR(100)`, `entity_type attachment_entity_type`, `entity_id UUID`, `uploaded_by_id UUID FK`, `created_at TIMESTAMPTZ`) in `backend/app/models/attachment.py`
- [X] T048 [FR-020] Implement Attachments router (`POST /attachments/upload`, `GET /attachments/{id}/download`, `DELETE /attachments/{id}`) with 10MB size validation, MIME verification, and record-ownership authorization in `backend/app/api/attachments.py`
- [X] T049 [FR-016] Implement Trash Bin router (`GET /trash`, `POST /trash/{entity_type}/{id}/restore`, `DELETE /trash/{entity_type}/{id}/purge`) with admin/manager guard in `backend/app/api/trash.py`
- [X] T050 [FR-016/020] Build Attachment upload widget and Trash Bin management page with restore and purge action buttons in `frontend/src/app/(dashboard)/trash/page.tsx`

**Checkpoint**: File attachments and Trash Bin operations fully verified.

---

## Phase 11: User Story 8 - Automation Builder (Priority: P3 - Bonus)

**Goal**: Event-driven Automation Rule Builder (Triggers, Conditions, Actions) executing automated tasks via background queue with 3-level recursion depth limit and rate limiting.

**Independent Test**: Create rule `On Lead Created -> Condition: Source == Website -> Action: Send SMS`, trigger lead creation, and verify automated action runs via ARQ queue.

- [X] T051 [P] [US8] Create `AutomationRule` model (`name VARCHAR(150)`, `event_trigger VARCHAR(100)`, `conditions JSONB`, `actions JSONB`, `is_active BOOLEAN`) and execution engine with 3-depth recursion limiter and rate limiter in `backend/app/services/automation_service.py`
- [X] T052 [US8] Implement Automations API router (`GET /automations`, `POST /automations`, `PATCH /automations/{id}`) in `backend/app/api/automations.py`
- [X] T053 [US8] Build visual Automation Rule Builder interface with trigger dropdowns, condition rows, and action configurators in `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: Automation builder creating and dispatching event-driven background tasks safely.

---

## Phase 12: User Story 9 - LangGraph AI Assistant with Generative UI (Priority: P3 - High Impact)

**Goal**: Intelligent CRM Assistant powered by LangChain/LangGraph streaming interactive shadcn/ui Generative UI widgets in a floating Sheet drawer with Human-in-the-Loop approvals for mutations.

**Independent Test**: Ask the AI "Show me high-priority leads from Instagram", verify LangGraph executes tool call, and verify chat renders interactive `<GenerativeLeadCardList>` with action buttons.

- [X] T054 [P] [US9] Implement CRM agent tool functions (`search_leads_tool`, `get_kpi_tool`, `create_task_tool`) with role verification in `backend/app/ai/tools.py`
- [X] T055 [US9] Construct LangGraph StateGraph agent with conversation memory, intent classifier, tool execution node, and multi-provider LLM adapter (Gemini/OpenAI/Mock) in `backend/app/ai/agent.py`
- [X] T056 [US9] Implement AI chat streaming endpoint (`POST /api/v1/ai/chat`) emitting structured Generative UI widget payloads in `backend/app/api/ai_agent.py`
- [X] T057 [P] [US9] Create Generative UI widget components (`GenerativeLeadCardList`, `GenerativeMetricWidget`, `GenerativeActionCard`) using shadcn primitives and theme tokens in `frontend/src/components/generative-ui/`
- [X] T058 [US9] Build floating action button and Sheet drawer AI Assistant in `frontend/src/components/assistant/ai-assistant-drawer.tsx` with streaming message support and Human-in-the-Loop action triggers

**Checkpoint**: LangGraph agent and Generative UI widgets functioning seamlessly in floating drawer.

---

## Phase 13: Polish, Testing & Seed Data

**Purpose**: Verification, comprehensive seed data, and end-to-end validation.

- [X] T059 [P] Create initial database seed script (`backend/app/initial_data.py`) with admin (`09121234567`), sales manager (`09129876543`), sales agents, default pipelines with stages, and realistic Persian demo leads and deals
- [X] T060 Run comprehensive RBAC security test suite verifying role boundaries and 403 responses across all routers in `backend/tests/test_auth_rbac.py`
- [X] T061 Verify full container orchestration via `docker compose up` and validate quickstart workflow end-to-end

---

## Phase 14: Data Import/Export (FR-017) & Final Convergence

**Purpose**: Implement bulk CSV data export and import for Leads, Customers, and Deals with strict RBAC restrictions and schema validation.

- [X] T062 [P] Implement bulk CSV data export endpoints for Leads, Customers, and Deals restricted to admin and sales_manager in `backend/app/api/leads.py`, `backend/app/api/customers.py`, and `backend/app/api/deals.py` per FR-017
- [X] T063 [P] Implement bulk CSV data import endpoints with format validation (headers: `full_name`, `phone`, `email`, `company`, `source`) and phone deduplication for Leads and Customers in `backend/app/api/leads.py` and `backend/app/api/customers.py` per FR-017
- [X] T064 Add CSV Export button and CSV Import modal dialog with standard template download (headers: `full_name`, `phone`, `email`, `company`, `source`) to Leads and Customers pages for managers/admins in `frontend/src/app/(dashboard)/leads/page.tsx` and `frontend/src/app/(dashboard)/customers/page.tsx` per FR-017

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Independent — start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories.
- **User Story 1 (Phase 3 - MVP)**: Depends on Phase 2 — unlocks authentication and role tokens.
- **User Story 2 & 3 (Phases 4 & 5)**: Depend on Phase 3 (Auth/User model).
- **User Story 4 (Phase 6 - Kanban)**: Depends on Customers (Phase 4).
- **User Story 5 (Phase 7 - Tasks)**: Depends on Leads, Customers, Deals (Phases 4, 5, 6).
- **User Story 6 (Phase 8 - Reporting)**: Depends on Deals and Activities (Phases 6, 7).
- **User Story 7 (Phase 9 - Campaigns)**: Depends on ARQ Worker (Phase 2) and Audience entities (Phases 4, 5).
- **Attachments & Trash (Phase 10)**: Depends on Core Entities (Phases 4, 5, 6).
- **User Story 8 (Phase 11 - Automations)**: Depends on ARQ Worker (Phase 2) and Events.
- **User Story 9 (Phase 12 - AI Agent)**: Depends on CRM Tools (Phases 4, 5, 6, 7, 8).
- **Polish & Testing (Phase 13)**: Depends on all prior phases.
- **Data Import/Export & Convergence (Phase 14)**: Depends on Leads, Customers, Deals (Phases 4, 5, 6).

### Parallel Execution Opportunities
- `T003`, `T004`, `T005` in Phase 1 can be developed in parallel.
- `T007`, `T008`, `T009`, `T010` in Phase 2 can run in parallel once DB session is structured.
- Within User Stories, frontend UI components marked `[P]` can be built in parallel with backend models.
- In Phase 14, backend export (`T062`) and backend import (`T063`) can be implemented in parallel.

---

## Implementation Strategy

### MVP Delivery (Phases 1, 2, and 3)
1. Complete Phase 1 (Setup) and Phase 2 (Foundational).
2. Complete Phase 3 (User Story 1 - OTP Auth & Strict 3-Tier RBAC).
3. **Validate**: Test OTP verification, Redis TTL, and 403 Forbidden enforcement.

### Incremental Feature Rollout
1. Deliver Leads & Customers (US2/3) -> CRM contact management active.
2. Deliver Visual Kanban Pipeline (US4) -> Sales opportunity tracking active.
3. Deliver Tasks, Calendar & Notifications (US5) -> Daily sales rep workflows active.
4. Deliver Manager Reporting & Leaderboard (US6) -> Management oversight enabled.
5. Deliver Campaigns & Automations (US7/8) -> Marketing and async engine active.
6. Deliver LangGraph AI & Generative UI (US9) -> Intelligent assistant active.
7. Deliver Data Import/Export (Phase 14) -> Enterprise bulk operations active.
