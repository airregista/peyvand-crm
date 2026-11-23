# Implementation Plan: Chart Visual Overhaul & Contrast Restoration

**Branch**: `015-charts-visual-overhaul` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

---

## Summary

This plan replaces fragile SVG text rendering in `BarChart` with native HTML/Tailwind row layout to permanently fix Persian label clipping (letters truncated to 1-2 characters in live dashboard), restores contrast and typography in `FunnelChart`, and expands padding in `TrendAreaChart`.

---

## Technical Context

**Language/Version**: TypeScript 5.4+ / Next.js 14+  
**Primary Dependencies**: React 18, Tailwind CSS, `lucide-react`, `shadcn/ui` components (`Button`, `Badge`, `Card`)  
**Storage**: N/A (Frontend component layout enhancement)  
**Testing**: Vitest (`npm --prefix frontend test`)  
**Target Platform**: Responsive Web (Mobile 360px to 4K Desktop)  

---

## Constitution Check

| Principle | Status | Notes |
|---|---|---|
| I. Spec-Driven & Docs-First | PASS | Fully documented under `specs/015-charts-visual-overhaul/` |
| II. Frontend Purity & Design System | PASS | Uses standard shadcn primitives and Tailwind tokens |
| II. Zero Emojis Mandate | PASS | Strictly zero emojis |
| VI. Ponytail Simplicity | PASS | Replaces awkward SVG coordinate hacks with straightforward native HTML flex rows |

---

## Execution Phases

1. **BarChart Overhaul**: Refactor `bar-chart.tsx` to native HTML/Tailwind rows (full name on top, full-width progress bar below).
2. **FunnelChart Contrast**: Enhance `funnel-chart.tsx` with high-contrast text and centered connecting pills.
3. **TrendAreaChart Padding**: Set `pad.left = 92px` in `trend-area-chart.tsx`.
4. **Testing**: Run Vitest and verify all tests pass.
