# Implementation Plan: Chart UX Polish, Layout Fixes & Total Emoji Elimination

**Branch**: `014-chart-ux-emoji-cleanup` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/014-chart-ux-emoji-cleanup/spec.md` addressing 10 user-flagged visual/UX defects in dashboard & reporting charts, and enforcing a strict zero-emoji mandate across the entire CRM system.

---

## Summary

This plan addresses all chart readability, alignment, and formatting issues identified by the user in `/dashboard` and `/reporting`:
1. **Zero-Emoji Elimination**: Replace all unicode emojis (🎯, ⏳, 🚀, ✓, ✕) with accessible, themed `lucide-react` / `shadcn` icons (`Target`, `Clock`, `TrendingUp`, `Check`, `X`) in `GaugeChart`, `Automations`, `Leads`, and unit test assertions.
2. **BarChart Overhaul**: Refactor `BarChart` into a two-tier stacked layout (labels and metrics on top row, full-width progress bar on bottom row), completely preventing text-to-bar overlap. Enforce a minimum row height of 48px, provide an adaptive Top-10 display with a "نمایش همه" toggle, and wrap large lists in an accessible vertical scroll container.
3. **FunnelChart Redesign**: Replace floating unstyled red drop-off text with a centered, styled connecting pill badge featuring downward directional icons, clear conversion/drop-off percentages, and boundary-aware tooltips.
4. **TrendAreaChart Clearance**: Expand left padding from 60px to 86px, reposition Y-axis labels with breathing room, and prevent baseline/dot collision with Persian currency values.

---

## Technical Context

**Language/Version**: TypeScript 5.4+ / React 18 / Next.js 14+ (App Router)  
**Primary Dependencies**: Next.js 14+, Tailwind CSS, `lucide-react`, `shadcn/ui` components (`Badge`, `Button`, `Card`, `Tooltip`)  
**Storage**: N/A (Frontend visual and component layout refactoring; existing API contracts unchanged)  
**Testing**: Vitest (`npm --prefix frontend test`) / React Testing Library  
**Target Platform**: Responsive Web (Mobile 360px to Desktop 4K; native RTL `dir="rtl"`)  
**Project Type**: Web Application (Next.js Frontend)  
**Performance Goals**: Renders under 16ms (60 FPS smooth interactions), zero layout shift (CLS = 0)  
**Constraints**: Zero raw HTML tags (Principle II), 100% Vazirmatn typography, zero raw unicode emojis  
**Scale/Scope**: 5 chart components, 2 dashboard/reporting pages, 2 automation/lead pages, 1 test suite  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Status | Verification |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All work specified and planned in `specs/` | PASS | Fully documented in `specs/014-chart-ux-emoji-cleanup/` |
| **II. Frontend Architectural Purity** | 100% shadcn/ui primitives, zero raw HTML tags, Vazirmatn font, RTL | PASS | Uses shadcn `Badge`, `Button`, `Card`; SVG elements strictly for graphical chart shapes |
| **II. Zero-Emoji Mandate** | Strict prohibition of raw unicode emojis | PASS | Replaces all emojis with Lucide icons |
| **III. Backend RBAC** | Preserves 3-tier RBAC rules | PASS | Read-only UI changes; API security unchanged |
| **VI. Ponytail Simplicity** | Minimal code, shortest working diff, native SVG/CSS | PASS | Enhances existing in-house SVG charts without adding heavy external charting libraries |

---

## Project Structure

### Documentation (this feature)

```text
specs/014-chart-ux-emoji-cleanup/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 decisions & alternatives
├── data-model.md        # Phase 1 data contracts & prop interfaces
├── quickstart.md        # Phase 1 validation scenarios
├── checklists/
│   └── requirements.md  # Spec quality checklist (16/16 pass)
└── contracts/
    └── chart-components-contract.md # UI component rendering contracts
```

### Source Code Modifications

```text
frontend/src/
├── components/
│   ├── charts/
│   │   ├── gauge-chart.tsx        # Eliminate emojis (🎯, ⏳, 🚀) -> Lucide icons + Badges
│   │   ├── bar-chart.tsx          # Stacked 2-tier row layout, min 48px row, Top-10 toggle & scroll
│   │   ├── funnel-chart.tsx       # Centered connecting pill badges with ArrowDown, clean tooltips
│   │   ├── trend-area-chart.tsx   # pad.left = 86px, Y-axis clearance, baseline offset
│   │   └── __tests__/
│   │       └── chart-components.test.tsx # Update test assertions to match clean Persian text
│   └── automations/
│       └── automation-flow-canvas.tsx    # Replace ✓ with Lucide Check icon
├── app/(dashboard)/
│   ├── automations/
│   │   └── page.tsx               # Replace ✓ with Lucide Check icon
│   └── leads/
│       └── page.tsx               # Replace ✕ with Lucide X icon
```

---

## Phases & Execution Strategy

### Phase 0: Outline & Research *(Completed)*
- Documented findings in [research.md](./research.md).
- Confirmed Lucide icon mappings and verified zero external charting libraries required.

### Phase 1: Design & Contracts *(Completed)*
- Defined component interfaces in [data-model.md](./data-model.md).
- Specified UI contracts in [contracts/chart-components-contract.md](./contracts/chart-components-contract.md).
- Authored step-by-step verification commands in [quickstart.md](./quickstart.md).

### Phase 2: Implementation (Task Breakdown via `/speckit-tasks`)
- Task Group 1: Emoji Elimination across `gauge-chart.tsx`, `automations/page.tsx`, `automation-flow-canvas.tsx`, `leads/page.tsx`.
- Task Group 2: `BarChart` two-tier row refactor, min-height 48px, Top-10 adaptive toggle & scrollable container.
- Task Group 3: `FunnelChart` connecting pill badge with `ArrowDown` icon and conversion/drop-off rates.
- Task Group 4: `TrendAreaChart` padding expansion (`pad.left = 86px`) and Y-axis/baseline clearance.
- Task Group 5: Test suite update in `chart-components.test.tsx` and automated zero-emoji static scan.

---

## Complexity Tracking

*No constitution violations. Complexity score: Minimal (direct in-place refactor of existing lightweight components).*
