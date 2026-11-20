# Feature Specification: Audit Plans Remediation — Executing the 22 Improvement Plans (اجرای ۲۲ پلن بهبود ممیزی)

**Feature Branch**: `004-remediate-audit-plans`

**Created**: 2026-11-19

**Status**: Implemented (all 31 tasks done: 22 original plans + convergence wave 5 — plans 023–025 + 3 regression tests)

**Input**: User description: "با اسکیل improve یکسری مشکل استخراج کردم که در فولدر plans در 22 پلن قرار گرفته بررسی کن" (Review the 22 improvement plans extracted by the improve skill under `plans/`, and track their execution as one remediation feature)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trusted Verification Gates (Priority: P1)

Developers, agents, and evaluators need a single, documented way to prove the whole system works — backend regression suite, frontend quality gates, and real database-backed tests that exercise actual production behavior instead of copies of it — before and after every change.

**Why this priority**: Every other remediation lands unverified without these gates; today "verify the system" means hand-running scattered commands, and ~14 of the 49 passing tests assert on re-implemented copies of production logic, so real regressions pass green.

**Independent Test**: A fresh contributor runs the one documented verification routine and gets a clear pass/fail — including real endpoint tests for the previously untested critical paths (lead conversion, campaign dispatch, import error branches, attachment guards, recycle-bin windowing) — with database-dependent tests skipping cleanly (not failing) when infrastructure is down.

**Acceptance Scenarios**:

1. **Given** a developer with the project checked out, **When** they run the standard verification routine, **Then** backend and frontend gates execute in one command sequence and report a single clear result.
2. **Given** a regression in any previously-mirror-tested area (exports, attachments, automations, round-robin assignment), **When** the suite runs, **Then** the regression is caught because production code — not a test-local copy — executes.
3. **Given** the database or background services are unavailable, **When** the suite runs, **Then** database-backed tests are skipped with an explicit reason and everything else still passes.
4. **Given** any remediation plan finishes, **When** its executor closes it out, **Then** the gates were green immediately before and immediately after the change.

---

### User Story 2 - Correct Core Workflow Behavior (Priority: P1)

Sales managers and agents need the daily CRM surfaces to behave truthfully: won/lost deals must stay won/lost when boards are reorganized, automation rules built from the UI must actually execute, every dashboard page must render its data without crashing, and marketing campaigns must launch exactly once with honest status.

**Why this priority**: These are the highest-visibility defects found by the audit — a dragged kanban card silently reopens won deals and corrupts revenue KPIs; every UI-created automation rule is inert; four daily-use pages white-screen the moment data loads; a campaign can get permanently stuck "sending", re-dispatch on retry, or display fake success counts.

**Independent Test**: A manager drags a won deal across the pipeline (status unchanged), activates an automation rule from the builder UI and observes it fire on a new lead, opens Calendar / Recycle Bin / Dashboard tasks / Companies tab with real data (all render), and launches a campaign twice (second attempt rejected; first completes with truthful counts honoring the chosen audience).

**Acceptance Scenarios**:

1. **Given** a deal marked Won, **When** its stage is changed on the board, **Then** its status remains Won and reporting figures do not change.
2. **Given** an automation rule created through the builder UI, **When** its trigger event occurs, **Then** the rule executes its action and unknown/unimplemented trigger names are rejected at creation instead of silently never running.
3. **Given** any paginated list page (calendar, recycle bin, dashboard tasks, companies), **When** data loads, **Then** the page renders the items without runtime errors.
4. **Given** a campaign in a finished state, **When** someone attempts to launch it again, **Then** the attempt is rejected — and a dispatch failure marks the campaign failed rather than leaving it stuck or re-sending.

---

### User Story 3 - Hardened Authentication & Access Control (Priority: P1)

Users and administrators need the login front door and permission boundaries to be trustworthy: one-time login codes must never leak into logs, be unpredictable, and have enforceable attempt limits; production deployments must refuse insecure defaults; financial visibility and record ownership must be consistent across every surface; exported files must not carry executable payloads; and the web framework must be free of known critical remote-execution advisories.

**Why this priority**: The audit found the login code printed to server logs (the de-facto delivery channel), predictable code generation, raceable rate limits, a hard-coded default signing secret that ships by default, agent-side channels around manager-only financial data, spreadsheet formula injection in exports, and 1 critical + 4 high framework advisories on the locked frontend version.

**Independent Test**: An attacker-style review of server logs finds no usable login codes or full phone numbers; a production-mode boot with default secrets refuses to start; an agent asking the assistant for company KPIs is declined while a manager is served; a spreadsheet export containing formula-looking customer names opens as inert text; the dependency audit reports no critical/high advisories on the web framework.

**Acceptance Scenarios**:

1. **Given** a user requests a login code, **When** server output is inspected, **Then** no code value or full phone number appears; concurrent code requests cannot exceed the request or attempt caps.
2. **Given** production mode with the default signing secret or the dev login-bypass enabled, **When** the system boots, **Then** it refuses to start with an explicit error.
3. **Given** a sales agent, **When** they request company-wide financial KPIs through any channel (assistant, reporting, campaign audience preview) or attempt to transfer record ownership they don't control, **Then** access is consistently denied.
4. **Given** a customer record whose name begins with a formula character, **When** the record is exported and opened in a spreadsheet app, **Then** it renders as text and cannot execute.
5. **Given** the web framework dependency tree, **When** audited, **Then** no known critical or high-severity remote-execution advisories remain on the shipped version.

---

### User Story 4 - Honest Delivery & Real AI (Priority: P2)

Managers need outbound messaging (login codes and campaign broadcasts) delivered through a real provider with per-recipient evidence, and the AI assistant to be backed by a real language model while staying honest about what it is.

**Why this priority**: Real SMS/email delivery is a mandatory requirement of the project brief, yet today "sent" means a log line and a sleep, campaign success counts are fabricated, and the assistant is a keyword matcher presented as something it isn't. The surrounding infrastructure (delivery log tables, provider settings, assistant UI contract, role-scoped tools) already exists.

**Independent Test**: With provider keys configured, a login code arrives on a real phone and a small campaign produces one delivery record per recipient with truthful sent/failed counts; without keys, everything still works in sandbox mode. With a model key configured, the assistant answers naturally in Persian; without one, the fallback behaves exactly as today, and the assistant's UI label is truthful.

**Acceptance Scenarios**:

1. **Given** provider keys configured, **When** a login code is requested, **Then** it is delivered via the provider (never via logs).
2. **Given** a launched campaign, **When** dispatch completes, **Then** every recipient has an outcome record and the manager sees real sent/failed counts.
3. **Given** no provider keys configured, **When** any send path runs, **Then** sandbox mode succeeds without network calls — dev/test is never blocked.
4. **Given** a model key configured, **When** a user chats with the assistant, **Then** answers come from the real model in the same UI contract (cards/widgets unchanged); role-scoping of tools is preserved.
5. **Given** the automation builder, **When** a customer is created or an activity is completed, **Then** corresponding automation events fire.

---

### User Story 5 - Operational Robustness & Deployability (Priority: P2)

Operators and evaluators need failures to be diagnosable, destructive actions to be safe, and a fresh deployment to produce a working system with one command.

**Why this priority**: Today every unhandled server error returns a generic message while logging nothing; permanent deletion of a customer with deals crashes with a raw error; uploads buffer unbounded data and trust client-declared file types; and a fresh container deployment boots against an empty database with no migration path and a placeholder deployment doc.

**Independent Test**: An operator triggers an unexpected error and finds a full diagnostic trace with a request correlation ID; attempts to permanently delete a customer with active deals and receives clear guidance instead of a crash; uploads an oversized or mislabeled file and gets a clean rejection; and — from a clean machine — brings up the full stack with one documented command and logs in successfully.

**Acceptance Scenarios**:

1. **Given** an unexpected server error, **When** it occurs, **Then** the response stays generic for users while the full trace (with request ID) reaches the operator's logs.
2. **Given** a recycled customer with active deals, **When** an admin attempts permanent deletion, **Then** it is blocked with an actionable message; records without dependents purge cleanly.
3. **Given** an upload larger than the size limit or whose content doesn't match its declared type, **When** submitted, **Then** it is rejected early with a clear message, and the server never buffers beyond the limit.
4. **Given** a clean machine following the deployment guide, **When** the single bring-up command finishes, **Then** the database is migrated and seeded, the app is usable end-to-end (login works), and every documented environment key is real (no dead keys).

---

### User Story 6 - Sustainable Performance & Data Integrity (Priority: P2)

Users need list/board/reporting surfaces to stay fast as data grows, bulk imports to behave identically regardless of entry point, and recycled phone numbers to be reusable — while developers need the import logic to exist in exactly one place.

**Why this priority**: The pipeline board ships every customer's full interaction history in every card while displaying only a name (the landing page pays this cost twice); each automation action creates a fresh background-queue connection; management KPIs recompute 6–9 full aggregates per view with an idle cache in the stack; hot list queries lack matching indexes; the two CSV import pipelines have already drifted (one header synonym silently drops email); and a phone in the recycle bin blocks re-registration with a raw server error.

**Independent Test**: With a 500-deal pipeline the board stays responsive and its payload contains no interaction histories; KPI views served twice within a minute don't recompute; a CSV header synonym imports email identically for both customers and leads; a trashed customer's phone is re-registered successfully with a helpful message on any active collision; the import benchmark still meets its sub-second-per-1000 target.

**Acceptance Scenarios**:

1. **Given** a 500-deal pipeline with conversation-heavy customers, **When** the board loads, **Then** it stays fast and no interaction history is shipped in the board payload.
2. **Given** identical CSV headers, **When** imported into both customers and leads, **Then** columns (e.g. email) map identically — one shared import pipeline, no per-entity drift.
3. **Given** a soft-deleted customer's phone, **When** a new customer is registered with it, **Then** registration succeeds; two active customers with the same phone remain impossible, with an actionable conflict message.
4. **Given** repeated management dashboard views within a short window, **When** KPIs are requested, **Then** results are served from a short-lived cache and stay consistent after deal/lead changes.
5. **Given** the bulk import benchmark (1,000 contacts), **When** executed after the refactor, **Then** the sub-second performance contract still holds.

---

### User Story 7 - Frontend Quality & Documentation Truth (Priority: P3)

Users need the calendar to reflect real Persian calendar dates and phone numbers to be treated identically everywhere; developers need typed data contracts, the first frontend unit tests, and navigation docs that stop misleading agents about project status.

**Why this priority**: The calendar grid is a fixed 30-cell fake that misplaces activities across months; phone normalization exists in three backend variants plus a weaker schema one (so duplicate-prevention silently differs by entry path); every frontend fetch is untyped; the riskiest frontend logic (token refresh) has zero tests; and the master status documents are two phases behind reality, actively misdirecting every agent session.

**Independent Test**: An activity due next month does not appear on this month's grid and day-31 renders in 31-day months; a phone entered with Persian digits via a form matches its CSV-imported twin for duplicate checks; a backend field rename surfaces as a compile-time error; the token-refresh logic has passing unit tests; and an agent following the navigation docs lands on the actual current state of the project.

**Acceptance Scenarios**:

1. **Given** any month, **When** the calendar renders, **Then** the grid matches the real Persian month (length + first weekday) and activities appear only on their true dates.
2. **Given** the same phone entered via form (Persian digits) and via CSV, **When** duplicate checks run, **Then** both normalize identically through one canonical normalizer.
3. **Given** a renamed backend response field, **When** frontend code is compiled, **Then** the mismatch is caught statically on the migrated pages.
4. **Given** the token-refresh behavior (single-flight refresh, retry, logout fallback), **When** its unit tests run, **Then** they pass — including the concurrent-401 case.
5. **Given** an agent reading the project status docs, **When** they follow the pointers, **Then** every claim reflects shipped reality and previously "open" decisions show their resolved answers.

### Edge Cases

- What happens when live code no longer matches a plan's recorded "current state" excerpts? → The plan's drift check halts execution and the discrepancy is reported before any change (git history now assists diffing; the excerpts remain the authoritative pre-flight check).
- What happens when executing a plan reveals a deeper production bug? → The executor stops at the plan's STOP condition; the bug is recorded as blocked-with-evidence rather than improvised mid-plan.
- What happens when two plans touch the same files? → The documented wave/dependency ordering (e.g. crash fixes before typing; state machine before gateway) serializes them.
- What happens when database/container infrastructure is unavailable during testing? → Database-backed tests skip with a reason; the default suite still runs.
- What happens when provider/model keys are absent? → All delivery and AI paths run in sandbox/fallback mode; no external calls, no blocked dev workflows.
- What happens when tightening phone validation rejects previously accepted input? → Invalid inputs get a clear Persian message; previously stored data is left untouched (cleanup is a separate decision).

## Requirements *(mandatory)*

### Functional Requirements

**Verification & regression safety**

- **FR-001**: The system MUST provide one documented verification routine covering backend and frontend quality gates, runnable by any contributor without session-specific knowledge (Plan 001).
- **FR-002**: The frontend MUST have a static type-quality gate included in the standard verification routine (Plan 001).
- **FR-003**: The regression suite MUST include real database-backed tests for critical paths — lead→customer conversion, campaign dispatch, bulk-import error branches, attachment guards, recycle-bin windowing — which skip cleanly (never fail) when the database is unavailable (Plan 010).
- **FR-004**: The regression suite MUST NOT rely on tests that re-implement production logic; converted areas must exercise the production code paths (Plan 010).

**Core correctness**

- **FR-005**: Changing a deal's stage MUST NOT alter its won/lost status unless a status is explicitly supplied (Plan 002).
- **FR-006**: Automation rules MUST only accept trigger names that the engine actually fires; unimplemented action types MUST NOT be offered in the builder UI nor reported as executed (Plan 003).
- **FR-007**: All list pages consuming paginated responses MUST render their data without runtime errors, on every affected surface (calendar, recycle bin, dashboard tasks, companies) (Plan 006).
- **FR-008**: Campaign launch MUST be guarded (only draft campaigns launchable), dispatch MUST be idempotent across retries, failures MUST transition the campaign to a failed state, and recipient counts MUST honor the campaign's audience filter (Plan 007).

**Authentication & access control**

- **FR-009**: One-time login codes MUST be generated with a cryptographically secure random source, MUST never appear in logs (phones masked), request/attempt limits MUST be enforced atomically, and the unauthenticated login response MUST NOT disclose whether an account exists (Plan 004).
- **FR-010**: Production-mode boot MUST refuse to start with the default signing secret, an under-length secret, or the dev login-bypass enabled; demo seeding MUST refuse to run against production (Plan 005).
- **FR-011**: Financial KPI visibility MUST be role-consistent across all channels (assistant, reporting, audience preview); ownership/assignee transfer MUST be restricted to managers/admins; activity links to other records MUST be validated for existence and visibility (Plan 008).
- **FR-012**: Spreadsheet exports MUST neutralize formula-injection attempts, and bulk-import uploads MUST be size-capped with a clear rejection (Plan 011).
- **FR-013**: The web frontend framework MUST run a version clear of known critical/high remote-execution advisories affecting the shipped version (Plan 013).

**Real delivery & AI**

- **FR-014**: Outbound messages (login codes, campaign broadcasts) MUST be delivered through a real SMS/email provider when credentials are configured, and through an explicit sandbox mode when not (Plan 012).
- **FR-015**: Every campaign recipient MUST get an individual delivery-outcome record; sent/failed counts MUST reflect actual outcomes (Plan 012).
- **FR-016**: The AI assistant MUST be backed by a real language model when a model key is configured (same UI/widget contract, Persian responses, offline fallback intact) and its UI label MUST be truthful about what powers it (Plan 020).
- **FR-017**: Automation events MUST also cover customer creation and activity creation/completion, with the trigger catalog kept in sync between engine, validation, and builder UI (Plan 020).

**Operational robustness & deployment**

- **FR-018**: Every unhandled server error MUST produce a full diagnostic log entry (trace + request correlation ID) while the user-facing message stays generic; silent error-swallowing on automation paths MUST be replaced with logged errors (Plan 009).
- **FR-019**: Permanent deletion MUST be blocked with actionable guidance when dependent records exist; uploads MUST be size-capped during streaming (never fully buffered when over-limit) and their content verified against the declared type (Plan 016).
- **FR-020**: A fresh deployment following the documented path MUST yield a migrated, seeded, working system via one command; the documented environment contract MUST contain only real keys (Plan 021).

**Performance & data integrity**

- **FR-021**: Bulk CSV import logic MUST exist as one shared pipeline used by both customers and leads (header mappings identical where semantics match) without regressing the import performance contract (Plan 014).
- **FR-022**: Phone uniqueness MUST apply only to active records: a recycled record's phone MUST be re-registrable, active duplicates MUST remain impossible, and collisions MUST return an actionable conflict message instead of a raw server error (Plan 015).
- **FR-023**: The pipeline board MUST NOT embed customer interaction histories in its payload; background-queue connections MUST be pooled and reused; management KPIs MUST be served through a short-lived cache invalidated by relevant data changes; hot list queries MUST be index-supported (Plan 018).

**Frontend quality & documentation**

- **FR-024**: The frontend MUST use typed data contracts for migrated surfaces, shared list scaffolding (pagination/search state), and MUST include unit tests covering the token-refresh behavior including the concurrent-refresh case (Plan 017).
- **FR-025**: Phone normalization MUST be canonical and identical across every entry path (forms, imports, login); list pagination MUST use one shared mechanism; the calendar MUST render the true Persian calendar month and place activities by exact date (Plan 019).
- **FR-026**: Project navigation/status documents MUST reflect shipped reality: phase trackers current, resolved decisions recorded with evidence, design-doc pointers valid, and no false capability claims in the UI (Plans 020/022).

### Key Entities

- **Remediation Plan**: A self-contained execution document (in `plans/`) with recorded current-state evidence, stepwise verification, scope boundaries, STOP conditions, and done criteria; identified by number 001–022.
- **Plan Tracker**: The index (`plans/README.md`) recording each plan's priority, effort, dependencies, wave, and execution status (TODO / IN PROGRESS / DONE / BLOCKED / REJECTED) — the single source of execution truth.
- **Execution Wave**: An ordered batch of plans safe to run at the same stage (wave 1: quick critical fixes; wave 2: core reliability + test infrastructure; wave 3: hardening & modernization; wave 4: direction features & quality).
- **Delivery Outcome Record**: Per-recipient evidence of one campaign message send (recipient, channel, provider reference, error text, status) — referenced by FR-015.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the 22 tracked plans reach an explicit terminal disposition (DONE, or BLOCKED/REJECTED with a one-line documented reason) in the plan tracker — no plan left silently unfinished.
- **SC-002**: All 8 critical-severity audit findings (stage-status reset, inert automations, login-code exposure, default-secret boot chain, paginated-page crashes, campaign race/duplication, ownership-transfer gap, account enumeration) are demonstrably remediated, each verified by at least one passing regression check.
- **SC-003**: The standard verification routine is green before and after every executed plan — zero plans land on a red baseline.
- **SC-004**: A new evaluator, starting from a clean machine, reaches a logged-in working system in under 30 minutes using only the documented setup path, with no undocumented manual steps.
- **SC-005**: 100% of formula-injection attempts in exported customer/lead/deal text fields render as inert text when exports are opened in spreadsheet applications.
- **SC-006**: 100% of campaign recipients produce a delivery-outcome record; manager-visible sent/failed counts equal the outcome records' tallies; zero campaigns remain permanently stuck in a transient state after a dispatch failure.
- **SC-007**: All previously-crashing daily surfaces (calendar, recycle bin, dashboard tasks, companies tab) render a normal working dataset without errors for at least 10 consecutive interactions each.
- **SC-008**: With a 500-deal pipeline including conversation-heavy customers, the board remains interactively fast (sub-second interactions) and its data payload excludes interaction histories.
- **SC-009**: The bulk import of 1,000 contacts completes within the 1-second performance contract, both before- and after-refactor (no regression from the shared-pipeline change).
- **SC-010**: Zero known critical/high remote-execution advisories on the shipped web framework version at completion. *(Clarified 2026-11-20 after analyze: "shipped" includes the dev toolchain the repo ships with — a critical dev-dependency RCE (tinypool via vitest) counts; criterion is `npm audit` = 0.)*

## Assumptions

- The 22 documents under `plans/` (reviewed 2026-11-19: 22/22 present, status blocks consistent with the tracker, sampled evidence still matches live code) are the authoritative scope of this feature; no additional findings enter scope without a tracker update.
- Execution follows the tracker's wave/dependency ordering; plans may be executed partially over time — each user story above is independently valuable if only its plans run.
- The repository is git-initialized (since 2026-11-19, commit-per-plan convention on `master`); plans' drift checks remain the pre-flight guard, and git now provides rollback safety that the plans' no-git era lacked.
- Local containerized database/queue services are available for database-backed tests during development; the suite degrades to skip-mode without them.
- SMS/email provider keys and model keys are optional: sandbox/fallback modes are the default behavior and are legitimate release states, not failures.
- Behavior contracts settled in the previous remediation feature (003) — skip-and-report import semantics, sub-second import benchmark, one-command revert on queue failure — remain binding; plans must not regress them.
- Persian remains the language of user-facing messages; documentation updates keep the project's bilingual convention.
- *(Added 2026-11-20)* Post-execution convergence (feature 004 Phase 11) may append hardening plans beyond the original 22 (currently 023–025, tracker wave 5): they are tracked in `plans/README.md` + tasks.md and inherit every convention above, but do not widen this spec's FR list — their acceptance lives in their own plan documents.
