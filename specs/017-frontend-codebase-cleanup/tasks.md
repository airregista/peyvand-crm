---
description: "Task list for frontend codebase cleanup, dead code elimination, and architecture normalization"
---

# Tasks: Frontend Codebase Cleanup, Dead Code Elimination, and Architecture Normalization

**Input**: Design documents from `specs/017-frontend-codebase-cleanup/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story mapping (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`)
- File paths are relative to repository root (`frontend/src/...`)

---

## Phase 1: Setup (Shared Infrastructure & Dependencies)

**Purpose**: Establish required Radix UI packages, missing primitive scaffolding, and single sources of truth.

- [X] T001 Install `@radix-ui/react-switch` and `@radix-ui/react-popover` in `frontend/package.json`
- [X] T002 Create standard shadcn Popover primitive in `frontend/src/components/ui/popover.tsx` wrapping `@radix-ui/react-popover`
- [X] T003 [P] Declare `API_BASE_URL`, `CAMPAIGN_LOGS_PAGE_SIZE`, and `DEFAULT_PAGE_SIZE` in `frontend/src/lib/constants.ts`
- [X] T004 [P] Consolidate canonical `toAsciiDigits` in `frontend/src/lib/formatters.ts` and re-export from `frontend/src/lib/validations.ts`

---

## Phase 2: Foundational (Dead Code Deletion & Core Pruning)

**Purpose**: Prune dead code, unused UI primitives, and establish clean shared utilities before user story refactoring.

**⚠️ CRITICAL**: Must complete before user story component modifications begin.

- [X] T005 [P] Delete dead unreferenced primitive file `frontend/src/components/ui/alert.tsx`
- [X] T006 [P] Delete dead unreferenced primitive file `frontend/src/components/ui/form.tsx`
- [X] T007 [P] Remove unreferenced exports `dismissToast`, `ToastVariant`, and `ToastOptions` in `frontend/src/lib/use-toast.ts`
- [X] T008 [P] Import centralized `API_BASE_URL` in `frontend/src/lib/api.ts`, `frontend/src/hooks/use-reporting-stream.ts`, and `frontend/src/app/(dashboard)/campaigns/page.tsx`
- [X] T009 [P] Refactor `frontend/src/components/ui/time-picker.tsx` to consume canonical `toAsciiDigits` from `frontend/src/lib/formatters.ts` (retiring local `toEnglishDigits`)

**Checkpoint**: Foundation ready — dead primitives deleted, core utilities deduplicated, and single sources of truth wired.

---

## Phase 3: User Story 1 - Consistent Form Inputs & Phone Validation (Priority: P1) 🎯 MVP

**Goal**: Ensure corporate and authentication forms utilize the standardized `PhoneField` component with Iranian phone normalization, LTR layout, and unified error messages.

**Independent Test**: Open `CompanyDialog` and `LoginPage`, input various Persian/Arabic numeral phone numbers, and verify automatic normalization and error handling.

- [X] T010 [P] [US1] Refactor `frontend/src/components/customers/company-dialog.tsx` to replace manual phone input with `PhoneField` from `@/components/shared/phone-field`
- [X] T011 [P] [US1] Refactor `frontend/src/app/(auth)/login/page.tsx` to replace raw phone input with `PhoneField` and bind OTP slice to `OTP_CODE_LENGTH` from `@/lib/constants`

**Checkpoint**: User Story 1 functional — zero manual, unnormalized phone inputs in company creation and login workflows.

---

## Phase 4: User Story 2 - Standardizing Non-Shadcn Primitives, Drawers & Popovers (Priority: P1)

**Goal**: Standardize custom/hand-made drawers, popovers, switches, and toasts with official Radix UI and shadcn primitives.

**Independent Test**: Open mobile navigation on small viewport, open AI assistant drawer, click notification bell, toggle switch in user admin, and verify all use Radix primitives with zero custom `fixed inset-0` backdrops.

- [X] T012 [P] [US2] Upgrade `frontend/src/components/ui/switch.tsx` to wrap `@radix-ui/react-switch` with standard `SwitchPrimitives.Root` and `SwitchPrimitives.Thumb`
- [X] T013 [P] [US2] Refactor `frontend/src/components/calendar/shamsi-date-picker.tsx` to use `<Popover>` from `@/components/ui/popover`, removing global `document.addEventListener("mousedown")` listener
- [X] T014 [P] [US2] Refactor mobile navigation drawer in `frontend/src/components/layout/shell.tsx` to use shadcn `<Sheet>` and `<SheetContent side="right">` from `@/components/ui/sheet`
- [X] T015 [P] [US2] Refactor AI assistant drawer in `frontend/src/components/assistant/ai-assistant-drawer.tsx` to use shadcn `<Sheet>` and `<SheetContent side="left">`, removing custom backdrop and `stopPropagation`
- [X] T016 [P] [US2] Refactor notification dropdown in `frontend/src/components/layout/notification-bell.tsx` to use `<Popover>` from `@/components/ui/popover`, removing manual backdrop overlay
- [X] T017 [P] [US2] Standardize `frontend/src/components/ui/toast.tsx` to eliminate raw `<button>` dismiss tag in favor of accessible button primitives

**Checkpoint**: User Story 2 functional — zero ad-hoc drawers or custom overlays remain across navigation, popovers, and primitives.

---

## Phase 5: User Story 3 - Design System Purity & Hex Color Theme Alignment (Priority: P2)

**Goal**: Eliminate hardcoded hex colors from SVG assets, align custom charts with design tokens, and upgrade pagination to shadcn standards.

**Independent Test**: Toggle between light and dark themes; verify `PeyvandLogo`, charts, and pagination adapt fills, strokes, and tracks seamlessly using CSS variables.

- [X] T018 [P] [US3] Replace 42 hardcoded hex color literals in `frontend/src/components/shared/peyvand-logo.tsx` with semantic theme tokens (`hsl(var(--primary))`, `hsl(var(--accent))`, `hsl(var(--card))`, `currentColor`)
- [X] T019 [P] [US3] Align `bar-chart.tsx`, `funnel-chart.tsx`, and `gauge-chart.tsx` in `frontend/src/components/charts/` with semantic CSS variables and `@/components/ui/chart` tokens
- [X] T020 [P] [US3] Refactor `frontend/src/components/shared/pagination-footer.tsx` to compose shadcn standard pagination primitives (`Pagination`, `PaginationContent`, `PaginationItem`, `PaginationLink`)

**Checkpoint**: User Story 3 functional — 100% of brand logo and chart elements adapt to dark/light theme tokens without hardcoded hex colors.

---

## Phase 6: User Story 4 - Unified Metric Distribution Visualization & Digit Normalization (Priority: P2)

**Goal**: Deduplicate metric progress bars across leads and sales pipeline boards into a single, high-contrast, reusable component.

**Independent Test**: Render `/leads` and `/pipeline`; verify both display the segmented ratio bar with interactive filter callbacks and identical styling.

- [X] T021 [US4] Create reusable `SegmentedMetricsBar` in `frontend/src/components/shared/segmented-metrics-bar.tsx` conforming to the data model in `data-model.md`
- [X] T022 [P] [US4] Refactor `frontend/src/app/(dashboard)/leads/components/leads-metrics-bar.tsx` and `frontend/src/app/(dashboard)/leads/page.tsx` to consume `SegmentedMetricsBar`
- [X] T023 [P] [US4] Refactor `frontend/src/app/(dashboard)/pipeline/components/pipeline-metrics-bar.tsx` and `frontend/src/app/(dashboard)/pipeline/page.tsx` to consume `SegmentedMetricsBar`

**Checkpoint**: User Story 4 functional — over 200 lines of duplicate metric markup replaced with the shared `SegmentedMetricsBar`.

---

## Phase 7: User Story 5 - Configuration Centralization, Admin Role Map Dynamic Binding & Type Safety (Priority: P2)

**Goal**: Bind user administration selectors dynamically to `roleLabelMap`, enforce `TrashItem` type safety, and standardize modal naming.

**Independent Test**: Navigate to `/admin/users` and `/trash`; verify role dropdowns render dynamically from `roleLabelMap` and trash items restore with strict compile-time types.

- [X] T024 [P] [US5] Dynamically render user role options in `frontend/src/app/(dashboard)/admin/users/page.tsx` from `roleLabelMap`, eliminating 3x duplicate `<SelectItem>` blocks
- [X] T025 [P] [US5] Strongly type soft-deleted entities in `frontend/src/app/(dashboard)/trash/page.tsx` with `TrashItem` from `@/lib/types` (eliminating `any` casting)
- [X] T026 [P] [US5] Rename `frontend/src/components/analytics/edit-user-quota-modal.tsx` to `edit-user-quota-dialog.tsx` and update imports in `frontend/src/app/(dashboard)/admin/users/page.tsx`
- [X] T027 [P] [US5] Replace hardcoded query strings `page_size=50` in `frontend/src/components/calendar/activity-dialog.tsx` and `frontend/src/components/campaigns/campaign-log-sheet.tsx` with constants from `@/lib/constants`

**Checkpoint**: User Story 5 functional — zero `any` types in trash handling, dynamic role dropdowns, and standardized dialog naming.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Full regression testing, linter validation, and quickstart scenario verification across the entire application.

- [X] T028 [P] Run `npm run typecheck` across `frontend/` to verify zero type errors
- [X] T029 [P] Run `npm run lint` across `frontend/` to verify zero lint errors or warnings
- [X] T030 Run unit tests with `npm test` across `frontend/`
- [X] T031 Execute verification scenarios from `specs/017-frontend-codebase-cleanup/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Can start immediately. No dependencies.
- **Foundational (Phase 2)**: Depends on Setup (T001-T004). BLOCKS user story phases.
- **User Stories (Phase 3 through Phase 7)**: Depend on Foundational phase completion.
  - US1 (P1): Can execute immediately after Foundational.
  - US2 (P1): Can execute immediately after Foundational (parallel with US1).
  - US3 (P2): Depends on Popover/Sheet availability from US2.
  - US4 (P2): Depends on `toAsciiDigits` from Phase 1.
  - US5 (P2): Can execute in parallel with US3 and US4.
- **Polish (Phase 8)**: Depends on completion of all user story tasks.

### User Story Dependencies

```mermaid
flowchart TD
  Setup["Phase 1: Setup (T001-T004)"] --> Foundational["Phase 2: Foundational (T005-T009)"]
  Foundational --> US1["Phase 3: US1 Form Inputs (T010-T011)"]
  Foundational --> US2["Phase 4: US2 Drawers & Popovers (T012-T017)"]
  Foundational --> US4["Phase 6: US4 Metrics Bar (T021-T023)"]
  Foundational --> US5["Phase 7: US5 Roles & Types (T024-T027)"]
  US2 --> US3["Phase 5: US3 Tokens & Charts (T018-T020)"]
  US1 --> Polish["Phase 8: Polish & Verification (T028-T031)"]
  US3 --> Polish
  US4 --> Polish
  US5 --> Polish
```

---

## Parallel Opportunities

- **Setup Phase**: T003 (`constants.ts`) and T004 (`formatters.ts`) can run in parallel.
- **Foundational Phase**: T005 (`alert.tsx` delete), T006 (`form.tsx` delete), T007 (`use-toast.ts`), T008 (`api.ts` / streams), and T009 (`time-picker.tsx`) can all run in parallel.
- **User Story 1**: T010 (`company-dialog.tsx`) and T011 (`login/page.tsx`) can run in parallel.
- **User Story 2**: T012 (`switch.tsx`), T013 (`shamsi-date-picker.tsx`), T014 (`shell.tsx`), T015 (`ai-assistant-drawer.tsx`), T016 (`notification-bell.tsx`), and T017 (`toast.tsx`) touch distinct files and can all run in parallel.
- **User Story 3**: T018 (`peyvand-logo.tsx`), T019 (`charts`), and T020 (`pagination-footer.tsx`) can run in parallel.
- **User Story 5**: T024 (`admin/users/page.tsx`), T025 (`trash/page.tsx`), T026 (`edit-user-quota-dialog.tsx`), and T027 (`activity-dialog.tsx`) can run in parallel.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (`constants.ts`, `formatters.ts`, Radix packages).
2. Complete Phase 2: Foundational (Delete dead code `alert.tsx`, `form.tsx`).
3. Complete Phase 3: User Story 1 (`company-dialog.tsx` and `login/page.tsx` adopting `PhoneField`).
4. **STOP and VALIDATE**: Verify company and login form input normalization.

### Incremental Delivery
1. Phase 1 + Phase 2 → Dead code purged, foundation ready.
2. Phase 3 (US1) → Phone normalization unified across CRM (MVP deliverable).
3. Phase 4 (US2) → All drawers (`Shell`, `AIAssistant`) and popovers (`ShamsiDatePicker`, `NotificationBell`) standardized to Radix/shadcn primitives.
4. Phase 5 (US3) → Logo hex colors replaced with theme tokens; charts aligned with design system.
5. Phase 6 (US4) → Duplicate metrics bars unified into `SegmentedMetricsBar`.
6. Phase 7 (US5) → Dynamic roles, `TrashItem` strict typing, and modal naming standardized.
7. Phase 8 → Full typecheck, lint, and test suite green.
