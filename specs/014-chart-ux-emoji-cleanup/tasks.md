# Tasks: Chart UX Polish, Layout Fixes & Total Emoji Elimination

**Input**: Design documents from `/specs/014-chart-ux-emoji-cleanup/`  
**Prerequisites**: plan.md (required), spec.md (required), research.md, data-model.md, contracts/, quickstart.md  
**Tests**: Unit tests in `frontend/src/components/charts/__tests__/chart-components.test.tsx` and automated static scanner.

---

## Phase 1: Setup & Tooling (Shared Infrastructure)

**Purpose**: Verification of environment and static tooling for zero-emoji enforcement

- [X] T001 Inspect and verify dependencies in `frontend/package.json`
- [X] T002 [P] Create static emoji verification script in `frontend/scripts/scan-emojis.js`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared visual primitives and icon availability required across all user stories

**⚠️ CRITICAL**: Must complete before user story modifications

- [X] T003 [P] Verify imports and availability of Lucide icons (`Target`, `Clock`, `TrendingUp`, `Check`, `X`, `ArrowDown`) in `frontend/src/components/charts/`

**Checkpoint**: Foundation ready — user story tasks can begin.

---

## Phase 3: User Story 1 - Total Emoji Elimination Across All UI Components (Priority: P1) 🎯 MVP

**Goal**: Remove 100% of raw unicode emojis and symbol characters across all frontend components and replace them with semantic, accessible Lucide/shadcn icons.

**Independent Test**: Static scanner `node frontend/scripts/scan-emojis.js` returns 0 matches, and GaugeChart renders Lucide icons in status badges.

### Implementation for User Story 1

- [X] T004 [P] [US1] Replace unicode emojis (🎯, ⏳, 🚀) with Lucide icons (`Target`, `Clock`, `TrendingUp`) in `frontend/src/components/charts/gauge-chart.tsx`
- [X] T005 [P] [US1] Replace unicode symbol `✓` with Lucide `Check` icon in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T006 [P] [US1] Replace unicode symbol `✓` with Lucide `Check` icon in `frontend/src/components/automations/automation-flow-canvas.tsx`
- [X] T007 [P] [US1] Replace unicode symbol `✕` with Lucide `X` icon in `frontend/src/app/(dashboard)/leads/page.tsx`
- [X] T008 [US1] Update unit test assertions to match clean Persian text without emojis in `frontend/src/components/charts/__tests__/chart-components.test.tsx`

**Checkpoint**: User Story 1 complete and independently verified (Zero emojis in codebase).

---

## Phase 4: User Story 2 - Performance Bar Chart Anti-Collision & Adaptive Responsive Rows (Priority: P1)

**Goal**: Refactor `BarChart` to a two-tier stacked layout (labels on upper row, full-width progress bar on lower row), enforce minimum 48px row height, and add adaptive Top-10 display with scroll container for large datasets.

**Independent Test**: Load BarChart with 30+ items; verify that agent names and values appear above the bars with zero collision, row height is ≥ 48px without squishing, and Top-10 toggle with scroll works cleanly.

### Implementation for User Story 2

- [X] T009 [US2] Refactor row geometry to stacked two-tier layout (labels on upper tier, progress bar on lower tier) in `frontend/src/components/charts/bar-chart.tsx`
- [X] T010 [US2] Enforce minimum row height of 48px and add responsive full-width progress track styling in `frontend/src/components/charts/bar-chart.tsx`
- [X] T011 [US2] Implement Top-10 adaptive display with interactive toggle ("مشاهده همه" / "۱۰ مورد برتر") and scrollable container in `frontend/src/components/charts/bar-chart.tsx`
- [X] T012 [US2] Add unit tests for stacked row layout, row height, and Top-10 toggle in `frontend/src/components/charts/__tests__/chart-components.test.tsx`

**Checkpoint**: User Story 2 complete and independently verified (Readable bar charts with zero text collisions and no vertical squishing).

---

## Phase 5: User Story 3 - Redesigned Sales Funnel Progression & Legible Drop-off Metrics (Priority: P1)

**Goal**: Replace floating unstyled red drop-off text with a centered connecting pill badge featuring downward arrow icons, clear conversion/drop-off percentages, and boundary-aware tooltips.

**Independent Test**: View funnel chart in dashboard/reporting; verify centered connecting pill badges with `ArrowDown` icon between stages, no floating red text, and readable tooltips.

### Implementation for User Story 3

- [X] T013 [US3] Implement centered connecting pill badges with `ArrowDown` icon, conversion rate, and drop-off rate in `frontend/src/components/charts/funnel-chart.tsx`
- [X] T014 [US3] Remove floating unstyled red text and fix tooltip positioning to prevent overlap with adjacent stages in `frontend/src/components/charts/funnel-chart.tsx`
- [X] T015 [US3] Add unit tests for connecting pill badges and conversion metrics in `frontend/src/components/charts/__tests__/chart-components.test.tsx`

**Checkpoint**: User Story 3 complete and independently verified (Shadcn-themed connecting pills with clean funnel progression).

---

## Phase 6: User Story 4 - Revenue Trend Area Chart Axis Padding & Baseline Legibility (Priority: P2)

**Goal**: Expand left margin padding `pad.left` from 60px to 86px, reposition Y-axis labels with breathing room, and ensure zero baseline and plot dots do not overlap Persian currency values.

**Independent Test**: Render revenue trend chart; verify at least 15px clearance between Y-axis labels ("۰ ت", "۱.۶ م ت") and plot lines/dots, and distinct separation of "فروردین" from axis ticks.

### Implementation for User Story 4

- [X] T016 [US4] Expand left margin padding `pad.left` from 60px to 86px in `frontend/src/components/charts/trend-area-chart.tsx`
- [X] T017 [US4] Reposition Y-axis tick labels to `pad.left - 12` with baseline vertical clearance in `frontend/src/components/charts/trend-area-chart.tsx`
- [X] T018 [US4] Add unit tests for axis clearance and padding geometry in `frontend/src/components/charts/__tests__/chart-components.test.tsx`

**Checkpoint**: User Story 4 complete and independently verified (Clean monetary axis without data collisions).

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: Full regression testing, automated emoji audit, and visual sanity checks

- [X] T019 [P] Run automated zero-emoji static scanner `node frontend/scripts/scan-emojis.js`
- [X] T020 Run complete Vitest test suite via `npm --prefix frontend test`
- [X] T021 Perform visual sanity checks on `/dashboard` and `/reporting` per `quickstart.md`

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    Setup["Phase 1: Setup (T001, T002)"] --> Foundation["Phase 2: Foundational (T003)"]
    Foundation --> US1["Phase 3: US1 - Emoji Elimination (T004-T008)"]
    Foundation --> US2["Phase 4: US2 - BarChart Refactor (T009-T012)"]
    Foundation --> US3["Phase 5: US3 - FunnelChart Redesign (T013-T015)"]
    Foundation --> US4["Phase 6: US4 - TrendAreaChart Padding (T016-T018)"]
    US1 --> Polish["Phase 7: Polish & Full Verification (T019-T021)"]
    US2 --> Polish
    US3 --> Polish
    US4 --> Polish
```

### Parallel Opportunities

- T004, T005, T006, T007 (US1 emoji replacements in different files) can run in parallel.
- US1, US2, US3, and US4 modify different component files (`gauge-chart.tsx`, `bar-chart.tsx`, `funnel-chart.tsx`, `trend-area-chart.tsx`) and can be implemented in parallel or sequentially.
- T019, T020 (Polish tests and scans) can execute once implementation tasks conclude.

---

## Implementation Strategy

### MVP First (User Story 1)
1. Complete Phase 1 & 2 (Setup & Foundational).
2. Execute Phase 3 (US1: Total Emoji Elimination).
3. Validate: Run `node frontend/scripts/scan-emojis.js` and Vitest to prove zero emojis.

### Incremental Feature Delivery
1. US1: Emoji Removal across app & tests.
2. US2: BarChart 2-tier stacked layout, min-height & Top-10 toggle.
3. US3: FunnelChart connecting pill badges & tooltips.
4. US4: TrendAreaChart padding & baseline clearance.
5. Final Polish: End-to-end test suite execution.
