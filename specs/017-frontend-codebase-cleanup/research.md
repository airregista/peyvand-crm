# Architectural Research: Frontend Codebase Cleanup, Dead Code Elimination, and Architecture Normalization

**Feature**: `specs/017-frontend-codebase-cleanup` | **Date**: 2026-11-24

This document resolves architectural decisions, library primitives, component refactorings, and cleanup strategies required to implement the 19 functional requirements defined in `spec.md`.

---

## 1. Radix Primitives & Non-Shadcn Component Standardization

### Decision 1.1: Mobile Drawer & AI Assistant Drawer Standardization
- **Context**: Both `shell.tsx` (mobile navigation) and `ai-assistant-drawer.tsx` implement hand-made drawer overlays using manual `fixed inset-0` backdrops and CSS translation animations.
- **Decision**: Refactor both drawers to strictly consume `<Sheet>` and `<SheetContent side="right">` from `@/components/ui/sheet`.
- **Rationale**:
  - `Sheet` is already installed, proven, and actively used by `deal-sheet.tsx`, `customer-profile-sheet.tsx`, and `lead-detail-sheet.tsx`.
  - Replaces 100+ lines of ad-hoc DOM manipulation and manual `e.stopPropagation()` handlers.
  - Automatically provides ARIA dialog roles, focus trapping, ESC key dismissal, and backdrop scroll locks without external dependencies.
- **Alternatives Considered**: Keeping manual CSS drawers (rejected: violates Constitution Principle II and creates inconsistent gesture handling on mobile devices).

### Decision 1.2: Switch Primitive Migration
- **Context**: `components/ui/switch.tsx` currently wraps a plain HTML `<button>` and `<input type="hidden">` with manual keyboard event handlers.
- **Decision**: Upgrade `switch.tsx` to wrap `@radix-ui/react-switch` (via `npm install @radix-ui/react-switch`) matching the official shadcn/ui specification.
- **Rationale**: Provides native accessibility (`role="switch"`, `aria-checked`), automated form association, and eliminates custom keyboard listener boilerplate.
- **Alternatives Considered**: Keeping custom `<button>` (rejected: lacks screen reader toggle states and violates shadcn design system purity).

### Decision 1.3: ShamsiDatePicker & Notification Bell Popover Architecture
- **Context**: `shamsi-date-picker.tsx` uses a global `document.addEventListener("mousedown")` hook for outside clicks, while `notification-bell.tsx` uses a custom `fixed inset-0` invisible overlay.
- **Decision**: Introduce standard shadcn `<Popover>` component in `@/components/ui/popover.tsx` wrapping `@radix-ui/react-popover`. Refactor both `ShamsiDatePicker` and `NotificationBell` to use `Popover` (`PopoverTrigger`, `PopoverContent`).
- **Rationale**:
  - Provides built-in collision detection, portal rendering (preventing overflow clipping in card containers), outside click dismissal, and escape key handling.
  - Eliminates brittle window event listeners that can leak or fail during React state transitions.
- **Alternatives Considered**: Writing custom ref click-outside hooks (rejected: inferior accessibility and lacks viewport boundary collision detection).

---

## 2. Visual Charts & Design Tokens Normalization

### Decision 2.1: Semantic Token Alignment for `components/charts/`
- **Context**: `bar-chart.tsx`, `funnel-chart.tsx`, and `gauge-chart.tsx` render raw `div` elements and SVG paths with hardcoded styles and inline calculations.
- **Decision**: Refactor all three chart components to utilize semantic theme tokens (`hsl(var(--primary))`, `hsl(var(--accent))`, `hsl(var(--muted))`, `hsl(var(--card))`) and wrap them in the standard `ChartCard` / design system conventions.
- **Rationale**:
  - Ensures visual coherence across light and dark modes without maintaining parallel color sets.
  - Keeps high performance and custom specialized visual geometries (such as the funnel taper and speed gauge arc) while eliminating style drift.

### Decision 2.2: Hex Color Replacement in `peyvand-logo.tsx`
- **Context**: `peyvand-logo.tsx` contains 42 hardcoded hex color literals (`#68727D`, `#090D12`, `#C4F91A`, etc.) across 4 static palettes (`light`, `dark`, `mono-black`, `mono-white`).
- **Decision**: Map all fill and stroke attributes to semantic CSS color variables:
  - Primary lines: `hsl(var(--primary))`
  - Accent indicators: `hsl(var(--accent))`
  - Secondary lines: `hsl(var(--muted-foreground))`
  - Card centers: `hsl(var(--card))`
  - For monochrome variants, use `currentColor` or standard Tailwind classes.
- **Rationale**: Aligns brand logo with system-wide theme switching without needing manual hex switches or hardcoded dark-mode listeners.

---

## 3. Component Deduplication & Shared Architecture

### Decision 3.1: Unified `SegmentedMetricsBar`
- **Context**: `leads-metrics-bar.tsx` (165 lines) and `pipeline-metrics-bar.tsx` (194 lines) duplicate ~70% of markup (outer container, icon badge, segmented progress ratio bar, and filter badges).
- **Decision**: Create a generic `SegmentedMetricsBar` in `src/components/shared/segmented-metrics-bar.tsx` that accepts:
  - `title`: string
  - `subtitle`: string
  - `icon`: React component
  - `totalCount`: number
  - `totalLabel`: string
  - `slices`: Array of `{ key, label, count, color, percentage, tooltip }`
  - `activeSliceKey`: string | null
  - `onSliceSelect`: (key: string) => void
  - `summaryChips`: Array of `{ label, value }`
- **Rationale**: Replaces over 200 lines of duplicate UI markup with a single, highly tested, reusable metric component used by both marketing leads and sales pipeline boards.

### Decision 3.2: Universal `PhoneField` Adoption
- **Context**: `components/shared/phone-field.tsx` exists and is well-tested, but `company-dialog.tsx` and `login/page.tsx` use raw `<Input>` with custom regex and manual error state.
- **Decision**: Update `company-dialog.tsx` and `login/page.tsx` to directly compose `PhoneField` (or its exported `normalizePhone` helper).
- **Rationale**: Guarantees consistent 11-digit Iranian phone normalization (starting with `09` or provincial landlines), LTR typing direction, and uniform Persian error messages.

### Decision 3.3: Consolidation of Eastern Numeral Normalization
- **Context**: Three duplicate digit normalizers exist: `parsePersianDigits` in `formatters.ts`, `toAsciiDigits` in `validations.ts`, and `toEnglishDigits` in `time-picker.tsx`.
- **Decision**: Establish `toAsciiDigits` in `src/lib/formatters.ts` as the single canonical implementation that converts both Persian (`۰-۹`) and Arabic-Indic (`٠-٩`) numerals to ASCII (`0-9`). Export it from `formatters.ts` and re-export or alias in `validations.ts` for backward compatibility.
- **Rationale**: Eliminates triple redundant character map tables and guarantees that digit conversion behavior is identical everywhere.

---

## 4. Dead Code, Configuration & Type Safety

### Decision 4.1: Dead Code Pruning
- **Files to Delete**:
  - `src/components/ui/alert.tsx` (63 lines, unreferenced in production and tests).
  - `src/components/ui/form.tsx` (141 lines, unreferenced in production and tests).
- **Utilities to Clean**:
  - Remove unreferenced `formatMoneyCompact` or connect it to chart axes.
  - Prune unused exports in `use-toast.ts` (`dismissToast`, `ToastVariant`).

### Decision 4.2: Centralized `API_BASE_URL`
- **Decision**: Declare `export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";` in `src/lib/constants.ts` (or `src/lib/api.ts`).
- **Rationale**: `useReportingStream`, `campaigns/page.tsx`, and `api.ts` all import this single constant. No hardcoded URL string literals remain in application views.

### Decision 4.3: Strict Typing in `trash/page.tsx`
- **Decision**: Import `TrashItem` from `src/lib/types.ts` into `src/app/(dashboard)/trash/page.tsx` and replace all `(i: any)` references with `TrashItem`.
- **Rationale**: Enables compile-time property safety for entity restoration, soft-delete metadata, and purge dialogs.
