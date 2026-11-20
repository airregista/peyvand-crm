# Feature Specification: Remediation of Code Review Findings

**Feature Branch**: `005-remediate-review-findings`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "# Code Review — plans 001–026 implementation: Fix critical defects in lead creation automation fault isolation, customer-company CSV import linkage, and import upload memory bounding, along with operational consistency improvements in deal KPI cache invalidation and attachment format validation messaging."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Resilient Lead Capture Under Automation Faults (Priority: P1)

Sales agents and marketing integrations capture incoming leads. When a lead is submitted, the record must be safely persisted and the user must receive an immediate confirmation of success, even if subsequent automated actions (such as notification alerts, task creation, or external webhook dispatch) fail. Faults in secondary automated workflows must never cause the user's primary lead capture request to fail or return an error.

**Why this priority**: Discarding or presenting false error messages for successfully captured leads damages user trust, disrupts marketing campaigns, and causes duplicate data entry.

**Independent Test**: Submit a valid lead while downstream automation handlers trigger an unexpected exception. Verify that the lead is permanently stored, the user receives a success confirmation, and the automation error is safely logged for administrators.

**Acceptance Scenarios**:

1. **Given** a user or integration submits valid lead information, **When** all secondary automation triggers complete normally, **Then** the lead is created and the user receives a success confirmation.
2. **Given** a user submits valid lead information, **When** a secondary background automation handler encounters an unexpected system or database error, **Then** the lead remains safely saved, the user still receives a successful creation response, and the failure is logged with diagnostic details.

---

### User Story 2 - Complete Company Association in Customer Data Imports (Priority: P2)

A sales manager or administrator imports customer records from a spreadsheet that includes new organization/company names. The system must create the new company records and accurately link each customer to their respective company during the import process without leaving orphaned or unassociated records.

**Why this priority**: Data import is a primary onboarding and data migration channel. Missing company associations break sales assignment, territory management, and account-based sales reporting.

**Independent Test**: Import a customer spreadsheet containing rows with brand-new company names as well as existing company names. Verify that every customer is linked to their designated company in the database.

**Acceptance Scenarios**:

1. **Given** an import file containing customer rows with previously nonexistent company names, **When** the import completes, **Then** the new companies are created and each customer is correctly linked to their corresponding company.
2. **Given** an import file containing multiple customer rows referencing the same new company name, **When** the import completes, **Then** a single company record is created and all referencing customers are linked to that single company.
3. **Given** an import file containing customer rows with existing company names, **When** the import completes, **Then** existing company linkages are preserved without creating duplicate companies.

---

### User Story 3 - Early Upload Size Bounding for Server Memory Protection (Priority: P3)

When an authorized user uploads a spreadsheet for lead or customer import, the system must enforce the 5 MB maximum file size limit early during the streaming transfer. The system must reject oversized files immediately without loading the entire multi-megabyte or gigabyte payload into system memory.

**Why this priority**: Reading unbounded user uploads into server memory causes memory spikes, degrades overall application responsiveness, and poses a stability risk for all active users.

**Independent Test**: Upload an import file that exceeds the 5 MB limit. Verify that the system terminates the upload early, returns a clear size limit error, and prevents excessive memory consumption.

**Acceptance Scenarios**:

1. **Given** an authorized user uploads an import file under or equal to 5 MB, **When** the file is submitted, **Then** the system accepts the upload and proceeds with import validation.
2. **Given** an authorized user uploads a file exceeding the 5 MB limit, **When** upload processing starts, **Then** the system halts processing as soon as the threshold is crossed, returns an unambiguous size-exceeded error, and does not load the remaining payload.

---

### User Story 4 - Instant Managerial KPI Metric Updates on Deal Status Changes (Priority: P4)

When sales reps or managers update a deal's win/loss status through any update channel (including general deal edits and pipeline stage transitions), managerial dashboards and KPI summaries must reflect the updated revenue and conversion figures immediately without waiting for background cache expiration.

**Why this priority**: Sales leadership depends on real-time accuracy in KPI summaries during pipeline reviews, forecasting, and closing meetings.

**Independent Test**: Update a deal's status to Won via a general deal update action, then immediately query the managerial KPI metrics. Verify that the KPI metrics reflect the new won deal value instantly.

**Acceptance Scenarios**:

1. **Given** an active deal in the pipeline, **When** a user updates its status to Won via the deal update interface, **Then** reporting dashboards reflect the increased won revenue immediately on the next view.
2. **Given** an active deal in the pipeline, **When** a user updates its status to Lost via the deal update interface, **Then** reporting dashboards reflect the updated conversion rate immediately on the next view.

---

### User Story 5 - Transparent File Format Validation for Attachments (Priority: P5)

When users attach documents or images to customer, deal, or activity records, the system must validate file contents against approved security standards and provide explicit, actionable feedback if an uploaded file is rejected.

**Why this priority**: Confusing or mismatched error messages (such as claiming a valid image does not match its type) cause user frustration and unnecessary support requests.

**Independent Test**: Upload both supported file types and unsupported formats. Verify that supported formats succeed and unsupported formats present clear guidance listing acceptable file types.

**Acceptance Scenarios**:

1. **Given** a user uploads an attachment conforming to supported security policies, **When** submitted, **Then** the file is validated and successfully attached.
2. **Given** a user uploads a file format that is not allowed by security policies, **When** submitted, **Then** the system rejects the file with clear instructions stating the allowed file types.

---

### Edge Cases

- What happens if the database encounters an error while executing automation rules immediately after a lead is committed? The lead transaction remains committed, the client receives a success response, and the automation error is logged for administrative review.
- How does the system handle customer import rows where the company field is empty, blank, or contains only whitespace? The customer is imported with no company linkage, without creating blank company records.
- What happens if an uploaded import file is exactly 5 MB (5,242,880 bytes)? The file is accepted and processed normally.
- What happens if an upload exceeds the limit by even 1 byte? The transfer is halted and rejected with a 413 Payload Too Large outcome.
- How does the system handle concurrent deal status updates? Each status modification triggers immediate cache invalidation so subsequent metric calculations fetch fresh transactional data.
- How does the system handle files with misleading extensions (e.g. an executable renamed to `.png`)? Content inspection identifies the discrepancy and rejects the file with an informative security message.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST guarantee that lead creation transactions and client success confirmations succeed even if secondary automation event handlers encounter runtime or database exceptions.
- **FR-002**: The system MUST record comprehensive diagnostic log entries when secondary automation event execution fails during lead creation.
- **FR-003**: The system MUST create new company records for unique company names identified during customer data import.
- **FR-004**: The system MUST assign the generated company identifiers to corresponding customer records during CSV import so that no customer records remain unlinked from their newly created companies.
- **FR-005**: The system MUST enforce the 5 MB file size boundary on data import endpoints using bounded stream reads that abort transfer upon exceeding the limit, preventing full payload materialization in system memory.
- **FR-006**: The system MUST invalidate or recalculate cached reporting and KPI metrics whenever a deal's status (Open, Won, Lost) is modified through any update mechanism.
- **FR-007**: The system MUST provide descriptive and accurate error feedback when an attachment upload fails content validation, indicating acceptable file formats to the user.

### Key Entities *(include if feature involves data)*

- **Lead**: A prospective client record containing contact information and qualification status, acting as a trigger source for secondary automation rules upon creation.
- **Customer**: A registered client record with contact details and optional organizational linkage.
- **Company**: An organizational entity representing a business client, linked to multiple associated customers.
- **Deal**: A commercial opportunity progressing through pipeline stages, directly impacting financial and sales performance metrics.
- **Reporting KPI Summary**: Cached managerial aggregates showing won revenue, conversion rates, and pipeline performance metrics.
- **Import Payload**: An uploaded tabular data file (CSV) processed in bulk under bounded memory and validation constraints.
- **Attachment**: A user-uploaded document or image linked to CRM entities, subject to size restrictions and format verification.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of valid lead creation requests result in successfully saved records and client success confirmations, with zero requests failing due to downstream automation exceptions.
- **SC-002**: 100% of imported customer rows specifying a new company name are correctly linked to a newly created company record upon import completion.
- **SC-003**: File uploads exceeding 5 MB are terminated before loading more than 5 MB + 1 byte into memory, maintaining 100% reliability in memory-bounded upload handling.
- **SC-004**: Managerial KPI reporting metrics reflect deal outcome changes within 1 second of any deal status modification.
- **SC-005**: 100% of rejected file uploads display explicit guidance detailing acceptable file formats without generic or contradictory error text.

## Assumptions

- Standard role-based access controls remain in effect: customer and lead imports require managerial or administrative authorization.
- The 5 MB threshold is the established business maximum for spreadsheet data imports.
- Secondary automation failures do not require transaction rollback of the primary business entity (lead creation).
- Reporting metric caching uses a short-lived cache (up to 60 seconds) that must be proactively cleared when underlying deal states change.
