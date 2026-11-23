# Component Contracts: Visual Charts

**Branch**: `015-charts-visual-overhaul` | **Date**: 2026-11-23 | **Spec**: [spec.md](../spec.md)

---

## 1. `BarChart` Contract

- **Component Path**: `frontend/src/components/charts/bar-chart.tsx`
- **Architecture**: Pure HTML/CSS flexbox rows with shadcn tokens.
- **Header**:
  - Start: Full label (`item.label`) with `font-bold text-foreground text-xs` (never truncated to 2 letters).
  - End: Formatted value (`item.formattedValue || formatMoney(item.value)`) and optional secondary badge.
- **Track**:
  - Full width `w-full bg-muted rounded-full h-3` with animated progress fill.
- **Interaction**:
  - Hover highlights row with `bg-muted/40 rounded-xl`.
  - Tooltip opens with target, realized, and activity breakdown.
- **Top 10 Toggle**:
  - If `data.length > 10`, renders Top 10 by default with button to toggle show-all inside `max-h-[420px] overflow-y-auto`.

---

## 2. `FunnelChart` Contract

- **Component Path**: `frontend/src/components/charts/funnel-chart.tsx`
- **High-Contrast Styling**:
  - Stage title text in crisp white (`fill-white` or dark on light) with drop shadow so it is always 100% legible.
  - Total stage value in bright/clear contrast text.
- **Connecting Pill**:
  - Centered badge between stages with downward arrow icon, conversion rate and drop-off rate.
