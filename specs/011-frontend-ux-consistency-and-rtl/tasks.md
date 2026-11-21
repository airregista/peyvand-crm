# Tasks: Frontend UX Consistency, Component Deduplication, and RTL Fixes

**Input**: Design documents from `/specs/011-frontend-ux-consistency-and-rtl/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependency registration and baseline verification

- [X] T001 Register `@radix-ui/react-direction` in `frontend/package.json` and sync lockfile via `npm install`
- [X] T002 [P] Verify baseline test and typecheck status via `npm run typecheck` and `npm test` in `frontend/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core primitives, dictionaries, and constants that user story implementations depend on

- [X] T003 [P] Create application constants in `frontend/src/lib/constants.ts` quoting USD=65000, EUR=70000, OTP=120s, and page sizes
- [X] T004 [P] Create centralized label maps for status, priority, and roles in `frontend/src/lib/label-maps.ts`
- [X] T005 [P] Create unit test for constants in `frontend/src/lib/__tests__/constants.test.ts`
- [X] T006 [P] Create unit test for label maps in `frontend/src/lib/__tests__/label-maps.test.ts`
- [X] T007 [P] Create shared `<PhoneField>` component with Persian digit normalization and 11-digit Iranian mobile validation in `frontend/src/components/shared/phone-field.tsx`
- [X] T008 [P] Create shared `<EmailField>` component with email validation in `frontend/src/components/shared/email-field.tsx`
- [X] T009 [P] Create shared `<MoneyField>` component with Persian thousands formatting in `frontend/src/components/shared/money-field.tsx`
- [X] T010 [P] Create shared accessible `<Sheet>` component wrapping `@radix-ui/react-dialog` in `frontend/src/components/ui/sheet.tsx`

**Checkpoint**: Foundation ready — all shared primitives and constants available for user story adoption.

---

## Phase 3: User Story 1 - Native RTL Dropdown Navigation & Selection (Priority: P1) 🎯 MVP

**Goal**: Mount DirectionProvider at the root layout and right-align SelectTrigger value and placeholder text across all 17 Radix Select dropdown sites.  
**Independent Test**: Navigate to `/leads` or `/pipeline`, open status or priority dropdown; verify value text aligns to right (`text-start`), chevron sits on left, and popup offset calculates from the right edge.

- [X] T011 [US1] Mount `<DirectionProvider dir="rtl">` wrapping the provider tree in `frontend/src/app/layout.tsx`
- [X] T012 [US1] Update `SelectTrigger` styling from `[&>span]:text-center` to `[&>span]:text-start` in `frontend/src/components/ui/select.tsx`
- [X] T013 [US1] Verify typecheck and browser smoke for Radix Select RTL behavior via `npm run typecheck` in `frontend/`

**Checkpoint**: User Story 1 (MVP) is fully functional and testable independently.

---

## Phase 4: User Story 2 - Unified Form Inputs & Label Maps (Priority: P2)

**Goal**: Replace duplicate phone/email/money validation code and inline label dictionaries across Leads, Customers, Dashboard, Pipeline, and Profile Sheets with the shared components.  
**Independent Test**: Create or edit a lead and customer; verify Persian digit normalization on typing/pasting, 11-digit mobile warning, and identical badge color variants across all pages.

- [X] T014 [P] [US2] Adopt `statusLabelMap`, `priorityLabelMap`, `<PhoneField>`, and `<EmailField>` in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T015 [P] [US2] Adopt `<PhoneField>`, `<EmailField>`, and label maps in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T016 [P] [US2] Adopt `statusLabelMap` and `roleLabelMap` in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T017 [P] [US2] Adopt `roleLabelMap` in `frontend/src/components/layout/shell.tsx`
- [X] T018 [P] [US2] Adopt `<MoneyField>` in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T019 [P] [US2] Adopt `<MoneyField>` in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T020 [US2] Adopt `<PhoneField>` and `<EmailField>` in `frontend/src/components/customers/customer-profile-sheet.tsx`
- [X] T021 [US2] Run unit test suites to verify form field normalization and label maps via `npm test` in `frontend/`

**Checkpoint**: User Stories 1 AND 2 are complete and independently testable.

---

## Phase 5: User Story 3 - Production Hardening & Fake Data Eradication (Priority: P2)

**Goal**: Centralize FX rates and page sizes, standardize login phone validation, and eliminate the fallback mock user (`09121234567`) in `Shell.tsx`.  
**Independent Test**: Check `/login` rejection of invalid phone numbers and 120s countdown; verify unauthenticated `Shell` render does not flash mock admin identity.

- [X] T022 [P] [US3] Consume `USD_TO_IRR_RATE` and `EUR_TO_IRR_RATE` from `constants.ts` in `frontend/src/lib/formatters.ts`
- [X] T023 [P] [US3] Consume `DEFAULT_PAGE_SIZE` in `frontend/src/lib/use-list-query.ts`
- [X] T024 [P] [US3] Consume `PIPELINE_CUSTOMERS_PAGE_SIZE` in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T025 [P] [US3] Consume `DASHBOARD_LEADS_PAGE_SIZE` in `frontend/src/app/(dashboard)/dashboard/page.tsx`
- [X] T026 [US3] Update login phone validation to use `validateIranianPhone`, OTP timer to `OTP_RESEND_DELAY_SECONDS`, and migrate raw `<input>` and `<button>` elements to shadcn `Input` and `Button` in `frontend/src/app/(auth)/login/page.tsx`
- [X] T027 [US3] Remove default mock user prop (`09121234567`) and safely guard nullable user state in `frontend/src/components/layout/shell.tsx`
- [X] T028 [US3] Verify dashboard layout passes real authenticated user to Shell in `frontend/src/app/(dashboard)/layout.tsx`

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - Accessible & Standardized Side Drawers (Priority: P3)

**Goal**: Migrate `DealDetailSheet` and `CustomerProfileSheet` to `ui/sheet.tsx` to enable ESC key dismissal, backdrop dismiss, and focus trapping.  
**Independent Test**: Open a deal card or customer profile, press `Escape` key or click dimmed backdrop, and verify the drawer closes smoothly with focus restored.

- [X] T029 [US4] Migrate `DealDetailSheet` from fixed div overlay to `<Sheet>` and `<SheetContent side="right">` in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T030 [US4] Migrate `CustomerProfileSheet` from fixed div overlay to `<Sheet>` and `<SheetContent side="right">` in `frontend/src/components/customers/customer-profile-sheet.tsx`
- [X] T031 [US4] Verify deal drag-and-drop on pipeline board remains interactive after Sheet migration in `frontend/src/app/(dashboard)/pipeline/page.tsx`

**Checkpoint**: User Stories 1 through 4 are complete.

---

## Phase 7: User Story 5 - Design System Purity & Icon Consistency (Priority: P3)

**Goal**: Replace all 4 emojis in the UI with Lucide vector icons and migrate mechanical raw `<button>` and `<input>` tags to shadcn `Button` and `Input`.  
**Independent Test**: Open the AI Assistant drawer and verify quick prompts show `Search`, `BarChart3`, and `Clock` vector icons; verify focus-visible rings on icon buttons across all pages.

- [X] T032 [P] [US5] Replace emojis (🔍, 📊, ⏰) with Lucide icons (`Search`, `BarChart3`, `Clock`) and raw `<input>` with shadcn `Input` in `frontend/src/components/assistant/ai-assistant-drawer.tsx`
- [X] T033 [P] [US5] Remove celebratory emoji (🎉) in deal won toast title in `frontend/src/components/deals/deal-sheet.tsx`
- [X] T034 [P] [US5] Migrate raw button controls in `frontend/src/components/layout/shell.tsx` (dark mode toggle, mobile hamburger, close button) to shadcn `Button`
- [X] T035 [P] [US5] Migrate bell trigger and dropdown close buttons to shadcn `Button` in `frontend/src/components/layout/notification-bell.tsx`
- [X] T036 [P] [US5] Migrate raw action buttons and search input to shadcn `Button` and `Input` in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T037 [P] [US5] Migrate raw action buttons and search input to shadcn `Button` and `Input` in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T038 [P] [US5] Migrate raw buttons to shadcn `Button` in `frontend/src/app/(dashboard)/calendar/page.tsx`
- [X] T039 [P] [US5] Migrate raw buttons to shadcn `Button` in `frontend/src/app/(dashboard)/pipeline/page.tsx`
- [X] T040 [P] [US5] Migrate raw toggle buttons to shadcn `Button` in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T041 [P] [US5] Migrate raw action buttons to shadcn `Button` in `frontend/src/app/(dashboard)/trash/page.tsx`

**Checkpoint**: User Stories 1 through 5 are complete.

---

## Phase 8: User Story 6 - Component Library Deduplication (Tabs & Cards) (Priority: P3)

**Goal**: Adopt `ui/tabs.tsx` for accessible roving-tabindex tab bars on the customers page and customer sheet, and adopt `ui/card.tsx` across list-card items.  
**Independent Test**: Navigate between Customers and Companies tabs on `/customers`; verify tab switching resets pagination and list cards share unified border/padding styling.

- [X] T042 [US6] Adopt `Tabs`, `TabsList`, `TabsTrigger`, and `TabsContent` for customer/company toggle in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T043 [US6] Adopt `Tabs` for timeline/edit panels in `frontend/src/components/customers/customer-profile-sheet.tsx`
- [X] T044 [P] [US6] Adopt `Card` primitive for customer list items in `frontend/src/app/(dashboard)/customers/page.tsx`
- [X] T045 [P] [US6] Adopt `Card` primitive for lead list items in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T046 [P] [US6] Adopt `Card` primitive for campaign list items in `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [X] T047 [P] [US6] Adopt `Card` primitive for automation list items in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T048 [P] [US6] Adopt `Card` primitive for trash list items in `frontend/src/app/(dashboard)/trash/page.tsx`
- [X] T049 [P] [US6] Adopt `Card` primitive for calendar task cards in `frontend/src/app/(dashboard)/calendar/page.tsx`

**Checkpoint**: All 6 User Stories are complete and independently testable.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Quality gate verification, dead code cleanup, and index updates

- [X] T050 Run full typecheck verification via `npm run typecheck` in `frontend/`
- [X] T051 Run lint verification via `npm run lint` in `frontend/`
- [X] T052 Run full unit test suite via `npm test` in `frontend/`
- [X] T053 Execute quickstart smoke scenarios from `specs/011-frontend-ux-consistency-and-rtl/quickstart.md`, including verifying minimum 44x44px touch targets on mobile viewports
- [X] T054 Update status rows for Plans 028 through 033 to `DONE` in `plans/README.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: No dependencies — can execute immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 completion — blocks User Stories.
- **User Story 1 (Phase 3 - P1)**: Depends on Phase 1 and Phase 2. Can be delivered as standalone MVP.
- **User Story 2 & 3 (Phase 4 & 5 - P2)**: Depend on Phase 2. Disjoint file sets, can execute in parallel.
- **User Story 4 & 5 (Phase 6 & 7 - P3)**: Depend on Phase 4 (Form inputs and label maps in `leads`/`customers`/`deal-sheet`).
- **User Story 6 (Phase 8 - P3)**: Depends on Phase 6 & 7 (Tabs & Cards adopted on post-Sheet/Button state).
- **Polish (Phase 9)**: Executes after all desired user stories complete.

### Parallel Opportunities
- Within Phase 2: `constants.ts`, `label-maps.ts`, `phone-field.tsx`, `email-field.tsx`, `money-field.tsx`, and `sheet.tsx` (T003-T010) are independent files and can be written in parallel.
- Within Phase 4: Adoption across `leads/page.tsx`, `customers/page.tsx`, and `pipeline/page.tsx` (T014-T019) can run in parallel.
- Within Phase 7: Button/icon migration across separate files (`calendar`, `automations`, `trash`, `notification-bell`) (T032-T041) can run in parallel.
- Within Phase 8: Card adoption across 6 separate page files (T044-T049) can run in parallel.

---

## Implementation Strategy: MVP First (User Story 1)

1. **Step 1**: Complete Phase 1 (Register `@radix-ui/react-direction`).
2. **Step 2**: Complete Phase 2 foundational primitives (`sheet.tsx`, `phone-field.tsx`, `label-maps.ts`, `constants.ts`).
3. **Step 3**: Complete Phase 3 (User Story 1: Select RTL).
4. **VALIDATE MVP**: Open browser on `/leads` or `/pipeline` to confirm right-aligned dropdown triggers and correct RTL popup geometry.
5. **Step 4**: Progressively deliver US2 (Form fields), US3 (Hardening/Fake user), US4 (Drawers), US5 (Icons/Buttons), and US6 (Tabs/Cards).
6. **Step 5**: Execute Phase 9 quality gates (`typecheck`, `lint`, `test`).


---

## Phase 10: Convergence

**Purpose**: Remediate gaps identified during Spec 011 convergence assessment where foundation primitives were created but not yet consumed across customer, deal, and dashboard pages.

- [X] T055 [CRITICAL] Migrate `DealDetailSheet` from fixed div overlay to `<Sheet>` and `<SheetContent side="right">` in `frontend/src/components/deals/deal-sheet.tsx` per FR-009, US4/AC1, Constitution II (missing)
- [X] T056 [CRITICAL] Migrate `CustomerProfileSheet` from fixed div overlay to `<Sheet>` and `<SheetContent side="right">` in `frontend/src/components/customers/customer-profile-sheet.tsx` per FR-009, US4/AC1, Constitution II (missing)
- [X] T057 [HIGH] Adopt `statusLabelMap` and `priorityLabelMap` from `@/lib/label-maps` and delete inline duplicate definitions in `frontend/src/app/(dashboard)/leads/page.tsx` per FR-004, US2/AC3 (missing)
- [X] T058 [HIGH] Adopt `<PhoneField>` and `<EmailField>` in create lead modal in `frontend/src/app/(dashboard)/leads/page.tsx` per FR-003, US2/AC1 (missing)
- [X] T059 [HIGH] Adopt `<PhoneField>` and `<EmailField>` in create customer modal in `frontend/src/app/(dashboard)/customers/page.tsx` per FR-003, US2/AC1 (missing)
- [X] T060 [HIGH] Adopt `<PhoneField>` and `<EmailField>` in profile edit form in `frontend/src/components/customers/customer-profile-sheet.tsx` per FR-003, US2/AC1 (missing)
- [X] T061 [HIGH] Adopt `<MoneyField>` in `frontend/src/app/(dashboard)/pipeline/page.tsx` and `frontend/src/components/deals/deal-sheet.tsx` per FR-003, US2 (missing)
- [X] T062 [HIGH] Adopt `statusLabelMap`, `roleLabelMap`, and `DASHBOARD_LEADS_PAGE_SIZE` in `frontend/src/app/(dashboard)/dashboard/page.tsx` per FR-004, FR-005, US3/AC3 (missing)
- [X] T063 [HIGH] Consume `USD_TO_IRR_RATE` and `EUR_TO_IRR_RATE` in `frontend/src/lib/formatters.ts`, `DEFAULT_PAGE_SIZE` in `frontend/src/lib/use-list-query.ts`, and `PIPELINE_CUSTOMERS_PAGE_SIZE` in `frontend/src/app/(dashboard)/pipeline/page.tsx` per FR-005, US3/AC3 (missing)
- [X] T064 [HIGH] Replace quick prompt emojis with Lucide icons (`Search`, `BarChart3`, `Clock`) in `frontend/src/components/assistant/ai-assistant-drawer.tsx` and remove celebratory emoji in `frontend/src/components/deals/deal-sheet.tsx` per FR-010, US5/AC1 (missing)
- [X] T065 [HIGH] Replace raw search `<input>` elements with shadcn `Input` in `frontend/src/app/(dashboard)/leads/page.tsx`, `frontend/src/app/(dashboard)/customers/page.tsx`, and `frontend/src/components/assistant/ai-assistant-drawer.tsx` per FR-012, US5/AC3 (missing)
- [X] T066 [HIGH] Migrate raw `<button>` elements to shadcn `Button` in `frontend/src/components/layout/notification-bell.tsx`, `frontend/src/components/deals/deal-sheet.tsx`, `frontend/src/components/customers/customer-profile-sheet.tsx`, `frontend/src/components/assistant/ai-assistant-drawer.tsx`, `frontend/src/app/(dashboard)/customers/page.tsx`, `frontend/src/app/(dashboard)/calendar/page.tsx`, and `frontend/src/app/(dashboard)/automations/page.tsx` per FR-011, US5/AC2 (missing)
- [X] T067 [HIGH] Adopt `Tabs` primitive in `frontend/src/app/(dashboard)/customers/page.tsx` and `frontend/src/components/customers/customer-profile-sheet.tsx` per FR-013, US6/AC1, Constitution II (missing)
- [X] T068 [MEDIUM] Adopt `Card` primitive for list cards in `frontend/src/app/(dashboard)/leads/page.tsx`, `frontend/src/app/(dashboard)/customers/page.tsx`, `frontend/src/app/(dashboard)/campaigns/page.tsx`, `frontend/src/app/(dashboard)/automations/page.tsx`, and `frontend/src/app/(dashboard)/calendar/page.tsx` per FR-013, US6/AC2 (missing)

---

## Phase 11: Convergence

**Purpose**: Remediate gaps identified during second convergence assessment (verification gates green, but several claimed-done migrations contradict current code).

- [X] T069 [CRITICAL] Replace the inline `style={{ backgroundImage: ... }}` dot-grid background with Tailwind arbitrary-property utility classes in `frontend/src/app/(auth)/login/page.tsx` per Constitution II — Zero Hardcoded Styling (contradicts)
- [X] T070 [HIGH] Remove the 🎉 emoji from the deal won toast title in `frontend/src/components/deals/deal-sheet.tsx` per FR-010, SC-004, US5/AC1 (missing)
- [X] T071 [HIGH] Adopt `Tabs`, `TabsList`, `TabsTrigger`, and `TabsContent` from `@/components/ui/tabs`, replacing the hand-rolled `<button>` tab bar in `frontend/src/app/(dashboard)/customers/page.tsx` per FR-013, US6/AC1, Constitution II (missing)
- [X] T072 [HIGH] Migrate remaining raw `<button>` elements to shadcn `Button` in `frontend/src/app/(dashboard)/leads/page.tsx`, `frontend/src/app/(dashboard)/pipeline/page.tsx`, `frontend/src/app/(dashboard)/calendar/page.tsx`, `frontend/src/components/layout/shell.tsx`, and `frontend/src/components/assistant/ai-assistant-drawer.tsx` per FR-011, SC-003, US5/AC2 (partial)
- [X] T073 [MEDIUM] Replace the `09121234567` placeholder on the login phone input with a neutral format hint in `frontend/src/app/(auth)/login/page.tsx` per US3/AC2, SC-006 (partial)
- [X] T074 [LOW] Consolidate the inline campaign `statusLabelMap` in `frontend/src/app/(dashboard)/campaigns/page.tsx` into `@/lib/label-maps.ts` per FR-004, Constitution II (partial)
- [X] T075 [LOW] Migrate raw `<button>`/`<input>` elements to shadcn primitives in `frontend/src/components/automations/automation-detail-sheet.tsx`, `frontend/src/components/automations/automation-form-dialog.tsx`, `frontend/src/components/calendar/shamsi-date-picker.tsx`, `frontend/src/components/leads/lead-convert-dialog.tsx`, and `frontend/src/components/shared/csv-import-dialog.tsx` per Constitution II — Component Reusability (partial)

---

## Phase 12: Convergence

**Purpose**: Remediate the gap identified during third convergence assessment (all verification gates green; one partial raw-button migration remains from T075 scope).

- [X] T076 [MEDIUM] Migrate the 5 remaining raw `<button>` elements (action chips, reorder up/down, add-action, delete-action) in the multi-action sequence bar to shadcn `Button` in `frontend/src/components/automations/automation-form-dialog.tsx` per FR-011, SC-003, T075, Constitution II — Component Reusability (partial)
