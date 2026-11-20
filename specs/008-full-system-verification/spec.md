# Feature Specification: 008-full-system-verification

**Feature Branch**: `008-full-system-verification`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "همه چیز رو تست کن" (Comprehensive end-to-end audit, multi-module verification, and full-system stability)

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Full-Journey CRM Operational Stability (صحت‌سنجی و پایداری عملیاتی کلیه ماژول‌ها) (Priority: P1)

Users across all three roles (`admin`, `sales_manager`, `sales_agent`) must be able to navigate every section of the application (Dashboard, Leads, Customers, Pipeline, Calendar, Campaigns, Automations, Reporting, Trash, and AI Assistant) and execute everyday CRM tasks without encountering unhandled exceptions, frozen dialogs, broken state mutations, or client-side crashes.

**Why this priority**: A CRM platform is a unified operational hub. If any single module fails or blocks the user journey, sales productivity and data integrity across the pipeline are directly compromised.

**Independent Test**: Can be tested independently by running an automated or manual walkthrough across all 9 modules, triggering key creation, read, update, and delete actions, and verifying 100% successful execution with zero console/network errors.

**Acceptance Scenarios**:

1. **Given** an authenticated user on the Dashboard, **When** they view key metrics, inspect recent activities, and toggle the theme or notification bell, **Then** all widgets render correctly with Persian numbers and formatted Toman currencies with zero rendering errors.
2. **Given** a sales agent on `/leads`, **When** they create a new lead, filter by status or priority, and search, **Then** the lead list updates immediately and displays appropriate status badges.
3. **Given** a user on `/customers`, **When** they create a new customer or open the customer profile sheet, **Then** interaction timelines, company info, and edit forms display and persist seamlessly.
4. **Given** a user on `/calendar`, **When** they schedule a task using the Shamsi date picker and toggle task completion, **Then** the calendar and task lists reflect the changes in real-time.
5. **Given** an administrator on `/campaigns` or `/automations`, **When** they create or toggle campaigns or automation rules, **Then** the operations are safely queued and persisted without blocking the user interface.

---

### User Story 2 - Deal Mutation & ORM Serialization Remediation (رفع ریشه‌ای خطای سری‌سازی و خطاهای شبکه در پایپ‌لاین) (Priority: P1)

Deal creation (`POST /deals`), inline editing (`PATCH /deals/{id}`), stage transitions, and won/lost status changes on the Kanban board must complete reliably. All ORM models returned by deal mutation endpoints must serialize without raising async `MissingGreenlet` exceptions, ensuring that responses succeed and client browsers receive explicit, well-formed status codes and CORS headers.

**Why this priority**: The deals pipeline is the core revenue engine of the CRM. Fixing the backend serialization bug unblocks all deal creation, editing, and closing operations.

**Independent Test**: Can be tested independently by creating a new deal from the UI modal, editing its value, marking it as won, and marking another as lost with reasons. All four operations must return HTTP 200/201 and update the Kanban board immediately.

**Acceptance Scenarios**:

1. **Given** the "معامله جدید" dialog, **When** a user enters title, value in Tomans, selects a customer, and submits, **Then** the backend persists the deal, serializes the response without greenlet errors, and the new deal card appears on the board.
2. **Given** an open deal card in the Deal Sheet, **When** the user edits the title or monetary value and clicks "ذخیره تغییرات", **Then** the update is persisted, a success toast displays, and the column total updates.
3. **Given** an open deal card in the Deal Sheet, **When** the user clicks "موفق (برنده)", **Then** the status transitions to `won`, the emerald badge is shown, and the deal moves to won state.
4. **Given** an open deal card in the Deal Sheet, **When** the user clicks "باخت (از دست رفته)", selects a reason category and enters notes, **Then** the status transitions to `lost`, the loss reason is recorded, and the deal card reflects the lost state.

---

### User Story 3 - Multilingual Persian Formatting & Responsive Usability (سازگاری کامل ارقام، تقویم و واکنش‌گرایی) (Priority: P2)

All modules must provide a localized Persian user experience. Numeric inputs must accept both Persian and English digits, auto-format currency helpers in Tomans, validate 11-digit Iranian phone numbers on paste or typing, display Shamsi dates via interactive popovers, and preserve full feature parity between desktop workstations and mobile touch devices.

**Why this priority**: Persian CRM users require native RTL directionality, localized Shamsi dates, and flexible numeral parsing to prevent data entry friction.

**Independent Test**: Can be tested independently by entering Persian numerals (`۱۲۳,۴۵۶`) in money fields, pasting phone numbers with prefixes (`+98` or `0098`), and verifying clean normalization and correct visual feedback.

**Acceptance Scenarios**:

1. **Given** any currency input field (Deal value, reporting filters), **When** a user types or pastes Persian numbers, **Then** the system parses the value accurately and displays a real-time Persian currency helper label.
2. **Given** a phone input field across Leads or Customers, **When** an Iranian mobile (`09...`) or landline (`0...`) is entered, **Then** real-time validation confirms the format or displays a descriptive Persian message if invalid.
3. **Given** any viewport size from 360px mobile to 4K desktop, **When** navigating between modules, **Then** all navigation items, dialogs, drawers, and buttons adapt without clipped content or horizontal overflow.

---

### User Story 4 - AI Assistant & Generative UI Integration (پایداری و تعامل هوشمند دستیار هوش مصنوعی) (Priority: P2)

The AI Assistant drawer powered by LangGraph and Generative UI must respond reliably to conversational CRM queries (e.g. asking for sales summaries, registering leads, or querying customer status). Responses containing structured CRM insights must stream dynamic Generative UI cards, summaries, and action shortcuts without crashing or losing session context.

**Why this priority**: The agentic AI assistant provides contextual decision support and instant access to CRM knowledge directly within the user workflow.

**Independent Test**: Can be tested independently by opening the AI drawer, sending "وضعیت فروش امروز چطوره؟", and verifying that interactive financial widgets render correctly with live data.

**Acceptance Scenarios**:

1. **Given** the AI Assistant drawer open in the sidebar, **When** a user types a query or clicks a quick-prompt chip, **Then** the assistant generates a contextual Persian response with live CRM widget cards.
2. **Given** an AI response with Generative UI components, **When** the user interacts with the widget or clicks an action link, **Then** the application navigates or applies the action without page reload.

---

### Edge Cases

- **Concurrent Session Refresh**: If a JWT access cookie expires during an active user session, the background refresh mechanism must renew the cookie silently without forcing a sudden login redirect.
- **Malformed or Incomplete Customer Data in Deal Responses**: If a deal is linked to a customer record with null company or zero interactions, serialization must safely default without failing.
- **Network Disconnection & Offline Resiliency**: If a network request times out, client components must display clear Persian error toasts and preserve unsaved form inputs so data is not lost.
- **Empty States Across All Lists**: When filters return zero leads, customers, deals, or tasks, graceful empty state illustrations and messages must guide the user on what action to take next.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support end-to-end operations across all 9 primary modules (Dashboard, Leads, Customers, Pipeline, Calendar, Campaigns, Automations, Reporting, Trash) without client-side or server-side uncaught exceptions.
- **FR-002**: The deal management API (`/api/v1/deals`) MUST decouple or eagerly load customer relationships (`interactions`, `company`) to prevent SQLAlchemy async `MissingGreenlet` errors upon serialization.
- **FR-003**: The backend MUST consistently include standard CORS headers (`Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`) on all responses, including HTTP 4xx and 5xx exception responses.
- **FR-004**: The client MUST accept both Persian and English digits in numeric inputs, normalizing them to integer or float values prior to API submission.
- **FR-005**: The client MUST validate Iranian phone numbers (11 digits, mobile `09...` and landline `0...`) and RFC emails with real-time Persian feedback.
- **FR-006**: The task scheduling system MUST utilize an interactive Shamsi popover date picker for date selection.
- **FR-007**: The deal sheet MUST display color-coded status badges, lock terminal actions on closed deals, and restrict reopening to `admin` and `sales_manager` roles.
- **FR-008**: The AI assistant drawer MUST support stateful conversational interactions and render inline Generative UI components.

### Key Entities

- **User**: System user with roles `admin`, `sales_manager`, `sales_agent`.
- **Lead**: Early-stage sales prospect with contact details, status, source, and assigned agent.
- **Customer**: Formal client contact or account with linked company, deals, and timeline interactions.
- **Deal**: Commercial sales opportunity associated with a customer, pipeline stage, financial value, and status (`open`, `won`, `lost`).
- **Activity**: Scheduled task, call, meeting, or reminder linked to a customer, deal, or lead with a Shamsi due date.
- **Campaign**: Outbound SMS or email marketing initiative targeting segmented audiences.
- **AutomationRule**: Configurable event-driven rule (trigger, conditions, actions).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the 9 core modules operate with zero unhandled client or server exceptions during standard user workflows.
- **SC-002**: Deal creation, editing, stage transition, and won/lost closing achieve a 100% success rate on valid submissions.
- **SC-003**: API response latency across core listing and mutation endpoints remains under 500ms under standard operational load.
- **SC-004**: Form submission error rate caused by digit format mismatches drops to 0% due to universal Persian numeral parsing.
- **SC-005**: 100% of user-facing feedback messages, labels, toasts, and status badges are rendered in clear Persian typography (Vazirmatn).

---

## Assumptions

- PostgreSQL 16 and Redis 7 are running as configured in docker-compose.
- Backend API is reachable on `http://localhost:8000/api/v1` and frontend runs on `http://localhost:3000`.
- Authentication uses secure HttpOnly cookies (`peyvand_access`, `peyvand_refresh`).
- Seed data is loaded for standard test accounts across all three RBAC roles.
