# Feature Specification: 002-system-hardening-and-completion (ارتقا، تثبیت امنیتی و رفع نقایص جامع سامانه CRM پیوند)

**Feature Branch**: `002-system-hardening-and-completion`

**Created**: 2026-11-19

**Status**: Draft

**Input**: User description: "کامل همه موارد رو بررسی کن" (Comprehensive hardening, performance optimization, and bug fixes across all audited CRM modules)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reliable & Crash-Resilient Tabular Data Exports (Priority: P1)

As a sales manager or system administrator, I want to export filtered lists of leads, customers, and deals into localized tabular files (CSV/Excel) without unexpected server failures, so that I can reliably perform external offline analysis, management presentations, and team auditing.

**Why this priority**: Data export is an essential administrative capability and security boundary. Server crashes during exports disrupt operational workflows and undermine trust in system reliability.

**Independent Test**: Can be tested independently by creating records with all possible lifecycle statuses, assigning various agents and organizations, and requesting CSV export across leads, customers, and deals, verifying HTTP 200 response with well-formed, localized UTF-8 content.

**Acceptance Scenarios**:

1. **Given** a lead in "Lost" or "Unqualified" status, **When** an authorized manager requests a CSV export of leads, **Then** the system successfully generates and downloads the file with accurate Persian status and priority labels without encountering server errors.
2. **Given** a customer record with an assigned sales agent and associated organization, **When** an authorized manager exports customers to CSV, **Then** the file correctly includes the agent's full name and organization name without relationship lookup failures.
3. **Given** deals across multiple stages and currencies, **When** an authorized manager exports deals to CSV, **Then** all monetary values, stage titles, and lost reasons are formatted correctly.

---

### User Story 2 - Strict Access Control & File Attachment Integrity (Priority: P1)

As a security auditor and business owner, I want all uploaded documents (contracts, proposals, voice notes) to be strictly guarded by record ownership and role permissions, and protected against directory traversal or unauthorized deletions, so that confidential business documents are never leaked or maliciously altered.

**Why this priority**: Preventing unauthorized document access (BOLA / IDOR) and ensuring upload path sanitization is a critical security requirement to protect client privacy and comply with enterprise data governance standards.

**Independent Test**: Can be tested independently by having a sales agent upload an attachment to their assigned deal, and verifying that another sales agent receives `403 Forbidden` when attempting to download or delete that file, while the owner and sales manager can access it.

**Acceptance Scenarios**:

1. **Given** an attachment uploaded by Sales Agent A, **When** Sales Agent B attempts to download or delete the attachment via its identifier, **Then** the system denies access with a `403 Forbidden` response.
2. **Given** an attachment upload request containing path traversal characters or abnormal filename formatting (e.g. directory separators), **When** the file is processed, **Then** the system isolates and normalizes the filename, saving it securely within the designated storage root without directory escaping.
3. **Given** an administrator or sales manager, **When** accessing or purging an attachment belonging to any managed entity, **Then** the operation succeeds with an audit log.

---

### User Story 3 - Safe Organizational Lifecycle & Database Migration Parity (Priority: P1)

As a system administrator, I want organization and company removals to preserve contact persons as independent customers rather than deleting them, and I want all system entities to be fully recognized by automated database migration tools, so that customer data is never accidentally lost and database updates deploy seamlessly.

**Why this priority**: Silent cascade deletions destroy valuable customer relationships and history. Incomplete entity discovery in database migration schemas causes fatal deployment mismatches in production environments.

**Independent Test**: Can be tested independently by associating customers with an organization, deleting the organization, and verifying that the customer records remain intact with their organization field cleared. Also verified by generating an automated schema migration and confirming all system tables are included.

**Acceptance Scenarios**:

1. **Given** an organization with three associated customers, **When** an administrator deletes the organization, **Then** the organization is removed/archived, and all three customer records remain active with their company association cleanly set to unassigned.
2. **Given** all domain models defined in the application, **When** an automated database migration discovery is executed, **Then** all core entities (users, customers, companies, leads, deals, pipelines, activities, attachments, campaigns, automations) are fully recognized and tracked in migration versions.

---

### User Story 4 - High-Throughput Analytics & Bounded Notification Polling (Priority: P2)

As an executive and active sales agent, I want sales dashboards, agent leaderboards, and periodic notification checks to compute quickly and use bounded database queries, so that the CRM remains snappy and responsive even with thousands of active deals and tens of concurrent agents.

**Why this priority**: Unbounded queries and repeated N+1 loops cause exponential database slowdowns, high CPU usage, and server unresponsiveness during peak business hours.

**Independent Test**: Can be tested independently by seeding 50 agents and 2,000 deals, running the agent performance leaderboard endpoint, and measuring query execution time and total database round-trips, ensuring queries execute in a single aggregated batch.

**Acceptance Scenarios**:

1. **Given** 50 sales agents with varying deal values and completed activities, **When** a manager loads the performance leaderboard, **Then** the statistics are calculated in a single aggregated operation without executing per-agent repetitive database queries.
2. **Given** an active user session with periodic background notification polling, **When** the client polls for urgent due tasks and stale deals, **Then** the system retrieves only the top urgent records directly via index-backed database limits without loading all company deals into server memory.
3. **Given** a new lead requiring round-robin assignment, **When** the lead is created, **Then** the least-loaded agent is determined using an aggregated grouping query rather than querying each agent sequentially.

---

### User Story 5 - Persistent Dashboard Shell & Seamless Session Continuity (Priority: P2)

As a daily CRM user, I want the navigation sidebar, theme preference, and notification badge to persist smoothly across page transitions without flickering or remounting, and I want my login session to automatically refresh without abrupt logouts while actively working.

**Why this priority**: Client layout remounts on every click cause visual jarring, reset UI state, and trigger redundant network requests. Abrupt session expirations without background token refresh disrupt in-flight customer calls and note taking.

**Independent Test**: Can be tested independently by navigating between dashboard pages (e.g. from Dashboard to Leads to Pipeline), verifying that the sidebar and notification poller do not unmount, and verifying that an expiring session silently refreshes using a refresh token endpoint.

**Acceptance Scenarios**:

1. **Given** an authenticated user navigating between different CRM modules, **When** changing views, **Then** the application shell (sidebar, header, dark mode toggle, and notification bell) remains mounted without layout shifts or re-rendering flashes.
2. **Given** an unauthenticated visitor directly opening a protected dashboard URL, **When** the page loads, **Then** the route guard immediately redirects to the login screen before firing unauthorized data requests.
3. **Given** a user whose access token has expired but retains a valid refresh token, **When** an action is performed, **Then** the client automatically obtains a fresh access token without forcing the user to re-enter their phone number and OTP.

---

### User Story 6 - Reliable Event-Driven Automation Execution (Priority: P3)

As a sales manager, I want automated business rules (e.g. "When a new lead arrives from the website, assign a follow-up call" or "When a deal is won, send a thank-you SMS") to trigger automatically whenever records are created or moved across stages.

**Why this priority**: Automations eliminate repetitive manual chores and ensure timely customer follow-ups, directly increasing conversion rates and team efficiency.

**Independent Test**: Can be tested independently by configuring an automation rule with a trigger and condition, creating a qualifying lead, and verifying that the automation engine executes the configured action and logs the execution.

**Acceptance Scenarios**:

1. **Given** an active automation rule for new lead creation, **When** a new lead is submitted matching the rule's criteria, **Then** the automation engine triggers the configured action (e.g., scheduling a follow-up task or queueing a notification).
2. **Given** an automation rule with a chained trigger, **When** execution begins, **Then** the system enforces a strict 3-level recursion depth limit to prevent infinite loops.

---

### User Story 7 - Interactive Pipeline Kanban & Persian Calendar Scheduler (Priority: P3)

As a sales representative, I want to drag deal cards smoothly between pipeline stages and view my scheduled calls, tasks, and meetings on an intuitive Persian (Jalali) monthly and weekly calendar grid.

**Why this priority**: Visual drag-and-drop and intuitive Jalali scheduling provide the core day-to-day work environment for sales agents, maximizing user adoption and operational speed.

**Independent Test**: Can be tested independently by dragging a deal card to a new stage and verifying optimistic UI updates with monetary summary recalculation, and by viewing scheduled activities plotted accurately on a Jalali calendar grid.

**Acceptance Scenarios**:

1. **Given** an open deal in the pipeline board, **When** a user drags the deal card to a subsequent stage on desktop or mobile, **Then** the deal moves with immediate visual feedback, column monetary totals update, and the backend persists the new stage.
2. **Given** multiple tasks and meetings scheduled across different dates, **When** opening the calendar view, **Then** activities appear plotted accurately in their respective Persian calendar days with status and urgency indicators.

---

### Edge Cases

- **Exporting Zero Records**: When an authorized user exports an empty dataset (e.g. zero leads matching filters), the system must generate a valid CSV file containing only the localized column header row without crashing.
- **Concurrent Attachment Modification**: If two users attempt to update or delete the same attachment simultaneously, the system must handle the conflict gracefully with appropriate status feedback without leaving dangling files on disk.
- **Company Deletion with Active Deals**: When a company is deleted, customer contacts disassociate cleanly, while existing deals retain their customer links and historical transaction integrity.
- **Network Interruption during Token Refresh**: If the client loses connection during an automatic token refresh, it must queue pending requests and retry once reconnected before declaring authentication invalid.
- **Malicious Upload Payload Extension Mismatch**: If an uploaded file has a `.pdf` extension but its binary signature indicates an executable or unapproved MIME type, the system must reject the upload with a clear validation error.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST ensure that tabular data exports (Leads, Customers, Deals) handle all valid status and priority enumerations without encountering missing key errors or uncaught exceptions.
- **FR-002**: System MUST correctly resolve and serialize all entity relationships (including customer owner and company associations) during data export operations.
- **FR-003**: System MUST enforce record-level ownership and role-based permissions (`admin`, `sales_manager`, `sales_agent`) across sensitive resources, including all file attachment endpoints (`download` and `delete`) and AI assistant CRM query tools, preventing unauthorized data leakage or access by identifier enumeration.
- **FR-004**: System MUST sanitize all uploaded filenames, stripping path traversal tokens, absolute path indicators, and operating system delimiters before persisting to storage.
- **FR-005**: System MUST ensure that deleting an organization cleanly disassociates related customer records (`company_id = NULL`) without cascading deletion to individual customer contacts.
- **FR-006**: System MUST ensure that all domain entities are registered and discoverable by automated database migration tools to maintain unified schema baselines across environments.
- **FR-007**: System MUST optimize manager performance leaderboard calculations and lead distribution routines using aggregated SQL queries, eliminating sequential per-agent query loops.
- **FR-008**: System MUST execute notification polling using bounded, indexed database queries that limit record extraction to the top urgent items rather than scanning entire company tables.
- **FR-009**: System MUST optimize customer list views by decoupling heavy historical interaction timelines from basic paginated table representations.
- **FR-010**: System MUST provide a unified application shell layout for dashboard routes that preserves layout state, theme toggles, and notification poller instances across view navigations.
- **FR-011**: System MUST guard protected dashboard routes before executing network requests, redirecting unauthenticated visitors to the login flow.
- **FR-012**: System MUST provide a dedicated token refresh endpoint and automatic client interceptor to renew expiring access tokens without disrupting active user sessions.
- **FR-013**: System MUST invoke the automation engine upon entity lifecycle events (creation, stage transition, status changes) to execute qualifying automated actions with recursion safeguards.
- **FR-014**: System MUST support touch-friendly and desktop drag-and-drop transitions for pipeline deals between Kanban stages with optimistic column total updates.
- **FR-015**: System MUST render scheduled activities, calls, and follow-ups on an interactive Persian (Jalali) monthly and weekly calendar grid.

### Key Entities

- **Customer**: Represents an individual business contact with contact details, tags, ownership, and an optional association with a Company.
- **Company**: Represents an organization or business account; can be associated with multiple customers without controlling their existence.
- **Lead**: Represents a potential sales prospect undergoing qualification (`New` → `Contacted` → `Qualified` → `Converted` or `Lost`).
- **Deal**: Represents a sales opportunity progressing through ordered pipeline stages with monetary value, currency, and lost tracking.
- **Activity**: Represents a scheduled or completed task, call, meeting, or note linked to a customer, deal, or lead with a specific due timestamp.
- **Attachment**: Represents a secure file asset linked to an entity, storing metadata, MIME verification, size, and uploader ownership.
- **AutomationRule**: Represents an event-driven workflow rule containing trigger events, evaluation conditions, and action sequences with execution counters.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of tabular data export requests for Leads, Customers, and Deals complete successfully with valid localized headers and UTF-8 encoding across all dataset sizes.
- **SC-002**: Zero unauthorized file access or deletion events are possible; 100% of cross-user unauthorized attachment access attempts are rejected with `403 Forbidden`.
- **SC-003**: 0% accidental customer record loss upon organization deletion; 100% of affected customer records retain their profile and interaction history.
- **SC-004**: Sales manager performance leaderboard loads in under 1 second for teams with 50+ sales agents through batched database operations.
- **SC-005**: Background notification polling query execution time remains constant (under 50ms) regardless of total historical deal volume in the database.
- **SC-006**: Client view transitions within the dashboard complete seamlessly with latency under 100ms, without full shell remounting, visual layout shifts, or theme state loss.
- **SC-007**: Active user sessions sustain seamless continuity across access token expirations with zero unexpected logouts during active work.

---

## Assumptions

- **Storage Strategy**: Local filesystem storage (`backend/uploads/`) is sufficient for the current phase, provided paths are sanitized and access is strictly gated by backend authorization.
- **Persian Calendar Compatibility**: Persian calendar rendering will use established Jalali date conversion standards (`Intl.DateTimeFormat` or localized Shamsi algorithms) in the client interface.
- **Role Model**: The three-tier role hierarchy (`admin`, `sales_manager`, `sales_agent`) defined in the Project Constitution remains the definitive authorization model.
- **Database Backend**: The primary relational store is PostgreSQL with async SQLAlchemy, where foreign keys and indexes will support aggregated reporting queries.
