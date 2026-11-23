# Implementation Plan: 016-shadcn-charts-migration

**Branch**: `016-shadcn-charts-migration` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-shadcn-charts-migration/spec.md`

## Summary

Migrate all charts and visual statistics across Peyvand CRM to official shadcn/ui chart components (`recharts` + `@/components/ui/chart.tsx`), fix all layout overlapping issues, implement clean scrollable containers for dense bar charts, modernize funnel stages with clean contrast and conversion badges, and enforce strictly zero emojis with 100% Persian typography (`font-vazirmatn`) and RTL support.

## Technical Context

**Language/Version**: TypeScript 5+, React 19, Next.js 16 (App Router)
**Primary Dependencies**: `recharts` (^3.11.0), `lucide-react`, Tailwind CSS, `@/components/ui/` (shadcn/ui)
**Storage**: N/A (Frontend visual analytics and chart components)
**Testing**: Vitest + React Testing Library (`chart-components.test.tsx`)
**Target Platform**: Desktop & Mobile Web (Responsive RTL)
**Project Type**: Web application (Next.js frontend)
**Performance Goals**: 60fps chart rendering, no layout shifts, responsive resize
**Constraints**: 100% Vazirmatn font, RTL direction, zero raw unicode emojis, zero native unstyled HTML tags
**Scale/Scope**: 5 chart components (`TrendAreaChart`, `BarChart`, `DonutChart`, `FunnelChart`, `GaugeChart`), `ChartCard`, and their usages in `/dashboard` and `/reporting`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] Principle I (Spec-Driven & Docs-First): Spec, research, data-model, quickstart, and tasks created before code edits.
- [x] Principle II (Design System & Zero Raw HTML Tags): Using shadcn `@/components/ui/chart.tsx`, `Badge`, `Button`, `Card`. Zero emojis. 100% `font-vazirmatn`. RTL layout.
- [x] Principle III (Security & RBAC): Frontend respects user roles for sales performance quotas and filters.
- [x] Principle VI (Ponytail Philosophy): Smallest clean diff using Recharts + shadcn chart primitives rather than reinventing custom SVG math.

## Project Structure

### Documentation (this feature)

```text
specs/016-shadcn-charts-migration/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Technical research & decisions
├── data-model.md        # Data models and component interfaces
├── quickstart.md        # Quickstart and verification instructions
├── contracts/
│   └── chart-api.ts     # Component prop contracts
└── tasks.md             # Implementation tasks
```

### Source Code Layout

```text
frontend/
├── src/
│   ├── components/
│   │   ├── ui/
│   │   │   └── chart.tsx             # Official shadcn/ui chart primitive
│   │   └── charts/
│   │       ├── chart-card.tsx        # Wrapper with export and header
│   │       ├── trend-area-chart.tsx  # Area/Line chart using shadcn chart
│   │       ├── bar-chart.tsx         # Responsive/scrollable bar chart
│   │       ├── donut-chart.tsx       # Donut/Pie chart using shadcn chart
│   │       ├── funnel-chart.tsx      # Clean stepped funnel with drop-off badges
│   │       ├── gauge-chart.tsx       # SVG gauge with Lucide icons (zero emojis)
│   │       └── __tests__/
│   │           └── chart-components.test.tsx
│   └── app/(dashboard)/
│       ├── dashboard/page.tsx
│       └── reporting/page.tsx
└── scripts/
    └── scan-emojis.js
```
