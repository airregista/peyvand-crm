# Research & Technical Decisions: Chart UX Polish & Total Emoji Elimination

**Branch**: `014-chart-ux-emoji-cleanup` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)

This document records the architectural analysis, technology choices, alternatives considered, and technical decisions for resolving all user-flagged chart defects and enforcing the zero-emoji design system rule.

---

## 1. Zero-Emoji Compliance & Lucide Icon Mapping

### Problem Context
The user explicitly ordered:
> «کلا از ایموجی در هیچ جا حق نداری استفاده کنی، از آیکون‌های shadcn استفاده کن»

Static scanning revealed raw unicode emojis in `gauge-chart.tsx` (🎯, ⏳, 🚀) and raw symbol characters in `automations/page.tsx` (`✓`), `automation-flow-canvas.tsx` (`✓`), and `leads/page.tsx` (`✕`). Tests in `chart-components.test.tsx` also asserted against these emoji strings.

### Decision
1. In `gauge-chart.tsx`:
   - Replace `هدف محقق شد 🎯` with `<Badge className="bg-success text-success-foreground font-bold gap-1.5"><Target className="h-3.5 w-3.5" />هدف محقق شد</Badge>`
   - Replace `نیازمند شتاب ⏳` with `<Badge variant="destructive" className="font-bold gap-1.5"><Clock className="h-3.5 w-3.5" />نیازمند شتاب</Badge>`
   - Replace `در مسیر هدف 🚀` with `<Badge variant="secondary" className="font-bold gap-1.5"><TrendingUp className="h-3.5 w-3.5" />در مسیر هدف</Badge>`
2. In `automations/page.tsx` and `automation-flow-canvas.tsx`:
   - Replace `✓` with `<Check className="h-3.5 w-3.5 text-success inline-block me-1 shrink-0" />`
3. In `leads/page.tsx`:
   - Replace `✕` with `<X className="h-3.5 w-3.5 inline-block ms-1" />`
4. In `chart-components.test.tsx`:
   - Update string assertions to match Persian text without emojis.

### Alternatives Considered
- *Custom SVG emoji-like assets*: Rejected as it violates design system unity.
- *Keeping emojis in test fixtures*: Rejected to prevent lint or CI failures.

---

## 2. BarChart Anti-Collision & Adaptive Viewport Architecture

### Problem Context
In `bar-chart.tsx`:
- A fixed 600px width SVG placed the user name (`x = 144, textAnchor="end"`), the bar (`x = 160, width = 320`), the formatted value (`x = 496`), and the secondary value (`x = 590`) on the exact same horizontal band.
- Persian names (e.g. `کارشناس تست یک (127376f...)`) clipped or collided with the dark gradient start of the bar.
- Long currency strings overlapped secondary action counts on the right.
- In `dashboard/page.tsx` and `reporting/page.tsx`, when `teamPerformance` or `user_adoption` has 20–50 users, `max-h-[460px]` on the SVG forced a 2500px total height into a 460px container, resulting in 9px microscopic horizontal lines.

### Decision
1. **Stacked Two-Tier Row Layout**:
   - For each item, render a top metadata row and a bottom progress bar track:
     - **Top row**: Item label (`item.label`) on the right (RTL start), and value formatting (`item.formattedValue` + secondary value) on the left (RTL end).
     - **Bottom row**: Full-width progress bar track (`h-3.5`, `rounded-full`) with filled bar width proportional to `maxValue`.
2. **Fixed Minimum Row Height**:
   - Each row is given an explicit minimum height of 48px, completely preventing vertical squishing.
3. **Adaptive Top-10 & Smooth Scroll Container**:
   - When `data.length > 8` (or 10):
     - Default to showing the Top 10 items.
     - Provide an interactive toggle button: `نمایش همه (N مورد)` / `۱۰ مورد برتر`.
     - When expanded, wrap the rows in a styled scrollable container with `max-h-[420px] overflow-y-auto pr-1.5`.

### Alternatives Considered
- *Pure SVG with dynamic height*: Resizing SVG viewBox dynamically works, but HTML/CSS composition with shadcn primitives provides far better accessibility, responsive typography, and native scroll performance than inline SVG text.
- *Strict pagination (pages 1, 2, 3)*: Adds unnecessary friction for dashboard glanceability compared to Top-10 toggle + scroll.

---

## 3. FunnelChart Drop-Off & Transition Redesign (Connecting Pill)

### Problem Context
The current `FunnelChart` rendered a bare red text `ریزش: ۲۴٪` floating to the right of the trapezoid. It had no background, no icon, inconsistent horizontal offsets, and poor readability.

### Decision (Selected Option A from Clarification)
1. **Connecting Step Indicator Pill**:
   - In the vertical gap between consecutive trapezoid stages (`idx < stages.length - 1`), draw a centered connector badge:
     - SVG `<rect>` with `rx="10"`, fill `hsl(var(--card))`, stroke `hsl(var(--border))` with subtle drop shadow.
     - Display: `<ArrowDown>` or `<TrendingDown>` icon path, accompanied by conversion rate (`تبدیل: X٪` in `fill-success`) and drop-off rate (`ریزش: Y٪` in `fill-destructive`).
     - Symmetrically centered at `centerX`.
2. **Tooltip Boundary Protection**:
   - Calculate tooltip offsets relative to stage boundaries to prevent the hover card from obscuring adjacent stages.

### Alternatives Considered
- *Side metric column*: Evaluated during clarify; user confirmed preference for Option A (centered connecting pill).
- *Tooltip only*: Rejected by user as it hides drop-off rates on mobile or touch without hover.

---

## 4. TrendAreaChart Margins & Baseline Clearance

### Problem Context
In `trend-area-chart.tsx`:
- `pad.left` was 60px.
- When values are rendered, Persian monetary strings like `۷۶۴.۳ م ت` or `۰ ت` collide with the line curve, baseline stroke, and anchor circles (`r=4.5`).

### Decision
1. Increase `pad.left` from 60px to 86px, providing 26px of clean breathing room.
2. Position Y-axis tick labels at `x = pad.left - 12` with `textAnchor="end"`.
3. Add a 4px vertical clearance buffer above the baseline so the zero level line does not run through the zero tick label.
4. Ensure the first month category label on the X-axis ("فروردین") has at least 14px horizontal clearance from the Y-axis tick column.

---

## 5. Verification Strategy

1. **Static Analysis**: Grep and AST search verifying 0 occurrences of emoji characters in `frontend/src/` and `backend/`.
2. **Unit Tests**: Run `npm test` verifying that all 20 test suites (88+ tests) pass.
3. **Visual Regression Verification**: Verify that dashboard and reporting charts render with full clarity on mobile (375px), tablet (768px), and desktop (1440px).
