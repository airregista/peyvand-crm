# Feature Specification: 011-frontend-ux-consistency-and-rtl

**Feature Branch**: `011-frontend-ux-consistency-and-rtl`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "plans 028 - 033" (Wave 7: Frontend UX Consistency, Component Deduplication, and RTL Fixes)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Native RTL Dropdown Navigation & Selection (Priority: P1)

As an Iranian sales agent or manager interacting with dropdown filters, priority selectors, and pipeline stage menus across the CRM, I want select menus, triggers, and list items to align naturally to the right (RTL `start`) with check indicators placed properly, so that dropdown menus feel like native Persian interface elements rather than misaligned English/LTR widgets.

**Why this priority**: Radix Select components are used at 17 key operational sites (deals, pipeline, calendar, campaigns, leads, automations). The current LTR fallback causes center-forced trigger labels and reversed dropdown indicators, visually degrading the primary interaction model across the entire application.

**Independent Test**: Navigate to `/leads` or `/pipeline`, click any dropdown (such as status filter, stage selector, or priority picker); verify that placeholder text and selected values align right (`text-start`), dropdown popups calculate offsets from the right edge, and checkmarks appear on the correct side in RTL layout.

**Acceptance Scenarios**:

1. **Given** any page with a dropdown selector, **When** viewing the closed select trigger button, **Then** the value or placeholder text is right-aligned (`text-start`) instead of center-aligned.
2. **Given** a user opens a Radix select dropdown menu, **When** the menu popup renders, **Then** it calculates position relative to the RTL right boundary via `DirectionProvider dir="rtl"`, and menu items show text starting on the right with indicators positioned correctly.
3. **Given** the application runs in dark mode or light mode, **When** the user changes dropdown selections, **Then** all 17 select instances behave consistently without visual misalignment or layout jumps.

---

### User Story 2 - Unified Form Inputs & Label Maps (Phone, Email, Currency) (Priority: P2)

As a sales agent entering lead, customer, or deal information, I want phone numbers, email addresses, and monetary amounts to be validated and formatted uniformly across all forms, dialogs, and drawer sheets, so that formatting errors are caught reliably and status badges display consistent colors and titles throughout the workspace.

**Why this priority**: Input handling for Iranian phone numbers, email validation, and currency formatting is currently duplicated across `leads/page.tsx`, `customers/page.tsx`, `deal-sheet.tsx`, and `customer-profile-sheet.tsx` with fragmented copy-paste code. A single change or bug fix currently requires synchronizing multiple files.

**Independent Test**: Create or edit a lead on `/leads`, edit a customer on `/customers`, and update deal values on `/pipeline`; verify that phone inputs automatically normalize Persian digits and reject invalid lengths, money inputs format with Persian thousands separators, and status badges share identical color variants and labels everywhere.

**Acceptance Scenarios**:

1. **Given** a user enters or pastes a phone number in any form (leads, customers, sheets), **When** typing digits, **Then** Persian/Arabic numerals are normalized to standard format, paste events are sanitized, and 11-digit Iranian mobile format is enforced with consistent error messaging.
2. **Given** a user types an email address, **When** entering invalid email patterns, **Then** the input displays a standardized error label without form submission.
3. **Given** a user views lead or customer statuses across the dashboard, leads table, or profile drawer, **When** viewing status chips (جدید, تماس اولیه, واجد شرایط, تبدیل شده, رد شده), **Then** all badges source labels and color variants from a single shared configuration.

---

### User Story 3 - Production Hardening & Fake Data Eradication (Priority: P2)

As a system administrator or security-conscious user, I want the application to use verified production constants, eliminate hardcoded development credentials or fallback mock identities, and enforce standardized phone validation on the login screen, so that enterprise data integrity and security standards are strictly upheld.

**Why this priority**: Magic numbers (FX rates, OTP timers, page sizes) and a fake default fallback user (`09121234567` as "مدیر سیستم") in `Shell.tsx` introduce maintenance hazards, data leakage risks, and inconsistent authentication validation.

**Independent Test**: Inspect the login page phone validation behavior against both valid and invalid Iranian numbers; verify that unauthenticated shell renders do not display fake user details; confirm that currency conversions use centralized, documented constants.

**Acceptance Scenarios**:

1. **Given** a user attempts to log in at `/login`, **When** entering their mobile number, **Then** the login form uses the centralized `validateIranianPhone` logic instead of custom regex checks.
2. **Given** a shell layout renders before auth state finishes resolving, **When** the user is loading or unauthenticated, **Then** no fake mock user profile or placeholder phone number (`09121234567`) is displayed.
3. **Given** currency conversions or list pagination occurs, **When** values are rendered, **Then** rates and pagination limits derive from a single centralized `constants.ts` module.

---

### User Story 4 - Accessible & Standardized Side Drawers (Priority: P3)

As a keyboard or screen-reader user navigating deals or customer profiles, I want details drawers (`DealDetailSheet` and `CustomerProfileSheet`) to support standard accessible dialog behavior (ESC key dismissal, backdrop-click dismissal, and focus trapping), so that I can inspect and dismiss entity details effortlessly without getting trapped or accidentally interacting with background elements.

**Why this priority**: Current drawers are hand-rolled `fixed inset-0` div overlays that lack standard accessibility features: ESC key does nothing, background clicks do nothing, and focus is not trapped, violating Principle II.

**Independent Test**: Open a deal card in the pipeline Kanban or a customer profile in `/customers`; press the `Escape` key or click the darkened backdrop outside the drawer; verify that the sheet smoothly closes, returns focus to the trigger, and does not allow background scrolling.

**Acceptance Scenarios**:

1. **Given** a deal detail or customer profile drawer is open, **When** the user presses the `Escape` key, **Then** the drawer smoothly animates closed and returns focus to the triggering element.
2. **Given** a drawer is open, **When** the user clicks anywhere on the dimmed backdrop overlay, **Then** the drawer closes.
3. **Given** a drawer is open, **When** the user tabs through interactive elements with the keyboard, **Then** focus remains trapped within the active drawer until closed.

---

### User Story 5 - Design System Purity & Icon Consistency (Priority: P3)

As a user browsing the interface, I want all buttons, inputs, and quick-prompt chips to use unified design-system components and vector icons (`lucide-react`) rather than arbitrary emojis or unstyled native HTML elements, so that the entire product presents a clean, cohesive, and modern visual language.

**Why this priority**: Inconsistent emojis (🔍, 📊, ⏰) in the AI assistant clash with Lucide icons, while raw `<button>` and `<input>` elements bypass house design-system styles, losing focus rings, disabled states, and typography tokens.

**Independent Test**: Open the AI Assistant drawer, inspect quick prompt chips, and check icon buttons (close buttons, action chips, dark mode toggles) across pages; verify that all icons are clean Lucide SVGs and all interactive controls route through `ui/button.tsx` and `ui/input.tsx`.

**Acceptance Scenarios**:

1. **Given** the AI assistant drawer quick-prompts bar, **When** viewing prompt suggestion chips, **Then** emojis are replaced with Lucide vector icons (`Search`, `BarChart3`, `Clock`) rendered in the brand icon color.
2. **Given** close buttons, action chips, and text buttons across drawers and forms, **When** inspecting their DOM components, **Then** they use shadcn `Button` variants (`ghost`, `icon`, `outline`, etc.) with built-in focus-visible rings and disabled states.
3. **Given** search bars and text inputs across `/leads`, `/customers`, and `/login`, **When** focused or disabled, **Then** they use shadcn `Input` with standard ring highlights and padding tokens.

---

### User Story 6 - Component Library Deduplication (Tabs & Cards) (Priority: P3)

As a developer maintaining the frontend or a user navigating tabbed interfaces, I want unused dead code removed and hand-rolled duplicate card/tab patterns consolidated into design-system primitives (`ui/tabs.tsx` and `ui/card.tsx`), so that bundle size is minimized and UI container styling remains 100% consistent across all modules.

**Why this priority**: `ui/tabs.tsx` and `ui/card.tsx` currently exist as dead code imported by zero files, while hand-rolled tab bars and 15+ variations of identical card class-strings are copied across pages.

**Independent Test**: Navigate between Customers and Companies tabs on `/customers` and between Timeline and Edit tabs on the customer profile sheet; verify that tab switches remain instantaneous and accessible, and that container card borders, padding, and dark-mode styling are unified.

**Acceptance Scenarios**:

1. **Given** tab navigation on `/customers` and `customer-profile-sheet.tsx`, **When** switching tabs, **Then** tab controls use standardized accessible tab semantics without layout regressions.
2. **Given** list items and entity cards across `/leads`, `/customers`, `/campaigns`, `/automations`, `/trash`, and `/calendar`, **When** rendered, **Then** they share unified card layout styling and hover interactions.

---

## Edge Cases

- **Rapid Tab / View Switching with Radix Direction**: Switching between modules while select popups are open must not cause DOM memory leaks or incorrect coordinate recalculations.
- **Copy-Pasting Dirty Phone Numbers**: Pasting phone numbers with international prefix (`+98`), leading zeros (`0098`), hyphens, Persian digits, or spaces must be cleaned to standard 11-digit mobile format (`09xxxxxxxxx`).
- **Currency Conversion Overflow / Floating Point**: Money formatting with large transaction numbers (e.g., 50 billion Rials) must format cleanly with Persian thousands separators without precision loss or exponential notation (`e+`).
- **Sheet Dismissal during In-Progress Form Edits**: If a user has uncommitted changes in a sheet, ESC key or backdrop click should safely close or confirm dismissal without corrupting backend entity state.
- **Unauthenticated Shell State**: When auth token expires or user logs out, the shell must gracefully redirect or show skeleton states rather than flashing mock admin credentials.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST register `@radix-ui/react-direction` in `frontend/package.json` and wrap the application root layout in `<DirectionProvider dir="rtl">`.
- **FR-002**: System MUST update `frontend/src/components/ui/select.tsx` so that `SelectTrigger` aligns value and placeholder text to `text-start` (right-aligned in RTL) and aligns popup items correctly.
- **FR-003**: System MUST create reusable form field components (`PhoneField`, `EmailField`, `MoneyField`) in `frontend/src/components/shared/` or `frontend/src/components/ui/` with embedded normalization, validation, and error display.
- **FR-004**: System MUST consolidate `statusLabelMap`, `priorityLabelMap`, and `roleLabelMap` into a single shared module (`frontend/src/lib/label-maps.ts`), eliminating all duplicated definitions across `leads/page.tsx`, `dashboard/page.tsx`, and `shell.tsx`.
- **FR-005**: System MUST extract all magic constants (USD/EUR conversion rates, OTP resend timer 120s, default pagination limits 12/50/5) into `frontend/src/lib/constants.ts`.
- **FR-006**: System MUST update the login page (`/login`) to use the verified, tested `validateIranianPhone` helper instead of hand-rolled custom regex.
- **FR-007**: System MUST eliminate the fake default mock user (`09121234567`) in `Shell.tsx`, requiring caller-provided user state and rendering a clean loading/empty state when unauthenticated.
- **FR-008**: System MUST implement `frontend/src/components/ui/sheet.tsx` wrapping `@radix-ui/react-dialog` following shadcn forwardRef standards, including `Sheet`, `SheetContent`, `SheetHeader`, `SheetTitle`, `SheetDescription`, and `SheetClose`.
- **FR-009**: System MUST migrate `DealDetailSheet` (`deal-sheet.tsx`) and `CustomerProfileSheet` (`customer-profile-sheet.tsx`) to use `ui/sheet.tsx`, enabling native ESC dismissal, backdrop dismissal, and focus trapping.
- **FR-010**: System MUST replace emojis in the AI Assistant quick prompts (`🔍`, `📊`, `⏰`) and deal toast titles (`🎉`) with corresponding Lucide icons (`Search`, `BarChart3`, `Clock`).
- **FR-011**: System MUST replace mechanical raw `<button>` icon and text elements across `deal-sheet.tsx`, `customer-profile-sheet.tsx`, `ai-assistant-drawer.tsx`, `shell.tsx`, `notification-bell.tsx`, `leads/page.tsx`, `customers/page.tsx`, `pipeline/page.tsx`, `calendar/page.tsx`, `automations/page.tsx`, `trash/page.tsx`, and `login/page.tsx` with shadcn `Button` primitives.
- **FR-012**: System MUST replace raw search `<input>` and text input elements across `/leads`, `/customers`, `/login`, and `ai-assistant-drawer.tsx` with shadcn `Input` primitives.
- **FR-013**: System MUST resolve the dead component status of `ui/tabs.tsx` and `ui/card.tsx` by adopting them across repetitive customer tabs, profile details, and dashboard/list-card sites.
- **FR-014**: System MUST maintain strict Vazirmatn typography, zero hardcoded styling, and RTL logical utility classes (`start`, `end`, `ms-`, `me-`) across all modified components.
- **FR-015**: System MUST pass all frontend verification gates: `npm run typecheck`, `npm run lint`, and `npm test` with zero regressions.

### Key Entities

- **Direction Context**: Application-level React context providing RTL orientation to all downstream Radix UI primitives.
- **Form Input Primitives (`PhoneField`, `EmailField`, `MoneyField`)**: Standardized input wrappers encapsulating Persian number normalization, validation feedback, and thousands separation.
- **Label & Variant Maps**: Centralized dictionaries mapping backend enum strings (leads status, priority, user roles) to localized Persian titles and semantic badge variants.
- **Sheet Drawer**: Standardized slide-out drawer primitive managing overlay animations, accessibility focus, and keyboard dismissal.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the 17 Radix Select dropdown sites across the application display properly right-aligned trigger values and correct RTL popup geometry.
- **SC-002**: Elimination of ~150 lines of duplicate phone, email, and label-map code across `leads`, `customers`, and `dashboard` modules.
- **SC-003**: 100% of raw icon buttons and inputs in scope are migrated to shadcn `Button` and `Input` primitives with full focus-visible and disabled support.
- **SC-004**: Zero emojis remaining in the active user interface, replaced by standardized Lucide SVG icons.
- **SC-005**: Both `DealDetailSheet` and `CustomerProfileSheet` close within <100ms upon `Escape` key press or backdrop click.
- **SC-006**: Complete eradication of the fake mock user (`09121234567`) from `Shell.tsx`.
- **SC-007**: Frontend typecheck (`npm run typecheck`), linting (`npm run lint`), and unit test suite (`npm test`) pass with 0 errors and 0 warnings.

---

## Assumptions

- Radix UI `@radix-ui/react-dialog` is already installed and fully compatible with creating `ui/sheet.tsx`.
- `@radix-ui/react-direction` is available in `node_modules` and simply requires explicit registration in `package.json`.
- All backend APIs remain unchanged; this feature is strictly client-side architecture, UX polish, and code deduplication.
- Existing unit tests in `frontend/src` will continue to pass and new component tests can be added as needed.
