# Tasks: 016-shadcn-charts-migration

**Input**: Design documents from `/specs/016-shadcn-charts-migration/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencies and shadcn chart foundational files

- [x] T001 Verify `recharts` (^3.11.0) is installed and available in `frontend/package.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core chart primitive that all chart components depend on

- [x] T002 Create official shadcn/ui chart component in `frontend/src/components/ui/chart.tsx` with `ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, and `ChartConfig`
- [x] T003 Ensure chart theme variables and CSS tokens are registered in `frontend/src/app/globals.css` and `frontend/tailwind.config.ts`

**Checkpoint**: Foundation ready - chart components can now be migrated to shadcn primitives

---

## Phase 3: User Story 1 - Official shadcn Chart Components (Priority: P1) 🎯 MVP

**Goal**: Modernize all charts to shadcn/ui primitives, fixing all overlapping numbers, squished rows, and unreadable stage labels.

- [x] T004 [P] [US1] Refactor `TrendAreaChart` in `frontend/src/components/charts/trend-area-chart.tsx` using `ChartContainer`, `AreaChart`, `Area`, `Line`, `XAxis`, `YAxis`, `CartesianGrid`, and `ChartTooltip` with RTL Persian currency formatting.
- [x] T005 [P] [US1] Refactor `BarChart` in `frontend/src/components/charts/bar-chart.tsx` with horizontal layout, minimum row heights (>= 36px) and a responsive scrollable container so bars never squish to hairlines on large user lists.
- [x] T006 [P] [US1] Refactor `DonutChart` in `frontend/src/components/charts/donut-chart.tsx` using `ChartContainer`, `PieChart`, `Pie`, `Cell`, and `ChartTooltip`.
- [x] T007 [P] [US1] Redesign `FunnelChart` in `frontend/src/components/charts/funnel-chart.tsx` into clean stepped stage cards with high-contrast text and separate transition badges for drop-off and conversion rates.
- [x] T008 [P] [US1] Update `GaugeChart` in `frontend/src/components/charts/gauge-chart.tsx` with clean SVG progress and Lucide icons.
- [x] T009 [US1] Update `ChartCard` in `frontend/src/components/charts/chart-card.tsx` to handle export and header controls seamlessly.

**Checkpoint**: All 5 chart components use official shadcn chart primitives with zero visual clipping or overlap.

---

## Phase 4: User Story 2 - Zero Emojis Across Entire UI (Priority: P1)

**Goal**: Strictly enforce zero emojis across the entire project using Lucide icons only.

- [x] T010 [US2] Run `node frontend/scripts/scan-emojis.js` to verify zero emojis across 100% of frontend files, replacing any detected emojis with Lucide icons.

---

## Phase 5: User Story 3 - Interactive Polish & Verification (Priority: P2)

**Goal**: Verify all tests, typecheck, linting, and RTL behavior.

- [x] T011 [US3] Update unit and integration tests in `frontend/src/components/charts/__tests__/chart-components.test.tsx` to validate the new shadcn chart components.
- [x] T012 [US3] Run full frontend test suite (`npm test`), TypeScript verification (`npm run typecheck`), and linting (`npm run lint`).
