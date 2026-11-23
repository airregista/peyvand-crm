# Research & Architecture Decisions: Chart Visual Overhaul & Anti-Truncation

**Branch**: `015-charts-visual-overhaul` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

---

## 1. Root-Cause Analysis: Why SVG `<text>` Truncates Persian Strings

### Problem
In Chromium browsers on Windows, rendering Persian text inside `<svg><text>` elements with `textAnchor="start"` or `textAnchor="end"` inside an SVG viewBox that is scaled responsively causes extreme bidi calculation discrepancies:
- Characters get truncated or clipped outside the coordinate bounds.
- Font styling (Vazirmatn line-height, letter-spacing) fails to apply reliably inside SVG `<text>`.
- The text appears as 1 or 2 letters (e.g., "ام", "مد", "کار") and the tail disappears.

### Decision
**Replace SVG text coordinate layout in `BarChart` with pure HTML/Tailwind row layout**:
- Each row is composed of standard accessible HTML elements:
  - Header: `<div className="flex items-center justify-between text-xs">`
    - Right (RTL start): `<span className="font-bold text-foreground truncate">{item.label}</span>`
    - Left (RTL end): `<div className="font-bold text-foreground">...</div>`
  - Track: `<div className="w-full bg-muted rounded-full h-3">`
    - Filled bar: `<div className="h-full bg-gradient-to-l from-primary to-accent rounded-full" style={{ width: `${pct}%` }} />`
- **Result**: 100% immune to SVG text truncation, perfect Vazirmatn font rendering, 100% responsive without viewBox scaling artifacts.

---

## 2. FunnelChart Contrast & Stage Visual Architecture

### Problem
- Trapezoid fill used dark olive/black gradient, with black text on top, producing a contrast ratio below 2:1.
- Value text was faint gray on olive background, virtually unreadable.
- The step indicator text was a cramped string without styling.

### Decision
1. **High-Contrast Stage Styling**:
   - Use distinct, theme-aware stage gradient or tinted cards with explicit foreground contrast (`text-foreground` / `text-primary-foreground` where appropriate).
   - In SVG: Use lighter, cleaner pastel tones with dark borders, or dark cards with crisp white text (`fill="white"` with drop-shadow or semantic tokens).
2. **Centered Connector Badge**:
   - Distinct, centered connector badge between stages with Lucide `ArrowDown`, clean `text-success` conversion rate and `text-destructive` drop-off rate.

---

## 3. TrendAreaChart Padding & Coordinate Refinement

### Problem
- Y-axis numbers crowded against the left edge, and baseline zero overlapped month labels.

### Decision
- Increase `pad.left` to 92px.
- Position tick values at `pad.left - 14`.
- Inset points by 12px from axis lines so anchor circles never intersect axes.
