# Feature Specification: 007-deal-pipeline-fixes

**Feature Branch**: `007-deal-pipeline-fixes`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "صفحه پایپ لاین معاملات رو با مروگر همه جاش رو تست کن نه میشه معامله ثبت کرد نه تغییرات ذخیره کرد نه برد / باخت مشخص کرد و ..."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Deal Creation (ثبت و ایجاد معامله جدید در پایپ‌لاین) (Priority: P1)

Sales agents, sales managers, and administrators can create new deal cards within the sales pipeline. Clicking the "معامله جدید" button opens a modal allowing input of the deal title, monetary value in Tomans (accepting English and Persian numerals), customer selection, and initial pipeline stage. Submitting the form saves the deal to the database, closes the modal, places the deal in the appropriate Kanban column, and displays a success toast.

**Why this priority**: Creating sales deals is the primary entry point for revenue tracking and CRM pipeline management. Without deal creation, the entire pipeline module remains non-functional.

**Independent Test**: Can be tested independently by clicking "معامله جدید", entering deal title ("قرارداد لایسنس سازمانی"), value ("150,000,000"), selecting a customer and initial stage, and submitting. The deal card must immediately appear in the chosen column with correct title and value.

**Acceptance Scenarios**:

1. **Given** an authenticated user on `/pipeline`, **When** they click "معامله جدید", enter a valid title, monetary value, select a customer and initial stage, and click "ثبت در پایپ‌لاین", **Then** the deal is saved without error, the modal closes, a success toast appears, and the Kanban board shows the new deal in the chosen stage column.
2. **Given** the new deal dialog is open, **When** the user enters numbers in Persian (`۱۵۰،۰۰۰،۰۰۰`) or English (`150000000`), **Then** the live currency helper displays the formatted Toman value and correctly parses the integer value for submission.
3. **Given** the new deal dialog is open, **When** the user attempts to submit without selecting a customer, **Then** form submission is blocked and a clear Persian toast prompts the user to select a customer.

---

### User Story 2 - Deal Details & Inline Updates (مشاهده، ویرایش و ذخیره تغییرات معامله) (Priority: P1)

Clicking any deal card on the pipeline board opens the sliding Deal Sheet drawer displaying complete deal attributes: title, associated customer, current pipeline stage, formatted financial value, and current status badge. The user can update any of these fields (e.g. changing title, stage, or value) and click "ذخیره تغییرات" to persist changes immediately.

**Why this priority**: Sales opportunities evolve constantly; sales reps must be able to adjust deal values, rename titles, or advance stages from the deal sheet.

**Independent Test**: Can be tested independently by opening an existing deal card, altering the title from "معامله A" to "معامله A - نسخه نهایی", updating the value, and clicking "ذخیره تغییرات". The drawer closes, the updated card reflects the new title/value on the board, and column total values recalculate.

**Acceptance Scenarios**:

1. **Given** a deal card on the Kanban board, **When** the user clicks the card, **Then** the sliding Deal Sheet opens displaying the deal's title, customer name, stage dropdown, value input, and status badge.
2. **Given** the Deal Sheet is open for an active deal, **When** the user edits the title or value and clicks "ذخیره تغییرات", **Then** the request succeeds, the sheet closes, a success toast ("تغییرات معامله ذخیره شد") displays, and the board re-renders with updated data.
3. **Given** the Deal Sheet is open, **When** the user changes the stage from the dropdown and saves, **Then** the deal card moves to the newly selected stage column on the Kanban board.

---

### User Story 3 - Deal Outcome Transition: Won & Lost (تعیین نتیجه معامله: برد یا باخت) (Priority: P1)

Users can finalize deals by marking them as "Won" (`موفق`) or "Lost" (`باخت`). Clicking "موفق" immediately transitions the deal to `won`, updates the status badge to emerald, updates stage and reporting metrics, and locks further edits. Clicking "باخت" opens the dedicated Lost Reason modal requiring selection of a predefined loss category and optional explanatory notes. Submitting saves the loss reason, sets status to `lost`, displays a red badge, and recalculates stage statistics.

**Why this priority**: Closing deals as won or lost is the definitive conclusion of the sales cycle and drives sales performance analytics, conversion rates, and revenue forecasts.

**Independent Test**: Can be tested independently by opening a deal, clicking "موفق", verifying the status transitions to won with a celebratory toast; and for another deal, clicking "باخت", selecting a loss reason ("قیمت بالا و عدم توافق مالی"), and verifying the loss reason and lost status are persisted.

**Acceptance Scenarios**:

1. **Given** an open deal in the Deal Sheet, **When** the user clicks "موفق (برنده)", **Then** the deal status transitions to `won`, an emerald status badge is displayed, a celebratory toast appears, and the Kanban board metrics update.
2. **Given** an open deal in the Deal Sheet, **When** the user clicks "باخت (از دست رفته)", **Then** the "ثبت علت از دست رفتن معامله" dialog opens with standard Persian loss categories.
3. **Given** the Lost Reason dialog is open, **When** the user selects a reason category, adds optional notes, and clicks "ثبت و بستن به عنوان باخت", **Then** the deal status transitions to `lost`, the loss reason is saved, the modal closes, a descriptive toast is displayed, and the deal displays the red lost status badge.

---

### User Story 4 - Kanban Drag-and-Drop Stage Transitions (انتقال روان کارت‌ها بین مراحل) (Priority: P2)

Users can drag deal cards across stage columns on the Kanban board. Dropping a card into a new column automatically triggers a stage transition, updating stage counters, column totals, and win probability summaries with optimistic visual feedback.

**Why this priority**: Fluid Kanban interaction is the primary workflow for visual pipeline management in modern CRMs.

**Independent Test**: Can be tested independently by dragging a card from column 1 to column 2, verifying the card drops into column 2, the stage transition API succeeds, and column counts/totals update.

**Acceptance Scenarios**:

1. **Given** multiple pipeline stage columns, **When** a user drags a deal card from one stage and drops it into another, **Then** the card moves to the target column and the backend persists the new stage.
2. **Given** a stage transition occurs, **When** the response completes, **Then** stage total values and deal counts update reactively without requiring a manual page refresh.

---

### User Story 5 - Reopening Terminal Deals (بازگشایی مجدد معاملات مختومه) (Priority: P3)

If a deal was prematurely or mistakenly closed as won or lost, authorized users (`admin` and `sales_manager`) can reopen the deal via the "بازگشایی مجدد معامله" action. Reopening resets the deal status to `open`, restores active action buttons, and returns the deal to active pipeline calculations.

**Why this priority**: Human error in sales closing happens; administrative reopening provides a safe recovery mechanism while enforcing RBAC restrictions for standard sales agents.

**Independent Test**: Can be tested independently by logging in as admin or sales manager, opening a won or lost deal, clicking "بازگشایی مجدد معامله", and verifying the deal status reverts to `open` with active status buttons.

**Acceptance Scenarios**:

1. **Given** a terminal deal (`won` or `lost`) viewed by an `admin` or `sales_manager`, **When** they click "بازگشایی مجدد معامله", **Then** the deal status reverts to `open`, a success toast is shown, and edit buttons are unlocked.
2. **Given** a terminal deal viewed by a standard `sales_agent`, **When** the Deal Sheet opens, **Then** the reopen button is hidden or disabled, informing the user that reopening requires managerial authorization.

---

### Edge Cases

- **ORM Relationship Lazy-Loading During Serialization**: When returning deals from creation or update endpoints, all nested relationships referenced in the response schema (such as customer profile, company, or timeline interactions) must be safely loaded or decoupled to prevent `MissingGreenlet` serialization failures.
- **Cross-Origin / CORS Preflight on Error Responses**: Error responses (including validation 422 and unhandled 500) must consistently return appropriate CORS headers (`Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials`) so browser clients can inspect the specific error rather than getting an opaque CORS network block.
- **Zero or Non-Numeric Deal Values**: Entering zero value (`۰`) or empty values must default to 0 without breaking financial summations or displaying `NaN`.
- **Persian and English Digit Mixed Input**: Input fields must gracefully handle Persian digits (`۰۱۲۳۴۵۶۷۸۹`), Arabic digits, commas, and English digits, normalizing them cleanly before API submission.
- **Deals on Inactive/Deleted Stages**: If a stage was deleted or corrupted, the system must gracefully fall back to the first available active stage of the default pipeline.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow authenticated users to create new deals via `POST /api/v1/deals` with a valid title, numeric value, customer ID, and optional stage ID.
- **FR-002**: The deal creation endpoint MUST return a fully serialized deal object without raising SQLAlchemy async greenlet / lazy-load errors.
- **FR-003**: The system MUST allow users to update deal attributes (title, value, stage_id) via `PATCH /api/v1/deals/{deal_id}` and return the updated deal.
- **FR-004**: The system MUST allow users to mark deals as `won` via `PATCH /api/v1/deals/{deal_id}` or stage transition endpoint, locking further edits for standard agents.
- **FR-005**: The system MUST allow users to mark deals as `lost` with mandatory selection of a lost reason category and optional text notes.
- **FR-006**: The system MUST restrict reopening of terminal (`won`/`lost`) deals to users with `admin` or `sales_manager` roles.
- **FR-007**: The pipeline board MUST reactively update stage column totals, deal counts, and deal positions following any creation, update, drag-and-drop, or status change without full page reload.
- **FR-008**: All backend endpoints and exception handlers (including 422, 500, and 403) MUST consistently return standard CORS headers allowing `http://localhost:3000` with credentials enabled.
- **FR-009**: The client UI MUST display localized Persian feedback toasts upon every successful deal mutation or specific error message.

### Key Entities

- **Deal (معامله / فرصت فروش)**: Represents a commercial sales opportunity. Attributes: `id`, `title`, `value`, `currency`, `status` (`open`, `won`, `lost`), `pipeline_id`, `stage_id`, `customer_id`, `owner_id`, `lost_reason_category`, `lost_reason_notes`, `created_at`, `updated_at`.
- **PipelineStage (مرحله کاریز فروش)**: Represents a milestone column within the sales pipeline. Attributes: `id`, `pipeline_id`, `title`, `order_index`, `win_probability`, `rotten_days`, `color_token`.
- **CustomerBrief (خلاصه مشخصات مشتری)**: Brief customer info linked to a deal card. Attributes: `id`, `name`, `company_name`, `phone`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of deal creation requests with valid inputs succeed and display on the Kanban board in under 1 second.
- **SC-002**: 100% of deal attribute updates (title, value, stage) succeed and reflect immediately on the board.
- **SC-003**: 100% of won/lost outcome transitions succeed, correctly updating status badges and column calculations.
- **SC-004**: Zero (0) unhandled ORM `MissingGreenlet` exceptions occur during deal creation or update operations.
- **SC-005**: Zero (0) opaque CORS blocking errors occur on deal API mutations from authorized origins.

---

## Assumptions

- The backend runs on FastAPI with SQLAlchemy 2.0 Async and PostgreSQL.
- The default pipeline exists and contains default stages (e.g. تماس و کشف نیاز، ارسال پیش‌فاکتور، مذاکره، قرارداد).
- The user is authenticated with a valid session cookie or token.
- Deal currency defaults to Toman (`TOMAN`).
