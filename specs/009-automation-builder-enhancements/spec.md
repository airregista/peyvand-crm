# Feature Specification: 009-automation-builder-enhancements

**Feature Branch**: `009-automation-builder-enhancements`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "در بخش اتومیشن ساز قرار بود هر اتومیشن قابیلیت ادیت کردن و مشاهده جزییات داشته باشد / برو در اینترنت تحقیق کن چه قابلیت های جدیدی می تونه داشته باشه الان خیلی ساده است / هر چیزی رو پیاده سازی می کنی در این بخش با مرورگر تست کن ببین کار می کنه درست / بوم بصری گره‌ای، اکشن‌های تکمیلی و ورکر را اضافه کن"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Automation Detail Drawer & Zero-Dependency Visual Node Canvas (مشاهده جزئیات کامل و بوم بصری گره‌ای جریان کار) (Priority: P1)

Sales managers and administrators can click on any automation card or a dedicated "مشاهده جزئیات" (View Details) button to slide open a rich inspection sheet (`AutomationDetailSheet`). 
The drawer delivers:
1. **Metadata & Status**: Rule name, author identity, creation timestamp, active/inactive badge, and execution counter.
2. **Native Visual Node Canvas**: A lightweight, zero-dependency visual flow diagram rendered using semantic Tailwind CSS tokens and SVG step connectors (`[🎯 محرک رویداد] ──> [🔍 بررسی شرط‌ها] ──> [⚡ عملیات خودکار]`), perfectly aligned with native RTL directionality.
3. **Condition Inspector**: Precise inspection of target fields, comparison operators (`==`, `!=`, `>`, `<`, `contains`), and expected criteria values.
4. **Action Pipeline Preview**: Clean display of each configured action step, its target channel, and the full text of message templates.
5. **Execution Trace & Safety Indicator**: Visual indicator displaying the 3-layer recursion protection state and the execution counter (per-run execution logging is out of scope — the counter is the execution trace).

**Why this priority**: Full transparency into workflow logic is mandatory before editing or relying on automated communications with customers.

**Independent Test**: Can be tested independently by opening `/automations`, clicking any automation card, and verifying that the sliding sheet opens with the visual node canvas, condition blocks, and action previews.

**Acceptance Scenarios**:

1. **Given** an administrator on `/automations`, **When** they click "مشاهده جزئیات" on an automation card, **Then** an accessible sliding sheet opens displaying the rule's name, active badge, visual workflow canvas, condition rules, and action previews.
2. **Given** the automation detail sheet is open, **When** inspecting the visual canvas, **Then** an animated/styled node pipeline (`محرک ➜ شرط ➜ اقدام`) shows the sequential flow with distinctive icons for each step.
3. **Given** the automation detail sheet is open, **When** the user clicks the close icon or outside the drawer, **Then** the drawer dismisses smoothly without altering page state.

---

### User Story 2 - Comprehensive Automation Editing & Rule Updating (ویرایش کامل مشخصات و قوانین اتومیشن) (Priority: P1)

Authorized managers can click "ویرایش قانون" (Edit Rule) from an automation card or from within the detail drawer. An editing dialog opens pre-populated with the current rule's configuration: rule name, trigger event, condition field/operator/value, action type, and customized action parameters (message text, subject, template). The user can modify any of these fields and submit. The system updates the rule via `PATCH /automations/{id}`, updates the UI reactively, and confirms with a Persian success toast.

**Why this priority**: Sales workflows change frequently (promotions change, welcome message texts need updating, condition thresholds shift). Without editing capability, users must delete and recreate entire rules from scratch.

**Independent Test**: Can be tested independently by clicking "ویرایش" on a rule, changing its name from "قانون A" to "قانون A - ویرایش‌شده", updating the condition value, and saving. The rule card must update immediately with the new title and condition, and reopening the edit form must reflect the new values.

**Acceptance Scenarios**:

1. **Given** an existing automation rule, **When** the user clicks "ویرایش قانون", **Then** the edit dialog opens with all current settings pre-filled (title, trigger, conditions, action type and message).
2. **Given** the edit dialog is open, **When** the user modifies the rule name or template message and clicks "ذخیره تغییرات", **Then** the update is sent to `PATCH /automations/{id}`, the dialog closes, a success toast appears, and the updated details appear in the list.
3. **Given** the edit dialog is open, **When** the user attempts to clear the rule name or submit an empty title, **Then** client validation blocks submission with clear Persian helper feedback.

---

### User Story 3 - Expanded Trigger & Action Capabilities with Multi-Step Workflows (قابلیت‌های نوین اتومیشن: تنوع محرک‌ها، شرایط و اقدامات چندگانه) (Priority: P2)

The automation builder supports modern enterprise CRM workflow patterns inspired by industry leaders (HubSpot, Didar, ActiveCampaign):
1. **Diverse Triggers**: Supporting lead creation (`on_lead_created`), deal creation (`on_deal_created`), deal stage change (`on_deal_stage_changed`), customer registration (`on_customer_created`), task creation (`on_activity_created`), and task completion (`on_activity_completed`).
2. **Flexible Condition Operators**: Support equality (`==`), inequality (`!=`), numeric comparisons (`>`, `<` for deal values), and string containment (`contains`).
3. **Rich Action Types with Hybrid Execution**:
   - `send_sms`: Automated SMS with dynamic template variables (dispatched via ARQ queue).
   - `send_email`: Automated email with subject and body (dispatched via ARQ queue).
   - `create_task`: Automatically schedule an activity/task for the assigned agent (persisted atomically in DB by `AutomationEngine`).
   - `change_stage`: Automatically advance a deal to a designated stage (persisted atomically in DB by `AutomationEngine`).
4. **Dynamic Variable Chips**: When drafting message or task templates, users can click quick chips (`{نام}`, `{شماره}`, `{مبلغ}`) to insert placeholders automatically.
5. **Multi-Action Sequencing**: Rules can execute multiple actions in sequence, reorderable via sequential move controls (arrow buttons) in the action bar.

**Why this priority**: Real-world CRM automations require more than just a single hardcoded SMS. Sales teams need automated task reminders, email notifications, and deal stage progressions triggered by customer actions.

**Independent Test**: Can be tested independently by creating a new rule with trigger "تغییر مرحله معامله", condition "ارزش معامله > ۵۰,۰۰۰,۰۰۰", action "ثبت وظیفه پیگیری تماس"، and verifying the rule saves, displays its rich action badges, and validates properly.

**Acceptance Scenarios**:

1. **Given** the automation builder form, **When** selecting a trigger, **Then** the condition builder offers a shared field list (`source`, `priority`, `value`, `stage_id`, `status`, `title`) covering the relevant properties of all trigger entities. (Per-trigger dynamic field adaptation is out of scope; the static shared list satisfies the independent test.)
2. **Given** the message editor for an action, **When** the user clicks a variable chip like `{نام}` or `{مبلغ}`, **Then** the variable placeholder is appended to the message textarea at the cursor position.
3. **Given** an action type of `create_task`, **When** configured, **Then** it prompts for the task title, activity type (وظیفه، تماس تلفنی، جلسه، یادداشت داخلی), and due-date offset (e.g. ۱ روز بعد).

---

### User Story 4 - Rule Duplication & Quick Cloning (تکثیر و کپی سریع قوانین اتومیشن) (Priority: P3)

Users can click "کپی / تکثیر" (Duplicate) on any automation card. The system opens the creation dialog pre-filled with the exact configuration of the source rule, appending " (کپی)" to the title, enabling fast creation of variations (e.g., creating similar welcome flows for different lead sources) without manual re-entry.

**Why this priority**: Speeds up campaign and sales workflow setup when creating tiered or branching automations.

**Independent Test**: Can be tested independently by clicking "کپی" on an existing rule, verifying that the dialog opens with all parameters pre-filled and title suffixed with " (کپی)", and clicking save to create the duplicate.

**Acceptance Scenarios**:

1. **Given** an automation card, **When** the user clicks "کپی قانون", **Then** the creation modal opens with all parameters pre-populated from the source rule.
2. **Given** the pre-populated duplicate form, **When** the user saves, **Then** a new independent automation rule is created and added to the list.

---

### User Story 5 - Detail Sheet Visual Polish & Full Persian Labeling (اصلاح جلوه بصری شیت جزئیات و برچسب‌های فارسی کامل) (Priority: P1)

Issues discovered during live browser verification of the detail sheet and flow canvas. Sales managers reading the sheet must see complete rule titles (no ellipsis truncation), exactly one close button, correctly aligned badges inside the canvas cards, and Persian labels everywhere — technical English identifiers may appear only as secondary small-print next to their Persian translation.

**Why this priority**: The sheet is the primary inspection surface shipped by this feature; truncated titles, a duplicated close control, misaligned badges, and raw English enum strings undermine the Persian-first RTL interface mandated by the constitution.

**Independent Test**: Open `/automations`, click "مشاهده جزئیات" on a rule whose name is long; verify the full title wraps onto multiple lines in both the card and the sheet header, exactly one close button exists, all badges inside the canvas align cleanly, and trigger/action badges show Persian labels (with the technical key as small secondary text).

**Acceptance Scenarios** (trace to FR-011..FR-014; measurable outcomes in SC-006/SC-007):

1. **Given** a rule with a long name, **When** viewing the rule card in the list and the detail sheet header, **Then** the full title is visible (wrapping as needed) with no ellipsis truncation. (FR-011)
2. **Given** the detail sheet is open, **When** inspecting the header area, **Then** exactly one close (X) control is rendered. (FR-012)
3. **Given** the visual flow canvas, **When** viewing any node card (trigger, condition, action), **Then** all badges and text are vertically aligned and readable. (FR-013)
4. **Given** any trigger or action badge, **When** rendered, **Then** the primary label is Persian (e.g. «ایجاد سرنخ جدید»، «ایجاد وظیفه خودکار») with the technical identifier (e.g. `on_lead_created`) shown only as small secondary text. (FR-014)

---

### Edge Cases

- **Recursion Safeguard & Depth Counter**: If an automated action triggers another event (e.g., an automated task creation triggers `on_activity_created`), the 3-layer recursion cap must abort loops, log a warning, and increment the execution counter safely without crashing.
- **Missing Dynamic Variables in Payload**: If an SMS template includes `{نام}` but the triggering entity lacks a name (e.g. an anonymous lead), the system must fallback gracefully to a generic placeholder (e.g. "مشتری گرامی") without throwing serialization or string-formatting errors.
- **Deleting an Active Rule in Mid-Execution**: If a rule is deleted while queued background jobs exist, subsequent worker tasks must discard obsolete rule IDs safely without failing the queue.
- **Atomic Execution of Database Tasks**: When an automation triggers a `create_task` or `change_stage` action, database writes execute within the current transaction context, ensuring atomic consistency without depending on external queue latency.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide an interactive Detail Drawer (`AutomationDetailSheet`) displaying rule metadata, author, execution statistics, trigger specifications, conditions, action previews, and a zero-dependency SVG/Tailwind visual node diagram.
- **FR-002**: The system MUST provide an Edit Dialog (conceptual `AutomationEditDialog`; as-built: mode-based `AutomationFormDialog`) allowing full modification of an existing rule's name, trigger, conditions, actions, and status via `PATCH /api/v1/automations/{rule_id}`.
- **FR-003**: The automation engine and schema MUST support multiple action types: `send_sms` (پیامک), `send_email` (ایمیل), `create_task` (ایجاد وظیفه خودکار), and `change_stage` (تغییر خودکار مرحله).
- **FR-004**: Database-centric actions (`create_task`, `change_stage`) MUST execute directly and atomically via the database session, while messaging actions (`send_sms`, `send_email`) are offloaded to ARQ background worker jobs.
- **FR-005**: The condition builder MUST support comparison operators: `==` (برابر با), `!=` (مخالف با), `>` (بزرگتر از), `<` (کوچکتر از), and `contains` (شامل می‌شود).
- **FR-006**: The rule creator and editor MUST provide clickable variable chips (`{نام}`, `{تلفن}`, `{شرکت}`, `{مبلغ}`) to inject dynamic placeholders into templates.
- **FR-007**: The system MUST support one-click rule duplication (`کپی قانون`), pre-filling all fields in a creation dialog with a modified title.
- **FR-008**: All UI interactions (create, edit, delete, toggle status, duplicate, view details) MUST be verified live in the browser, showing localized Persian feedback toasts upon completion.
- **FR-009**: Access to creating, editing, and deleting automation rules MUST be restricted to `admin` and `sales_manager` roles, with appropriate RBAC checks in both UI and API.
- **FR-010**: The visual node canvas MUST be fully responsive and adapt to both desktop sidebars and mobile drawers without horizontal overflow or clipped elements.
- **FR-011**: Rule titles MUST be fully visible in both the automation list cards and the detail sheet header, wrapping onto multiple lines instead of being truncated with an ellipsis.
- **FR-012**: The detail sheet MUST render exactly one close (X) control in its header.
- **FR-013**: All badges and text inside the visual flow canvas MUST be vertically and horizontally aligned within their node cards.
- **FR-014**: Trigger and action badges MUST display Persian labels as the primary text; technical English identifiers (`on_lead_created`, `create_task`, …) may appear only as secondary small-print alongside the Persian label.

### Key Entities

- **AutomationRule**: Core rule record with `id`, `name`, `event_trigger`, `conditions` (JSON), `actions` (JSON list), `is_active`, `execution_count`, `author_id`, `created_at`, `updated_at`.
- **Trigger**: System event string (`on_lead_created`, `on_deal_created`, `on_deal_stage_changed`, `on_customer_created`, `on_activity_created`, `on_activity_completed`).
- **Condition**: Logic criteria object `{ field: string, op: "==" | "!=" | ">" | "<" | "contains", value: any }`.
- **Action**: Automated task object `{ type: "send_sms" | "send_email" | "create_task" | "change_stage", ...params }`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of automation rules can be opened in the Detail Sheet, displaying full configurations and visual flows in under 300ms.
- **SC-002**: 100% of rule edit operations save successfully via `PATCH` and update the UI reactively without page reload.
- **SC-003**: Time required to duplicate and configure a variant automation rule is reduced by over 70% compared to creating from scratch.
- **SC-004**: Zero (0) third-party heavy canvas dependencies (such as React Flow) are introduced; total new bundle size overhead is under 15KB.
- **SC-005**: All UI components are verified via live browser testing, ensuring seamless RTL layout and full keyboard/touch accessibility.
- **SC-006**: 100% of trigger/action badges in the detail sheet and flow canvas display Persian primary labels, with zero raw English enum strings as the only visible label.
- **SC-007**: Long rule titles (50+ characters) are fully readable in list cards and the sheet header with zero ellipsis truncation, and exactly one close button is present in the sheet.

---

## Assumptions

- Backend database has the `automation_rules` table with JSON columns for `conditions` and `actions`.
- Background worker (ARQ) handles asynchronous SMS and email jobs, while direct DB tasks run in the engine transaction.
- The user is logged in with `admin` or `sales_manager` permissions to manage automations.
- Design tokens and icons adhere strictly to shadcn/ui and Lucide with Vazirmatn typography.
