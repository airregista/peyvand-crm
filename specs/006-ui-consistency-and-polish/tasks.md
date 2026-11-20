# Tasks: Comprehensive UI/UX Consistency, Design System Polish, and Refinement

**Input**: Design documents from `/specs/006-ui-consistency-and-polish/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., `[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`, `[US6]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Core validation, formatting, and global theme foundation

- [X] T001 Create validation utility module for Iranian phone and RFC email validation in `frontend/src/lib/validations.ts`
- [X] T002 [P] Extend Persian formatting and numeral parsing utilities with `parsePersianDigits` in `frontend/src/lib/formatters.ts`
- [X] T003 [P] Add custom slim theme-adaptive scrollbar utilities and global scroll rules in `frontend/src/app/globals.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Primitives that MUST be complete before page-level user stories are implemented

- [X] T004 Implement centralized shadcn `Textarea` component in `frontend/src/components/ui/textarea.tsx`
- [X] T005 [P] Implement accessible shadcn `AlertDialog` composing `@radix-ui/react-dialog` in `frontend/src/components/ui/alert-dialog.tsx`
- [X] T006 [P] Implement lightweight feedback Toast hook and `<Toaster />` provider in `frontend/src/components/ui/toast.tsx` and `frontend/src/lib/use-toast.ts`
- [X] T007 Mount `<Toaster />` provider inside root layout in `frontend/src/app/layout.tsx`

**Checkpoint**: Foundation ready - all shared UI primitives and utilities ready for user stories.

---

## Phase 3: User Story 1 - Universal Button, Card & Trigger Alignment (Priority: P1)

**Goal**: Align buttons, cards, tabs, and select triggers with centered vertical text (`leading-none`), consistent icon margins, and uniform card padding.  
**Independent Test**: Visit `/dashboard`, `/leads`, `/pipeline`, `/calendar`, and `/campaigns`, visually verifying that button text is vertically centered and card layouts are balanced.

- [X] T008 [P] [US1] Align button text baselines, centered vertical layout (`items-center leading-none`), and optical icon margins in `frontend/src/components/ui/button.tsx`
- [X] T009 [P] [US1] Align cards, headers, and metric blocks with uniform padding and typography baselines in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T010 [P] [US1] Unify card padding, text centering, and action button alignment across lead table and status tags in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T011 [P] [US1] Unify Kanban deal cards, stage headers, and button baselines in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T012 [P] [US1] Align activity cards, filter tabs, and action button icons in `frontend/src/app/(dashboard)/calendar/page.tsx`
- [X] T013 [P] [US1] Align campaign summary cards, channel tabs, and action triggers in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [X] T014 [P] [US1] Align automation rule cards, trigger/action badges, and execution counters in `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: User Story 1 complete - all cards and buttons across the CRM are vertically and horizontally aligned.

---

## Phase 4: User Story 2 - Complete Eradication of Raw Unstyled HTML Tags (Priority: P1)

**Goal**: Eliminate all remaining raw HTML `<select>`, `<textarea>`, and native `confirm()` alerts across all modules, replacing them with shadcn components.  
**Independent Test**: Inspect the DOM across `/automations`, `/calendar`, `/campaigns`, `/pipeline`, `/leads`, and `/customers` to confirm 0 raw select/textarea tags remain.

- [X] T015 [US2] Replace raw `<select>` tags in `frontend/src/app/(dashboard)/automations/page.tsx` with shadcn `Select`, and replace raw delete confirmation with shadcn `AlertDialog`
- [X] T016 [P] [US2] Replace raw `<select>` and raw `<textarea>` tags in `frontend/src/app/(dashboard)/calendar/page.tsx` with shadcn `Select` and `Textarea`
- [X] T017 [P] [US2] Replace raw `<select>` and raw `<textarea>` tags in `frontend/src/app/(dashboard)/campaigns/page.tsx` with shadcn `Select` and `Textarea`, and replace raw confirm with `AlertDialog` on bulk send
- [X] T018 [P] [US2] Replace raw `<select>` tags in `frontend/src/app/(dashboard)/pipeline/page.tsx` (customer filter & stage selector) with shadcn `Select`
- [X] T019 [P] [US2] Replace raw `<select>` and raw `<textarea>` tags in `frontend/src/components/deals/deal-sheet.tsx` with shadcn `Select` and `Textarea`
- [X] T020 [P] [US2] Replace raw `<textarea>` in `frontend/src/components/customers/customer-profile-sheet.tsx` and `frontend/src/app/(dashboard)/leads/page.tsx` with shadcn `Textarea`

**Checkpoint**: User Story 2 complete - 100% of dropdowns, textareas, and confirm dialogs use shadcn/ui components.

---

## Phase 5: User Story 3 - Persian Localization for Numeric Inputs & Values (Priority: P1)

**Goal**: Accept both Persian (`۰-۹`) and English (`0-9`) numerals in numeric inputs, normalize values, and render live Persian currency formatting helpers.  
**Independent Test**: Type Persian or English digits in deal and campaign value inputs; verify clean parsing and live Persian currency helper label (`معادل: ۱۸۵,۰۰۰,۰۰۰ تومان`).

- [X] T021 [US3] Add Persian/English numeral normalization (`parsePersianDigits`) and live currency helper label below deal value input in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T022 [P] [US3] Add Persian numeral conversion and dynamic currency helper text in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T023 [P] [US3] Add Persian numeral normalization and budget formatting in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [X] T024 [P] [US3] Format all dashboard metric values, revenue numbers, and customer counts with Persian digits via `toPersianDigits` in `frontend/src/app/(dashboard)/dashboard/page.tsx`

**Checkpoint**: User Story 3 complete - numeric inputs accept Persian digits seamlessly and format currency in Tomans.

---

## Phase 6: User Story 4 - Strict Phone & Email Validation with Persian Feedback (Priority: P1)

**Goal**: Enforce 11-digit maximum limit, support mobile (`09...`) and landline (`0...`), auto-normalize on paste, and validate email syntax with immediate Persian feedback.  
**Independent Test**: Try typing >11 digits, invalid letters, or bad email format in Customer/Lead forms; verify real-time Persian validation errors and paste normalization.

- [X] T025 [US4] Integrate `validateIranianPhone` (accepting mobile `09` and landline `0`), paste normalization, and `validateEmail` with real-time Persian error feedback in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T026 [P] [US4] Integrate phone (11 digits, paste auto-clean) and email validation with real-time Persian feedback in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T027 [P] [US4] Integrate phone and email validation with real-time Persian feedback in `frontend/src/components/customers/customer-profile-sheet.tsx`
- [X] T028 [P] [US4] Enforce 11-digit maximum limit and paste normalization in login phone input in `frontend/src/app/(auth)/login/page.tsx`

**Checkpoint**: User Story 4 complete - phone and email fields across all forms strictly validate and normalize Iranian numbers.

---

## Phase 7: User Story 5 - Deal Sheet Status Indicator, Action Safety & Action Feedback Toasts (Priority: P1)

**Goal**: Display prominent status badge in deal sheet, lock terminal deals against no-op clicks, provide RBAC reopen action for managers, and deliver instant toast confirmations.  
**Independent Test**: Open a won deal in `/pipeline` (verify green status badge and disabled win button); test reopening as admin; save deal changes and verify toast notification.

- [X] T029 [US5] Add prominent deal status badge (`در جریان` blue, `موفق` green, `باخت` red) next to "وضعیت جاری" in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T030 [US5] Lock status buttons on terminal deals (`won` / `lost`) and implement role-based "بازگشایی مجدد معامله" button for `admin` and `sales_manager` in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T031 [US5] Integrate `useToast` feedback notifications on deal save, status transition, and reopen actions in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T032 [P] [US5] Integrate `useToast` feedback notifications across lead status changes, customer creation, and automation rule deletion in `frontend/src/app/(dashboard)/leads/page.tsx`, `frontend/src/app/(dashboard)/customers/page.tsx`, and `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: User Story 5 complete - deal drawer clearly communicates state, prevents accidental modifications, and issues feedback toasts.

---

## Phase 8: User Story 6 - Shamsi Calendar Date Picking, Global Scrollbars & Persistent Layout (Priority: P2)

**Goal**: Implement interactive Shamsi calendar popover picker for task dates, theme-adaptive slim scrollbars, and anchor the desktop sidebar footer.  
**Independent Test**: Pick a custom Shamsi date when creating a task in `/calendar`; scroll tall pages and verify sidebar footer never leaves view.

- [X] T033 [US6] Implement reusable `ShamsiDatePicker` component with Shamsi month grid popover in `frontend/src/components/calendar/shamsi-date-picker.tsx`
- [X] T034 [US6] Integrate `ShamsiDatePicker` into task creation dialog in `frontend/src/app/(dashboard)/calendar/page.tsx` allowing arbitrary Shamsi date selection alongside quick presets
- [X] T035 [P] [US6] Configure desktop sidebar `<aside>` as `h-screen sticky top-0 overflow-y-auto` in `frontend/src/components/layout/shell.tsx` ensuring the profile card and AI assistant button remain permanently accessible
- [X] T036 [P] [US6] Streamline desktop header on `lg:` viewports in `frontend/src/components/layout/shell.tsx`, removing redundant brand text while keeping notification bell and theme toggle

**Checkpoint**: User Story 6 complete - Shamsi task scheduling is flexible and desktop ergonomics are optimized.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end verification and quality gate enforcement across the entire codebase

- [X] T037 Verify all quickstart scenarios in `specs/006-ui-consistency-and-polish/quickstart.md`
- [X] T038 [P] Run `npm run typecheck` and `npm run lint` in `frontend/` to ensure zero compilation or lint errors
- [X] T039 Run frontend and backend test suites (`npm test` in `frontend/` and `pytest` in `backend/`)

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
graph TD
    Phase1[Phase 1: Setup] --> Phase2[Phase 2: Foundational Primitives]
    Phase2 --> US1[Phase 3: US1 Button & Card Alignment]
    Phase2 --> US2[Phase 4: US2 Eradicate Raw HTML Tags]
    Phase2 --> US3[Phase 5: US3 Persian Numeric Inputs]
    Phase2 --> US4[Phase 6: US4 Phone & Email Validation]
    Phase2 --> US5[Phase 7: US5 Deal Status & Toasts]
    Phase2 --> US6[Phase 8: US6 Shamsi Date & Layout]
    US1 --> Polish[Phase 9: Polish & Verification]
    US2 --> Polish
    US3 --> Polish
    US4 --> Polish
    US5 --> Polish
    US6 --> Polish
```

### User Story Dependencies

- **US1 (P1)**: Depends on Foundational Phase (T001-T007). Independent of other user stories.
- **US2 (P1)**: Depends on Foundational Phase (T004 Textarea, T005 AlertDialog). Can proceed in parallel with US1.
- **US3 (P1)**: Depends on Foundational Phase (T002 formatters). Can proceed in parallel.
- **US4 (P1)**: Depends on Foundational Phase (T001 validations). Can proceed in parallel.
- **US5 (P1)**: Depends on Foundational Phase (T006 Toast) and T019 (Deal Sheet select upgrade).
- **US6 (P2)**: Depends on Foundational Phase (T002 formatters, T003 scrollbars). Can proceed in parallel.

### Parallel Opportunities

- **Setup & Foundational**: T002, T003, T005, T006 can run in parallel.
- **User Story 1**: T008, T009, T010, T011, T012, T013, T014 touch different page files and can run in parallel.
- **User Story 2**: T016, T017, T018, T019, T020 touch distinct routes/sheets and can run in parallel.
- **User Story 4**: T025, T026, T027, T028 touch distinct pages/sheets and can run in parallel.
- **Verification**: T038 and T039 can run in parallel.

---

## Implementation Strategy

### MVP First (Phases 1, 2, and User Story 1 + User Story 2)
1. Complete Setup (T001-T003) & Foundational (T004-T007).
2. Complete US1 & US2 (T008-T020): All raw tags eliminated and visual alignment unified.
3. Validate in browser on `:3000`.

### Incremental Delivery
1. Add US3 (Persian numerals & currency helper) → Validate.
2. Add US4 (Phone & email validation) → Validate.
3. Add US5 (Deal sheet status badge, RBAC reopen, feedback toasts) → Validate.
4. Add US6 (Shamsi task picker, sticky sidebar, slim scrollbar) → Validate.
5. Run Final Polish (T037-T039) → Full test suites passing.

---

## Phase 10: Convergence

- [X] T040 Replace native confirm() and alert() in `frontend/src/app/(dashboard)/trash/page.tsx` with shadcn `AlertDialog` and `useToast` feedback per FR-014, FR-015, SC-010 (partial)
- [X] T041 Replace native alert() in `frontend/src/components/shared/csv-import-dialog.tsx` with `useToast` notification per FR-014, SC-001 (partial)
