# Tasks: Role-Based Analytics, Interactive Visual Charts & System Settings

**Input**: Design documents from `/specs/013-role-analytics-charts/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/reporting-api.md`, `quickstart.md`)

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/`

**Tests**: Tests are included for backend API contract verification, RBAC isolation per Constitution Principle III, system settings fallback verification, and quickstart validation.

**Organization**: Tasks are grouped by phase and user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Shared utilities, client-side chart export helpers, and SSE streaming hook.

- [X] T001 [P] Implement client-side SVG serialization and Canvas rasterization export utility in `frontend/src/lib/chart-export.ts`
- [X] T002 Implement reusable shadcn/ui Card wrapper with title, subtitle, date filter badge, print support, and 1-click image export action buttons using shadcn/ui Button and Lucide icons (PNG/SVG export, avoiding uninstalled DropdownMenu per Principle II & VI) in `frontend/src/components/charts/chart-card.tsx`
- [X] T003 [P] Implement real-time SSE stream hook `useReportingStream` in `frontend/src/hooks/use-reporting-stream.ts` to subscribe to coarse signals (`scope: deals|leads|activities|settings`, without entity UUIDs) and selectively invalidate only role-permitted TanStack Query caches (with graceful reconnection and fallback when Phase 2 server route is not yet mounted)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema migration, System Settings infrastructure, Pydantic schemas, and Redis Pub/Sub SSE event pipeline.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Create database migration `backend/alembic/versions/0005_user_monthly_quota_and_system_settings.py` adding `monthly_quota` column as `sa.Numeric(precision=15, scale=2), nullable=True` to `users`, creating `system_settings` table (columns: `id`, `key`, `value` JSONB, `description`, `created_at`, `updated_at`, `updated_by_id`), unique index on `key`, and seeding `key='default_monthly_quota'` (`{"amount": 50000000.0, "currency": "toman"}`) with working `upgrade()` and `downgrade()`
- [X] T005 Update User model in `backend/app/models/user.py` adding `monthly_quota: Mapped[float | None] = mapped_column(Numeric(15, 2), nullable=True, default=None)`
- [X] T006 Create `SystemSetting` model in `backend/app/models/system_setting.py` and register it in `backend/app/models/__init__.py`
- [X] T007 Update user schemas in `backend/app/schemas/auth.py` adding `monthly_quota: Optional[float] = Field(None, gt=0, le=1_000_000_000_000)` to `UserResponse` and `UserUpdateRequest`, update `UserService.get_all_users()` in `backend/app/services/user_service.py` to map `monthly_quota=u.monthly_quota`, and update `GET /api/v1/auth/me` (and `approve_user`) in `backend/app/api/auth.py` to map `monthly_quota=current_user.monthly_quota` in `UserResponse` instantiation
- [X] T008 [P] Create `SystemSettingResponse` and `SystemSettingUpdateRequest` schemas in `backend/app/schemas/system_setting.py`
- [X] T009 [P] Create reporting analytics schemas in `backend/app/schemas/reporting.py` defining `FunnelStageResponse`, `PipelineFunnelResponse`, `StageHealthMetric`, `PipelineHealthResponse`, `LostReasonMetric`, `LeadSourceMetric`, `PersonalTargetResponse`, `AgentActivityBreakdownResponse`, `AdminExecutiveResponse`, `AgentPerformanceMetric`, `UserQuotaUpdateRequest`, and `UserQuotaResponse`
- [X] T010 Implement `SystemSettingService` with Redis caching (`system_settings:*`) for reading and updating settings in `backend/app/services/system_setting_service.py` with Persian user error messages (`detail="تنظیمات مورد نظر یافت نشد"`)
- [X] T011 Implement Redis Pub/Sub event publishing helper for channel `reporting:events` wrapped in `try/except` with `logger.warning` so database mutations never fail on Redis connectivity issues (fault isolation per Ponytail philosophy), and integrate across existing `backend/app/services/reporting_service.py` (augmenting existing file), `backend/app/services/deal_service.py`, `backend/app/services/activity_service.py`, `backend/app/services/lead_service.py`, and `backend/app/services/system_setting_service.py`
- [X] T012 Implement SSE streaming endpoint `GET /api/v1/reporting/stream` using FastAPI `StreamingResponse` in `backend/app/api/reporting.py` with client disconnect polling (`await request.is_disconnected()`) and `finally` block cleanup to unsubscribe from Redis Pub/Sub channel and prevent connection leaks
- [X] T013 Expose System Settings API `GET /api/v1/admin/settings` and `PUT /api/v1/admin/settings/{key}` guarded by `require_role([UserRole.ADMIN])` in `backend/app/api/system_settings.py` with Persian user error messages (`detail="تنظیمات سیستمی مورد نظر یافت نشد"`, `detail="دسترسی غیرمجاز"`) and mount in `backend/app/main.py`

**Checkpoint**: Foundation ready - User Story implementation can now proceed in parallel.

---

## Phase 3: User Story 1 - Sales Manager Pipeline Funnel & Team Performance Charts (Priority: P1) 🎯 MVP

**Goal**: Deliver interactive sales funnel with pass-through/drop-off rates, rotting deal indicators, and comparative agent performance chart for sales managers and admins.

**Independent Test**: Login as `sales_manager` or `admin`, view interactive FunnelChart and comparative BarChart on `/dashboard` and `/reporting`, hover for Persian tooltips, and click a stage to navigate to filtered deals in `/pipeline`.

### Tests for User Story 1

- [X] T014 [US1] Create automated contract & RBAC security test in `backend/tests/test_reporting_analytics.py` validating `/reporting/funnel`, `/reporting/pipeline-health`, and `/reporting/team-performance` return 200 for manager/admin and strictly 403 Forbidden for sales agent

### Implementation for User Story 1

- [X] T015 [US1] Implement `get_pipeline_funnel(pipeline_id, from_date, to_date)` normalizing date inputs with `ensure_utc` (UTC-aware datetime handling per Codebase Guidelines) and calculating deals count, total value, pass-through rate, and drop-off rate in `backend/app/services/reporting_service.py`
- [X] T016 [US1] Implement `get_pipeline_health(pipeline_id)` normalizing timestamps with `ensure_utc` / `datetime.now(timezone.utc)` and calculating rotten deals count and value per stage based on `stage.rotten_days` in `backend/app/services/reporting_service.py`
- [X] T016b [US1] Implement `get_team_performance(from_date, to_date)` normalizing date inputs with `ensure_utc` and calculating comparative agent revenue, won deals count, and activity volume in `backend/app/services/reporting_service.py`
- [X] T017 [US1] Expose `GET /api/v1/reporting/funnel`, `GET /api/v1/reporting/pipeline-health`, and `GET /api/v1/reporting/team-performance` protected by `require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])` in `backend/app/api/reporting.py` with Persian user error messages (`detail="کاریز مورد نظر یافت نشد"`)
- [X] T018 [P] [US1] Build native SVG FunnelChart component with stages, value labels, drop-off percentages, hover tooltip, click-to-filter handler (navigating to `/pipeline?stage_id=...`), ARIA accessibility roles (`role="img"`), and minimum 44x44px touch targets on interactive points/wedges in `frontend/src/components/charts/funnel-chart.tsx`
- [X] T019 [P] [US1] Build native SVG comparative BarChart component for agent revenue and activities comparison with hover tooltip, click handler (navigating to filtered deals or activities), ARIA roles, and minimum 44x44px touch targets in `frontend/src/components/charts/bar-chart.tsx`
- [X] T020 [US1] Integrate live sales funnel widget, comparative team performance chart, and `useReportingStream()` real-time hook into Sales Manager view in `frontend/src/app/(dashboard)/dashboard/page.tsx`

**Checkpoint**: At this point, User Story 1 is fully functional and delivers an independently testable MVP.

---

## Phase 4: User Story 2 - Sales Agent Personal Target Progress & Activity Breakdown (Priority: P1)

**Goal**: Provide sales agents with a personal quota progress gauge (Target vs Actual), active deals stage distribution donut, and daily/weekly activity breakdown while strictly isolating company-wide financial totals.

**Independent Test**: Login as `sales_agent`, observe personal target gauge (e.g. 70% completed), personal deals donut chart, and activity breakdown on `/dashboard` without any exposure to other agents' figures.

### Tests for User Story 2

- [X] T021 [US2] Create tests in `backend/tests/test_reporting_analytics.py` and `backend/tests/test_system_settings.py` verifying `/reporting/personal-target` returns only the agent's quota, falls back to `system_settings.default_monthly_quota` when quota is null, and dedicated endpoint `PUT /api/v1/reporting/users/{user_id}/quota` updates quota properly with `[ADMIN, SALES_MANAGER]` role guard while rejecting non-manager users, preventing privilege escalation (sales manager updating admin/manager quota rejected with 403), and returning Persian error messages
 
### Implementation for User Story 2

- [X] T022 [US2] Implement `get_personal_target(user_id)` normalizing current month boundaries with `ensure_utc` / `datetime.now(timezone.utc)`, calculating won revenue in current month (in Toman), fetching fallback quota from `SystemSettingService.get_default_monthly_quota()` (defaulting to 50,000,000 تومان), progress %, days remaining, and deterministic status (`achieved` if won >= quota, `on_track` if progress % >= days_passed/days_in_month * 100, else `behind`; days_passed 1-indexed) in `backend/app/services/reporting_service.py`
- [X] T023 [US2] Implement `get_agent_activity_breakdown(user_id, from_date, to_date)` calculating counts of calls, meetings, tasks, notes, completed, and overdue in `backend/app/services/reporting_service.py`
- [X] T024 [US2] Expose `GET /api/v1/reporting/personal-target` and `GET /api/v1/reporting/my-activity-breakdown` in `backend/app/api/reporting.py`
- [X] T025 [US2] Implement dedicated endpoint `PUT /api/v1/reporting/users/{user_id}/quota` guarded by `require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])` in `backend/app/api/reporting.py` enforcing RBAC boundary (restricting `sales_manager` callers to only update quotas for users with role `sales_agent`, returning 403 `detail="مدیر فروش صرفاً مجاز به تعیین سهمیه کارشناسان فروش است"` on violation, and 404 `detail="کاربر مورد نظر یافت نشد"` if user missing), and update `backend/app/services/user_service.py` ensuring `PATCH /api/v1/auth/users/{user_id}` remains strictly Admin-only
- [X] T026 [P] [US2] Build native SVG GaugeChart component displaying radial/semi-circular target progress percentage and won value with ARIA accessibility roles and minimum 44x44px touch padding in `frontend/src/components/charts/gauge-chart.tsx`
- [X] T027 [P] [US2] Build native SVG DonutChart component with center total display, stage slices, hover tooltip, click callback for slice filtering, ARIA accessibility roles, and minimum 44x44px touch targets in `frontend/src/components/charts/donut-chart.tsx`
- [X] T028 [US2] Integrate personal target gauge, my deals donut chart (derived client-side from agent's deals query), activity breakdown, and `useReportingStream()` real-time hook into Sales Agent view in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T029 [US2] Create shared modal component `frontend/src/components/analytics/edit-user-quota-modal.tsx` with monthly quota input field using `MoneyField` and shadcn/ui Dialog, embed into user edit dialog in `frontend/src/app/(dashboard)/admin/users/page.tsx` for Admins, and provide an action in Manager dashboard allowing Sales Managers to update agent quotas via `PUT /api/v1/reporting/users/{user_id}/quota` without requiring access to `/admin/users`

**Checkpoint**: At this point, User Stories 1 AND 2 are functional with strict RBAC segregation.

---

## Phase 5: User Story 3 - Comprehensive Multi-Tab Visual Reporting Suite (Priority: P2)

**Goal**: Transform `/reporting` into a multi-tab analytics center with Pipeline & Sales, Team Leaderboard, and Lead Sources tabs featuring Donut charts for lost reasons, Lead source conversion charts, and 1-click PNG/SVG image export.

**Independent Test**: Navigate to `/reporting` as manager/admin, switch tabs, change Shamsi date range filters, hover on data points for tooltips, and click the image export button on each chart card to download PNG/SVG files.

### Tests for User Story 3

- [X] T029b [US3] Create automated RBAC security tests in `backend/tests/test_reporting_analytics.py` verifying `/reporting/lost-reasons` and `/reporting/lead-sources` return 200 for manager/admin and strictly 403 Forbidden for sales_agent with Persian error message

### Implementation for User Story 3

- [X] T030 [US3] Implement `get_lost_reasons_breakdown(from_date, to_date)` normalizing date inputs with `ensure_utc` and calculating reason count (aggregating `Deal.lost_reason_category`), lost value, and percentage in `backend/app/services/reporting_service.py`
- [X] T031 [US3] Implement `get_lead_sources_distribution(from_date, to_date)` normalizing date inputs with `ensure_utc` and calculating total leads, converted leads, and conversion rate per source in `backend/app/services/reporting_service.py`
- [X] T032 [US3] Expose `GET /api/v1/reporting/lost-reasons` and `GET /api/v1/reporting/lead-sources` protected by `require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])` in `backend/app/api/reporting.py` returning 403 Forbidden with Persian detail (`detail="دسترسی غیرمجاز"`) for sales agents
- [X] T033 [P] [US3] Build modular native SVG TrendAreaChart component supporting multiple smooth curves, grid lines, interactive hover tooltip, point click-to-filter callback, ARIA accessibility roles (`role="img"`), and minimum 44x44px touch targets in `frontend/src/components/charts/trend-area-chart.tsx`
- [X] T034 [US3] Refactor `frontend/src/app/(dashboard)/reporting/page.tsx` into 3 shadcn/ui Tabs ("تحلیل کاریز و فروش", "عملکرد تیم و کارشناسان", "تحلیل سرنخ‌ها و بازاریابی"), embedding FunnelChart, TrendAreaChart, DonutChart, ChartCard image download buttons, click-to-filter routing (`/pipeline?status=lost&lost_reason=...` and `/leads?source=...`), embedding shared `edit-user-quota-modal.tsx` in Team Performance tab (reusing shared component from T029), and mounting `useReportingStream()`, and update existing `frontend/src/app/(dashboard)/reporting/__tests__/reporting-page.test.tsx` to match ensuring all tests pass

**Checkpoint**: User Stories 1, 2, and 3 work seamlessly with full reporting tab navigation and image downloads.

---

## Phase 6: User Story 4 - System Admin Executive Overview & System Settings Management (Priority: P2)

**Goal**: Provide executive leaders and system admins with annual cumulative revenue velocity trends, platform adoption metrics (active user distribution), and system health monitors on `/dashboard`, plus company-wide default quota configuration in Admin Settings.

**Independent Test**: Login as `admin`, verify `/dashboard` presents cumulative annual revenue trends and user engagement bars; navigate to `/admin/settings` and verify changing default monthly quota takes immediate effect across new agents.

### Tests for User Story 4

- [X] T034b [US4] Create automated RBAC security test in `backend/tests/test_reporting_analytics.py` verifying `GET /api/v1/reporting/admin-executive` returns 200 for admin and strictly 403 Forbidden with Persian detail for sales_manager and sales_agent

### Implementation for User Story 4

- [X] T035 [US4] Implement `get_admin_executive_metrics()` normalizing timestamps with `ensure_utc` / `datetime.now(timezone.utc)`, calculating cumulative year-to-date revenue (using a lightweight pure-Python Jalali month helper with inline comment `# shortcut: approximates Jalali month boundaries from UTC timestamps, upgrade if cross-decade reporting needed` per Ponytail Principle VI), 7-day user activity counts, and platform health status (`system_health_status`: `healthy` if rotting ratio <15% and active users >0, `warning` between 15%-30%, `critical` if >30% or 0 active users per FR-014) in `backend/app/services/reporting_service.py`
- [X] T036 [US4] Expose `GET /api/v1/reporting/admin-executive` guarded by `require_role([UserRole.ADMIN])` in `backend/app/api/reporting.py`
- [X] T037 [US4] Integrate cumulative revenue trend area chart, user adoption engagement chart, and platform health status indicator badge/card (displaying healthy/warning/critical status per FR-014) into Admin view in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T038 [US4] Build Company Settings view in `frontend/src/app/(dashboard)/admin/settings/page.tsx` with `frontend/src/components/settings/company-settings-card.tsx` to view and update company default sales quota and system settings using shadcn/ui primitives, and update `navItems` in `frontend/src/components/layout/shell.tsx` adding `{ href: "/admin/settings", label: "تنظیمات سامانه", icon: Settings, roles: ["admin"] }` to ensure discoverability

**Checkpoint**: Admin executive dashboard and system settings provide complete bird's-eye visibility and company-wide control.

---

## Phase 7: User Story 5 - In-Context Visual Metrics for Leads and Pipeline Pages (Priority: P3)

**Goal**: Display compact, non-intrusive micro-charts and summary metric bars directly above the Kanban pipeline board and Leads table without issuing 403-forbidden reporting requests for sales agents.

**Independent Test**: Navigate to `/pipeline` as sales agent or manager and verify the compact stage value distribution bar and rotten deals alert computed from parent board data; navigate to `/leads` and verify the lead status distribution bar.

### Implementation for User Story 5

- [X] T039 [P] [US5] Build compact in-context metrics bar component displaying stage value breakdown and rotting count from props (`PipelineBoardResponse`) with click-to-filter stage callbacks in `frontend/src/app/(dashboard)/pipeline/components/pipeline-metrics-bar.tsx`
- [X] T040 [US5] Embed `PipelineMetricsBar` above Kanban board columns passing data props from `usePipeline` in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T041 [P] [US5] Build compact in-context leads distribution bar component displaying lead status ratios (calculated client-side from parent table `leads` query cache) and source ratios in `frontend/src/app/(dashboard)/leads/components/leads-metrics-bar.tsx`
- [X] T042 [US5] Embed `LeadsMetricsBar` above leads table passing active leads query data in `frontend/src/app/(dashboard)/leads/page.tsx`

**Checkpoint**: All 5 user stories are completely implemented and integrated across the CRM.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gates, static analysis, styling consistency, and end-to-end verification.

- [X] T043 [P] Verify Constitution Principle II across all new `.tsx` files ensuring zero raw/plain HTML tags (`<(button|input|select|textarea|table|tr|td|th|tbody|thead|tfoot|dialog)\b`), zero hardcoded hex colors (`#[0-9a-fA-F]{3,8}`) in `frontend/src/components/charts/`, and 100% shadcn/ui primitive and semantic design token compliance
- [X] T044 [P] Verify Vazirmatn font styling and Persian digit formatting (`toPersianDigits`, `formatMoney`, `ss01`) across all chart labels, axes, and tooltips in `frontend/src/components/charts/`
- [X] T045 Run frontend typecheck (`npm run typecheck --prefix frontend`) and linting (`npm run lint --prefix frontend`) ensuring 0 errors
- [X] T046 Run frontend unit and component tests (`npm test --prefix frontend`) ensuring all tests pass, including empty state rendering (`[]`), zero-data handling, and skeleton loaders preventing Layout Shift
- [X] T046b [P] Author frontend unit tests under `frontend/src/components/charts/__tests__/` verifying SVG vector calculations (<10ms), zero-data/empty states (`[]`), ARIA roles (`role="img"`), and click callbacks for the 6 new SVG chart components using Vitest and React Testing Library per plan.md:29
- [X] T047 Run full backend automated test suite (`pytest backend/tests/`) to verify zero regressions across existing customer/deal/auth suites as well as `test_reporting_analytics.py` and `test_system_settings.py`, ensuring 100% green status per Codebase Gates
- [X] T048 Execute quickstart validation scenarios from `specs/013-role-analytics-charts/quickstart.md` across mobile (375px) and desktop viewports, verifying minimum 44x44px touch targets on interactive SVG chart elements (E2), verifying SVG vector calculation latency under 10ms, initial chart render latency under 200ms using DevTools performance profiling (E3), and network query-to-display cycle under 500ms per SC-003

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion - BLOCKS all user stories.
- **User Story 1 (Phase 3 - P1 MVP)**: Depends on Phase 2 - delivers primary sales funnel and comparative charts.
- **User Story 2 (Phase 4 - P1)**: Depends on Phase 2 - delivers sales agent personal target progress, fallback quota, and user quota management.
- **User Story 3 (Phase 5 - P2)**: Depends on Phases 2, 3 & 4 (requires DonutChart and shared quota edit modal from Phase 4) - delivers multi-tab reporting and image downloads.
- **User Story 4 (Phase 6 - P2)**: Depends on Phases 2 & 5 (requires TrendAreaChart from Phase 5) - delivers admin executive dashboard and system settings page.
- **User Story 5 (Phase 7 - P3)**: Depends on Phases 2 & 3 - delivers in-context micro-bars.
- **Polish (Phase 8)**: Depends on all user stories completion.

### Parallel Opportunities

- **Phase 1**: Tasks T001 and T003 can be executed in parallel (T002 follows T001).
- **Phase 2**: Tasks T008 and T009 can be executed in parallel with model/service setup (T007 follows T005).
- **Phase 3**: Tasks T018 and T019 can be executed in parallel (backend services and tests proceed sequentially on shared files).
- **Phase 4**: Tasks T026 and T027 can be executed in parallel.
- **Phase 5**: Task T033 can be built in parallel with backend endpoints.
- **Phase 7**: Tasks T039 and T041 can be built in parallel.
- **Phase 8**: Tasks T043, T044, and T046b can be executed in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (Setup) and Phase 2 (Foundational including `system_settings`).
2. Complete Phase 3 (User Story 1: Pipeline Funnel & Comparative Bar).
3. Validate User Story 1 in browser: Sales Manager can inspect live funnel and rotting deals.

### Incremental Delivery
1. Foundation + US1 (MVP): Sales Managers gain immediate visual visibility into the sales pipeline.
2. US2: Sales Agents gain personal quota tracking with system settings default and activity breakdowns.
3. US3: Management gains deep multi-tab reporting with PNG/SVG chart export.
4. US4: Admins gain high-level executive adoption, revenue trends, and system settings control.
5. US5: In-context micro-bars enhance daily workflow in `/pipeline` and `/leads`.

---

## Phase 9: Convergence

**Purpose**: Remaining gaps found by converge assessment on 2026-11-23 (spec/plan/tasks vs current code).

- [X] T049 [US1] Read `stage_id`, `status` and `lost_reason` query params via `useSearchParams` in `frontend/src/app/(dashboard)/pipeline/page.tsx` and initialize board `statusFilter` / stage highlight from them so chart click-to-filter deep-links land with an active filter per FR-010 (partial)
- [X] T050 [US3] Read `source` query param via `useSearchParams` in `frontend/src/app/(dashboard)/leads/page.tsx` and initialize the lead list filter from it so `/leads?source=...` deep-links land with an active filter per FR-010 (partial)
- [X] T051 Apply migration 0005 to the dev Postgres (`alembic upgrade head` from `backend/`) and re-run `pytest backend/tests/` until 100% green — current suite has 12 failures / 57 errors from missing `monthly_quota` column per T047 and Codebase Gates (partial) — fixed migration 0005 (tz-aware seed columns, ≤32-char revision id `0005_user_quota_sys_settings`), applied, suite 227 green
- [X] T052 [US1] Add HTTP-level RBAC contract tests in `backend/tests/test_reporting_db.py` asserting 200 for manager/admin and strict 403 Forbidden for sales_agent on `/reporting/funnel`, `/reporting/pipeline-health`, `/reporting/team-performance`, `/reporting/lost-reasons`, `/reporting/lead-sources`, and `/reporting/admin-executive` per T014, T029b, T034b (partial)
- [X] T053 [US2] Surface `total_overdue` in the agent dashboard activity section and render the call/meeting/task/note breakdown as a bar-chart visualization (BarChart) instead of number tiles per FR-008 and US2/AC3 (partial)
- [X] T054 [US3] Append a `{date-slug}` (Gregorian YYYY-MM-DD, filesystem-safe) to chart export filenames in `frontend/src/components/charts/chart-card.tsx` matching the `{chart-id}-{date-slug}` pattern per FR-011 (partial)
- [X] T055 Align chart empty states in `frontend/src/components/charts/{funnel-chart,donut-chart,bar-chart,trend-area-chart}.tsx` with the spec edge case: Lucide `BarChart2` icon plus the exact Persian text «داده‌ای برای نمایش در این بازه زمانی یافت نشد» (partial)
- [X] T056 Add compact Persian money abbreviation («م.ت» for million toman, «م.م.ت» for milliard toman) to `frontend/src/lib/formatters.ts` (`formatMoneyCompact`) and use it for the trend-area-chart Y-axis labels (was English `M` suffix) per spec Edge Cases (partial)
- [X] T057 Remove the duplicated `publish_reporting_event(scope="activities")` block in `backend/app/api/activities.py` `create_activity` (unrequested)
