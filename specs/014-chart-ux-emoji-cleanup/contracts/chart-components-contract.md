# Frontend Component Contracts: Visual Charts & UI Primitives

**Branch**: `014-chart-ux-emoji-cleanup` | **Date**: 2026-11-23 | **Spec**: [spec.md](../spec.md)

This contract defines the public component interfaces, rendering expectations, and accessibility requirements for all visual chart components and icon replacements.

---

## 1. `GaugeChart` Contract

- **Component Path**: `frontend/src/components/charts/gauge-chart.tsx`
- **Import**: `import { GaugeChart } from "@/components/charts/gauge-chart"`
- **Required Behavior**:
  1. Renders a half-donut radial gauge (180 degrees) with smooth stroke dash offset transition.
  2. Status indicator badge rendered in the center:
     - When `status === "achieved"`: Renders shadcn `Badge` with `<Target className="h-3.5 w-3.5" />` and text `هدف محقق شد`. **NO EMOJIS**.
     - When `status === "behind"`: Renders shadcn `Badge` with `<Clock className="h-3.5 w-3.5" />` and text `نیازمند شتاب`. **NO EMOJIS**.
     - When `status === "on_track"`: Renders shadcn `Badge` with `<TrendingUp className="h-3.5 w-3.5" />` and text `در مسیر هدف`. **NO EMOJIS**.
  3. All percentages and numbers are formatted with Persian numerals via `toPersianDigits`.

---

## 2. `BarChart` Contract

- **Component Path**: `frontend/src/components/charts/bar-chart.tsx`
- **Import**: `import { BarChart } from "@/components/charts/bar-chart"`
- **Required Behavior**:
  1. For each item in `data`, renders a stacked two-tier layout:
     - Upper tier: Full item label on start (`textAnchor="start"` or flex-start), primary value and optional secondary metric on end (`textAnchor="end"` or flex-end).
     - Lower tier: Full-width progress track with animated progress bar fill (`h-3.5`, `rounded-full`).
  2. If `item.targetValue` is defined, renders a visual target indicator line positioned at `(item.targetValue / maxValue) * 100%`.
  3. If `data.length > 8`:
     - Defaults to showing the Top 10 items.
     - Renders a toggle button at the bottom: `<Button variant="ghost" size="sm">` toggling between `مشاهده همه (N نفر)` and `۱۰ نفر برتر`.
     - When displaying all items, wraps the rows in an accessible scrollable viewport with `max-h-[420px] overflow-y-auto`.
  4. Individual row height is locked to at least 48px to prevent vertical squishing regardless of item count.
  5. Interactive tooltip opens on hover or focus, displaying detailed metric breakdowns.

---

## 3. `FunnelChart` Contract

- **Component Path**: `frontend/src/components/charts/funnel-chart.tsx`
- **Import**: `import { FunnelChart } from "@/components/charts/funnel-chart"`
- **Required Behavior**:
  1. Renders inverted trapezoidal wedges for each sales pipeline stage with Persian stage name, deal count, and total stage value.
  2. In the vertical gap between consecutive stages:
     - Renders a centered connecting pill badge (`rx="10"`).
     - Pill contains a directional downward arrow icon path (`ArrowDown`), the conversion rate (`تبدیل: X٪`), and the drop-off rate (`ریزش: Y٪`).
     - Eliminates raw floating red text on the margin.
  3. On stage click: Triggers `onStageClick(stage.stage_id)`.
  4. On hover: Displays floating tooltip with deal count, total value, pass-through rate, and drop-off rate.

---

## 4. `TrendAreaChart` Contract

- **Component Path**: `frontend/src/components/charts/trend-area-chart.tsx`
- **Import**: `import { TrendAreaChart } from "@/components/charts/trend-area-chart"`
- **Required Behavior**:
  1. Renders smooth bezier curves for monthly revenue and cumulative revenue with linear gradient area fill.
  2. Left coordinate padding `pad.left` set to at least `86px`.
  3. Y-axis tick values positioned at `x = pad.left - 12` with `textAnchor="end"`.
  4. Baseline zero line does not overlap the zero tick label ("۰ ت").
  5. X-axis month labels rendered with equal spacing and no collision with axis boundary ticks.
