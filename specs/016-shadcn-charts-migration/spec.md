# Feature Specification: 016-shadcn-charts-migration

**Feature Branch**: `016-shadcn-charts-migration`

**Created**: 2026-11-23

**Status**: In Progress

**Input**: User description: "استفاده از کامپوننت‌های رسمی shadcn برای تمام نمودارها و اشکال، رفع به هم ریختگی فونت‌ها و برچسب‌ها، حذف کامل هرگونه ایموجی و جایگزینی با آیکون‌های shadcn/lucide، و بهینه‌سازی نمایش در صفحات داشبورد و گزارشات"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Official shadcn Chart Architecture (Priority: P1)

Users and managers viewing `/dashboard` and `/reporting` see clean, modern, and legible charts built on shadcn/ui chart primitives (`@/components/ui/chart.tsx` backed by `recharts`).

**Why this priority**: Directly solves user frustration where charts were visually squished, text overlapped bars, numbers were covered, and designs were cluttered.

**Independent Test**: Load `/dashboard` and `/reporting`. Observe that `TrendAreaChart`, `BarChart`, `DonutChart`, and `FunnelChart` render using shadcn/ui chart primitives with zero SVG coordinate clipping and perfectly readable Persian text.

**Acceptance Scenarios**:
1. **Given** the monthly revenue trend chart on `/dashboard` or `/reporting`, **When** the chart renders, **Then** Y-axis currency values and X-axis Persian month names do not overlap the line/area, and hovering displays a shadcn `ChartTooltip` with Persian formatted numbers.
2. **Given** the user activity and performance bar charts, **When** rendered with 3 items or 30 items, **Then** each bar maintains readable minimum height (not squished to hairline 2px), names are aligned and not clipped, and values do not collide with bar colors.
3. **Given** the pipeline funnel chart, **When** viewing stage progression and drop-offs, **Then** each stage is cleanly distinguished with legible contrast, and drop-off rate badges are clearly legible with semantic styling (no tiny illegible red text off-canvas).

---

### User Story 2 - Zero Emojis Across All Components & Charts (Priority: P1)

All UI elements, charts, and status indicators strictly use Lucide icons (`lucide-react`) from shadcn and semantic Tailwind tokens, with zero raw unicode emojis anywhere in code or user-facing views.

**Why this priority**: Explicit user rule ("کلا از ایموجی در هیچ جا حق نداری استفاده کنی، از آیکون های shadcn استفاده کن") and Constitution Principle II.

**Independent Test**: Run `node frontend/scripts/scan-emojis.js`. It must output 0 emojis across 100% of the frontend codebase.

**Acceptance Scenarios**:
1. **Given** the Quota Gauge or goal progress card, **When** rendered, **Then** status indicators (such as "نیازمند شتاب") render a Lucide icon (`<Clock className="w-4 h-4 text-warning" />` or similar) instead of `⏳`.
2. **Given** any chart legend, tooltip, or empty state, **When** rendered, **Then** only SVG/Lucide icons and Persian typography are displayed.

---

### User Story 3 - Interactive Tooltips and RTL Alignment (Priority: P2)

All shadcn chart components correctly handle RTL direction, Persian numeral formatting via `toPersianDigits`, and responsive tooltips that never overflow the viewport.

**Why this priority**: Ensures professional UX matching standard Iranian enterprise software expectations.

**Independent Test**: Hover over data points in trend, bar, and donut charts; tooltips show right-to-left layout with accurate Persian digits and currency strings.

**Acceptance Scenarios**:
1. **Given** hover over a chart data point, **When** tooltip opens, **Then** tooltip card is styled with shadcn `card` tokens and text is aligned right.

---

## Edge Cases

- **Many users in BarChart (e.g., 30+ team members)**: Rather than rendering 30 squished rows in a fixed 280px height container, provide a scrollable container with minimum height per row or top performers with toggle.
- **Zero data or single data point**: Empty or single-point states must display graceful shadcn placeholder / message rather than broken SVG axes.
- **Narrow mobile viewports**: Charts must fluidly resize using `ResponsiveContainer` or shadcn `ChartContainer`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Install and configure `recharts` and provide `@/components/ui/chart.tsx` conforming to shadcn/ui design standards.
- **FR-002**: Refactor `TrendAreaChart` using shadcn `ChartContainer` with `AreaChart` / `LineChart`, custom gradient, and formatted RTL axes.
- **FR-003**: Refactor `BarChart` using shadcn `ChartContainer` with horizontal `BarChart` or structured list with bars that maintain minimum row height (min 36px per row) and no text collision.
- **FR-004**: Refactor `DonutChart` using shadcn `ChartContainer` and Recharts `PieChart` / `Pie` with accessible legends.
- **FR-005**: Redesign `FunnelChart` with clean stepped stage containers, distinct card background, high contrast Persian text, and badge-styled conversion/drop-off rates.
- **FR-006**: Ensure `GaugeChart` uses clean SVG / progress indicator with Lucide icons (no emojis).
- **FR-007**: Keep all existing export features (PNG/SVG export via `ChartCard`) fully functional or adapted.
- **FR-008**: Maintain 100% test pass rate across `frontend` with zero emoji violations.

### Key Entities

- **ChartConfig**: shadcn mapping of data keys to labels, colors, and icons.
- **ChartContainer**: shadcn responsive wrapper applying CSS variables and CSS rules for chart themes.
- **ChartTooltip & ChartTooltipContent**: shadcn themed tooltip component.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of charts in `/dashboard` and `/reporting` use shadcn chart primitives.
- **SC-002**: Zero emojis anywhere in `frontend/src` confirmed by `scan-emojis.js`.
- **SC-003**: 100% of automated tests pass (`npm test` in `frontend`).
- **SC-004**: `npm run typecheck` and `npm run lint` report 0 errors and 0 warnings.
