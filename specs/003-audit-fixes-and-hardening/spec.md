# Feature Specification: Audit Remediation, System Hardening & Optimization (رفع جامع یافته‌های ارزیابی، تثبیت و ارتقای سامانه پیوند)

**Feature Branch**: `003-audit-fixes-and-hardening`

**Created**: 2026-11-19

**Status**: Approved (clarify/plan/tasks gates passed 2026-11-19)

**Input**: User description: "/speckit-specify همه رو بررسی کن" (Comprehensive remediation of all 11 audit findings across stability, security, data integrity, bulk processing, and verification gates)

---

## Clarifications

### Session 2026-11-19
- Q: How should the system handle duplicate contact records during bulk CSV imports when a matching phone number already exists? → A: Option A (Skip & Report) - Retain existing records without alteration; skip duplicate rows and report their row numbers and phone numbers in the import summary errors list.
- Q: Where should physical file attachments be stored on the server's filesystem, and how should storage directories be partitioned? → A: Option A (Date & Entity Partitioned) - Organize attachments under uploads/{entity_type}/{YYYY-MM}/{uuid}_{safe_filename} to prevent directory saturation and simplify incremental backups.
- Q: How should the system handle marketing campaign launch failures if the background Redis/ARQ task queue is temporarily unavailable? → A: Option A (Revert to Draft) - Keep campaign status as draft, log the connection failure, and return a clear user error notice so the manager can retry after the service is restored.
- Q: Which is the official success threshold for importing 1,000 contacts — 5 seconds or 1 second? → A: Option B (1 second) - SC-002 unified with plan/quickstart: < 1000ms.
- Q: What authorization applies to attachment downloads? → A: Option B (Same as upload) - Upload parent-entity ownership rules apply verbatim to downloads via `GET /api/v1/attachments/{attachment_id}/download`; admin/sales_manager always allowed, sales_agent only when owning the parent record.
- Q: How are duplicates prevented when two managers import overlapping CSVs concurrently? → A: Option A (DB unique constraint) - Database-level uniqueness on the phone number of active customer/lead records; violations follow the same Skip & Report policy as regular duplicates.
- Q: What happens when a listing request exceeds the maximum page_size of 100? → A: Option B (Validation error) - Reject with HTTP 422 and a Persian error message; silent clamping is not permitted.
- Q: What is the behavior when no (or multiple) default pipeline exists during lead conversion? → A: Option A (Self-healing) - Create a default pipeline with an initial stage if none exists; select the deterministic default (lowest id) if multiple exist; conversion never fails or produces orphan deals.
- Q: Must Persian digits (۰-۹) in CSV phone columns be normalized to Latin before dedup matching? → A: Yes - all phone inputs (CSV, forms) are normalized (Persian→Latin digits, `+98`/`0098`→`0`, strip separators) to canonical 11-digit `09xxxxxxxxx` before any dedup comparison.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reliable CSV Data Export & Bulk Import (Priority: P1)

Sales managers and administrators need to export customer and lead records into spreadsheet-compatible files and import bulk contacts without authentication failures, network disconnections, or system timeouts.

**Why this priority**: Bulk contact management and data portability are critical daily operations in CRM; broken download links or stalled batch imports completely block data onboarding and reporting workflows.

**Independent Test**: An authenticated sales manager navigates to the Customers and Leads pages, requests CSV exports, receives valid files immediately, and successfully imports a 500-record CSV with automatic duplicate skipping (row-level result summary returned on completion).

**Acceptance Scenarios**:

1. **Given** an authenticated sales manager or administrator, **When** they click "خروجی اکسل (CSV)" on either Customers or Leads view, **Then** the browser downloads the complete contact list in UTF-8 spreadsheet format without authentication errors.
2. **Given** an authenticated sales manager uploading a valid contact CSV file, **When** the import dialog processes the file, **Then** valid records are created, existing duplicates are skipped with explicit row numbers reported, and the operation completes smoothly without connection drops.
3. **Given** an invalid or corrupted CSV format, **When** uploaded, **Then** the system presents a clear Persian error message indicating missing required columns (e.g. name and phone) or, if the file cannot be decoded as UTF-8 (with/without BOM) or Windows-1256, an encoding error.

---

### User Story 2 - Resilient Authentication & Strict Access Control (Priority: P1)

Users must experience seamless and secure authentication where long-lived session renewal tokens cannot be abused as immediate API bearer tokens, and file attachments cannot be accessed or uploaded across unauthorized account boundaries.

**Why this priority**: Security boundaries and token isolation protect proprietary customer records and confidential company data against unauthorized manipulation, credential leakage, and privilege escalation.

**Independent Test**: Attempting to use a session renewal token directly on a protected data endpoint is rejected with an unauthorized response; attempting to upload an attachment to a record belonging to another sales agent without authorization is denied.

**Acceptance Scenarios**:

1. **Given** a valid session renewal (refresh) token, **When** an actor sends this token as a Bearer credential to any standard resource endpoint, **Then** the system rejects the request with an authentication error requiring an active access token.
2. **Given** a sales agent with restricted access permissions, **When** they attempt to upload or download an attachment linked to a customer or deal owned by another agent, **Then** the system denies access with a forbidden permission notice.
3. **Given** an authorized user uploading a document, **When** the file is submitted, **Then** the system accepts the upload without freezing or stalling concurrent user sessions.

---

### User Story 3 - Cohesive Lead Conversion & Pipeline Visibility (Priority: P2)

When sales agents qualify a lead and elect to generate an associated sales deal, that newly created deal must immediately appear on the Kanban pipeline board in its initial stage rather than vanishing into an invisible orphan state.

**Why this priority**: Deals generated from qualified leads represent the primary revenue pipeline; if deals are disconnected from the visual sales board, sales opportunities are forgotten and lost.

**Independent Test**: Converting a qualified lead with "Create Deal" selected creates both a customer profile and an active deal card located in the first stage of the default sales pipeline board.

**Acceptance Scenarios**:

1. **Given** a qualified lead, **When** a sales representative converts the lead and checks "Create Deal", **Then** the resulting deal is automatically attached to the default sales pipeline and placed into its starting stage.
2. **Given** the converted deal, **When** the sales representative opens the Kanban pipeline board, **Then** the deal card is visible with correct deal value, customer association, and stage indicators.

---

### User Story 4 - Accurate Rotten Deal Alerts & Timeline Reminders (Priority: P2)

Sales managers and representatives need notifications and rotten deal warnings to reflect accurate time elapsed regardless of server timezone configurations or daylight saving adjustments.

**Why this priority**: Timely follow-up is the core promise of a CRM; incorrect inactivity warnings mislead sales teams into either neglecting stale opportunities or receiving false alarms.

**Independent Test**: Setting an activity due date or leaving a deal inactive evaluates the elapsed duration precisely in universal UTC time and displays accurate relative time ("X days inactive") in the Persian interface.

**Acceptance Scenarios**:

1. **Given** an open deal that has had no activity for more than the allowed rotten threshold, **When** the user checks notifications or the pipeline board, **Then** the deal is flagged as rotten with the exact number of inactive days shown.
2. **Given** a scheduled follow-up task, **When** the notification system polls for pending items, **Then** items due within the upcoming alert window are surfaced without time-shift discrepancies.

---

### User Story 5 - Scalable Data Browsing & Bounded Query Execution (Priority: P3)

Users navigating pipeline stages, activity calendars, company directories, and the trash bin must experience rapid page loads even when database tables hold tens of thousands of historic records.

**Why this priority**: Unbounded data queries cause memory bloat and degrade performance as the organization scales.

**Independent Test**: Querying the recycle bin, activity list, or deal boards with a populated database executes with bounded result sets and responsive page rendering times under 500ms.

**Acceptance Scenarios**:

1. **Given** a database with thousands of historic activities or deals, **When** a user views the calendar or trash bin, **Then** data is loaded in paginated or windowed slices without server memory exhaustion.
2. **Given** the Kanban pipeline board, **When** loaded, **Then** each column renders its current active deals efficiently with summary totals.

---

### User Story 6 - Automated Asynchronous Actions & Queue Dispatching (Priority: P3)

Configured automation rules and marketing campaigns must dispatch background tasks asynchronously so that users triggering campaigns receive immediate confirmation while the background queue processes deliveries reliably.

**Why this priority**: Marketing campaigns and automated notifications must not block web request threads or fail silently in unexecuted simulation loops.

**Independent Test**: Launching a marketing campaign transitions its state to `sending` immediately and registers job tasks into the background worker queue.

**Acceptance Scenarios**:

1. **Given** an approved marketing campaign, **When** a manager launches the campaign, **Then** the interface confirms submission in the same HTTP 200 response (no wait for queue or delivery — bounded by the request itself), and recipient batches are processed through the background queue.
2. **Given** an automated workflow rule triggered by lead creation, **When** the event occurs, **Then** corresponding notification and task actions are scheduled in the queue.

---

### User Story 7 - Developer Verification Baseline & Full-Stack Containerization (Priority: P4)

Developers, testers, and CI environments must have a standardized way to execute static code verification, run backend automated tests, and launch the complete stack with a single command. (Frontend automated component tests are a planned but deferred scope — see plan.md §Technical Context Testing note.)

**Why this priority**: Without repeatable verification gates and containerized orchestration, regressions reoccur unnoticed and developer onboarding requires brittle manual steps.

**Independent Test**: Running the lint command succeeds with zero errors, executing automated tests validates core features, and starting the orchestration tool launches all application tiers.

**Acceptance Scenarios**:

1. **Given** the frontend workspace, **When** running the lint check, **Then** the linter evaluates TypeScript code without missing dependency errors.
2. **Given** a clean development workstation, **When** executing the unified environment command, **Then** database, cache, API backend, worker, and frontend web servers initialize in healthy states.

---

### Edge Cases

- **Corrupt or Mixed-Encoding CSV Files**: Handling Windows-1256 (ANSI Persian), UTF-8 with BOM, and standard UTF-8 seamlessly without crashing the server.
- **Concurrent Bulk Imports with Identical Phone Numbers**: Preventing race-condition duplicate inserts when two managers import overlapping contact lists simultaneously.
- **Deals with Zero Initial Stage Configured**: Pipelines whose stages have been modified or deleted are handled per FR-006a — if stages remain, the lowest `order_index` is used; if none remain, the system self-heals by creating an initial stage, so conversion never yields an orphan deal.
- **Very Large File Attachments**: Rejecting files exceeding size thresholds before transferring excessive payload data into server memory.
- **Token Expiry During Long Active Sessions**: Automatically refreshing access tokens in the background without abruptly logging out the user or losing unsaved form inputs (provided centrally by the shared `apiFetch`/`downloadBlob` frontend helpers).
- **Queue Disconnection During Campaign Launch**: If the Redis/ARQ task queue is unreachable or drops connection during campaign dispatch, the system MUST abort execution, keep the campaign in DRAFT status, and present a clear retry error notice without leaving half-dispatched states.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST retrieve the user's active session token using the canonical application storage key for all file export and download requests.
- **FR-002**: System MUST dynamically route frontend API communication through the configured environment gateway rather than hardcoded endpoint addresses.
- **FR-003**: System MUST enforce strict token type claims: access tokens MUST ONLY be accepted for standard resource requests, and refresh tokens MUST ONLY be accepted at the session renewal endpoint.
- **FR-004**: System MUST verify record ownership and parent entity permissions before allowing file attachment uploads or downloads.
- **FR-004a**: System MUST expose an attachment download endpoint (`GET /api/v1/attachments/{attachment_id}/download`) enforcing the same parent-entity ownership rules as upload: `admin` and `sales_manager` always allowed; `sales_agent` only when they own/are assigned to the parent record.
- **FR-005**: System MUST process file storage operations asynchronously without blocking the primary application request loop, partitioning physical storage under year-month and entity-type directory hierarchies (`uploads/{entity_type}/{YYYY-MM}/{uuid}_{safe_filename}`).
- **FR-006**: System MUST automatically assign a default sales pipeline and its initial stage whenever a new deal is generated during lead conversion. The same invariant applies to manually created deals: no deal is saved without a pipeline and stage.
- **FR-006a**: If no default pipeline exists at conversion time, the system MUST self-heal by creating a default pipeline with an initial stage; if multiple pipelines are marked default, the deterministic one (lowest id) MUST be selected — lead conversion MUST never fail or produce an orphan deal.
- **FR-007**: System MUST perform bulk contact imports using set-based batch operations and in-memory duplicate resolution; existing duplicate contacts MUST be skipped without overwriting existing data, and their row numbers MUST be returned in the batch summary report.
- **FR-007a**: System MUST prevent concurrent-import duplicate race conditions via a database-level uniqueness constraint on the phone number of active customer and lead records; a constraint violation during import MUST follow the same Skip & Report policy as regular duplicates (row counted in `skipped_count` and listed in `errors`).
- **FR-008**: System MUST compute date intervals, overdue thresholds, and inactivity markers using standardized timezone offsets.
- **FR-009**: System MUST enforce bounded queries and pagination limits on activity histories, company directories, deal collections, and recycled items.
- **FR-009a**: A request with `page_size` greater than the maximum allowed (100) MUST be rejected with a validation error (HTTP 422, Persian message); silent clamping is not permitted.
- **FR-010**: System MUST dispatch campaign broadcasts and automated event actions to an asynchronous task queue.
- **FR-011**: System MUST provide linting, static verification, and test execution scripts that run cleanly without missing dependencies.
- **FR-012**: System MUST provide complete multi-service orchestration definitions covering database, in-memory cache, backend API, worker process, and frontend application.

### Key Entities

- **User & Session**: Represents authenticated identity, role assignment (`admin`, `sales_manager`, `sales_agent`), and token lifecycle with distinct access and renewal credentials.
- **Customer & Company**: Core CRM contacts and organizational accounts with deduplication keys (phone, email) and assigned sales ownership.
- **Lead & Conversion Record**: Prospective contacts tracking qualification state, assignment, and transition history into customer and deal records.
- **Deal & Pipeline Stage**: Sales opportunities associated with monetary value, customer linkage, stage progression, and activity freshness markers.
- **Attachment**: File metadata linking physical disk storage, verified MIME types, size constraints, and authorized parent entities.
- **Automation Rule & Background Task**: Event triggers, conditions, and queued background actions (SMS, email, notifications) executed through workers.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of CSV export and import operations complete successfully without 401 authentication errors across both Customers and Leads modules.
- **SC-002**: Bulk import of 1,000 contacts completes in under 1 second (< 1000ms) with zero N+1 database connection stalls.
- **SC-003**: 100% of deals generated via lead conversion appear on the Kanban pipeline board immediately upon creation (synchronous guarantee: `pipeline_id`/`stage_id` are committed in the same transaction as deal creation; the board reflects the deal on next load, no background refresh delay).
- **SC-004**: Zero access token confusion vulnerabilities: refresh tokens sent to protected data endpoints are rejected 100% of the time.
- **SC-005**: All rotten deal and task reminder calculations remain accurate to the minute across the verification timezone set: UTC, Asia/Tehran (IRST +0330 / IRDT +0430 DST boundary), Europe/Berlin (CET/CEST DST boundary), and America/New_York (EST/EDT DST boundary) — client and server set independently to different members of this set.
- **SC-006**: Frontend lint check (`npm run lint`) completes with exit code 0 and zero missing dependency errors.
- **SC-007**: Full-stack application environment boots into ready state with all services interconnected via container orchestration.

---

## Assumptions

- Users interact with the CRM through modern web browsers supporting standard fetch APIs and Blob downloads.
- Iranian mobile phone numbers conform to the standard 11-digit format starting with `09` (including handling leading `+98` and `0098` normalization, and Persian digit ۰-۹ → Latin conversion, to the canonical `09xxxxxxxxx` form before any dedup comparison).
- Background task execution relies on Redis as the reliable broker and caching layer.
- Existing database schema migrations (Alembic) remain the authoritative structure for table definitions.
- The project adheres to the clean 3-tier RBAC rules defined in the project constitution (`admin`, `sales_manager`, `sales_agent`).
