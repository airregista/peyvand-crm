# Tasks: Complete Chart Visual Overhaul & Contrast Restoration

**Input**: Design documents from `/specs/015-charts-visual-overhaul/`  
**Prerequisites**: plan.md, spec.md, research.md, data-model.md

---

## Phase 1: User Story 1 - Anti-Truncation & BarChart Layout Overhaul (Priority: P1) 🎯 MVP

- [X] T001 [US1] Refactor `frontend/src/components/charts/bar-chart.tsx` to native HTML/Tailwind flex rows with full Persian label display and full-width progress tracks
- [X] T002 [US1] Add Top-10 adaptive toggle ("مشاهده همه" / "۱۰ مورد برتر") and scrollable container in `frontend/src/components/charts/bar-chart.tsx`

---

## Phase 2: User Story 2 - High-Contrast Sales Funnel Redesign (Priority: P1)

- [X] T003 [US2] Enhance `frontend/src/components/charts/funnel-chart.tsx` with high-contrast text colors (`fill-white` with text-shadow) and centered connecting pills

---

## Phase 3: User Story 3 - Spacious Revenue Trend Chart (Priority: P2)

- [X] T004 [US3] Expand left padding margin to 92px and adjust Y-axis labels in `frontend/src/components/charts/trend-area-chart.tsx`

---

## Phase 4: Polish & Test Verification

- [X] T005 Update unit tests in `frontend/src/components/charts/__tests__/chart-components.test.tsx` and run full test suite
