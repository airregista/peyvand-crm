# Implementation Plan: Frontend Codebase Cleanup, Dead Code Elimination, and Architecture Normalization

**Branch**: `017-frontend-codebase-cleanup` | **Date**: 2026-11-24 | **Spec**: [specs/017-frontend-codebase-cleanup/spec.md](spec.md)

**Input**: Feature specification from `specs/017-frontend-codebase-cleanup/spec.md`

## Summary

This plan executes a comprehensive frontend cleanup and architectural normalization pass addressing all 19 functional requirements:
1. Standardizes non-shadcn components (`switch.tsx` with `@radix-ui/react-switch`, `shamsi-date-picker.tsx` with `Popover`, charts in `components/charts/` with semantic design tokens, `shell.tsx` and `ai-assistant-drawer.tsx` with `<Sheet>`, `notification-bell.tsx` with `<Popover>`, and `pagination-footer.tsx` with `<Pagination>`).
2. Eliminates dead UI primitives (`alert.tsx`, `form.tsx`) and unreferenced exports.
3. Unifies Persian/Arabic digit normalization into a single canonical `toAsciiDigits` helper.
4. Centralizes `API_BASE_URL` fallback and magic constants in `constants.ts`.
5. Universalizes `PhoneField` in `company-dialog.tsx` and `login/page.tsx`.
6. Consolidates `leads-metrics-bar.tsx` and `pipeline-metrics-bar.tsx` into `SegmentedMetricsBar`.
7. Eliminates duplicate role dropdowns in `admin/users/page.tsx` via `roleLabelMap`.
8. Enforces strict typing (`TrashItem`) in `trash/page.tsx`.
9. Normalizes dialog naming (`edit-user-quota-dialog.tsx`).
10. Converts 42 hardcoded hex colors in `peyvand-logo.tsx` to semantic theme tokens.

---

## Technical Context

**Language/Version**: TypeScript 5.4+, JavaScript (ES2022)  
**Primary Dependencies**: Next.js 16.4.6 (App Router), React 19, Tailwind CSS 3.4.4, Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-select`, `@radix-ui/react-tabs`, `@radix-ui/react-direction`, `@radix-ui/react-switch`, `@radix-ui/react-popover`), Lucide React 0.400, TanStack Query 5.45.  
**Storage**: Client-side state, TanStack Query cache, HttpOnly cookies for auth tokens.  
**Testing**: Vitest (`npm test`), Testing Library React, ESLint (`npm run lint`), TypeScript compiler (`npm run typecheck`).  
**Target Platform**: Universal Web (Desktop workstations and Mobile viewports from 360px to 4K).  
**Project Type**: Next.js Web Application (`frontend/`).  
**Performance Goals**: <50ms UI response time on drawer transitions; 0ms layout shift; 0 bundle overhead from unreferenced code.  
**Constraints**: Zero plain/raw HTML elements; strictly Vazirmatn font; full RTL alignment; 100% typecheck and lint pass.  
**Scale/Scope**: ~18 files touched in `frontend/src/`. Zero backend migrations required.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Plan Compliance Status |
|---|---|---|
| **I. Spec-Driven & Docs-First** | All work specified before implementation | PASS. `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md` generated. |
| **II. Frontend Architectural Purity** | No raw HTML tags; 100% shadcn/ui; zero hardcoded styling; Vazirmatn; universal desktop & mobile | PASS. Deletes raw `<button>` in `toast.tsx`, migrates ad-hoc `switch.tsx` to Radix Switch, refactors drawers to `<Sheet>`, eliminates 42 hex colors in `peyvand-logo.tsx`. |
| **III. Strict RBAC Security** | Client-side views respect RBAC | PASS. Preserves all role gates and strictly types admin and trash views. |
| **V. Agentic AI & Generative UI** | Generative widgets compose shadcn primitives | PASS. AI assistant drawer converted to standard `<Sheet>` primitive. |
| **VI. Ponytail Philosophy** | Minimal code, reuse existing libraries, delete dead code | PASS. Deletes dead files, deduplicates over 350 lines of duplicate UI, consolidates 3 duplicate digit normalizers into 1. |

---

## Project Structure

### Documentation (this feature)

```text
specs/017-frontend-codebase-cleanup/
├── spec.md              # Feature specification (19 FRs, 11 SCs)
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural research & technical decisions
├── data-model.md        # Component data models & state transitions
├── quickstart.md        # Runnable verification guide
├── contracts/
│   ├── component-apis-contract.md       # Sheet, Popover, PhoneField, Dialog contracts
│   └── constants-and-tokens-contract.md # API URL, digit normalizer, logo tokens
└── checklists/
    └── requirements.md  # Quality validation checklist
```

### Source Code Changes

```text
frontend/src/
├── app/
│   ├── (auth)/login/page.tsx                        # Adopt PhoneField & OTP_CODE_LENGTH
│   ├── (dashboard)/
│   │   ├── admin/users/page.tsx                     # Dynamic roleLabelMap & edit-user-quota-dialog
│   │   ├── campaigns/page.tsx                       # Import API_BASE_URL
│   │   ├── leads/page.tsx                           # Adopt SegmentedMetricsBar
│   │   ├── pipeline/page.tsx                        # Adopt SegmentedMetricsBar
│   │   └── trash/page.tsx                           # Strict TrashItem typing (kill any)
├── components/
│   ├── analytics/
│   │   └── edit-user-quota-dialog.tsx               # Renamed from edit-user-quota-modal.tsx
│   ├── assistant/
│   │   └── ai-assistant-drawer.tsx                  # Refactor to shadcn <Sheet>
│   ├── calendar/
│   │   └── shamsi-date-picker.tsx                   # Refactor to shadcn <Popover>
│   ├── charts/
│   │   ├── bar-chart.tsx                            # Align with theme tokens
│   │   ├── funnel-chart.tsx                         # Align with theme tokens
│   │   └── gauge-chart.tsx                          # Align with theme tokens
│   ├── customers/
│   │   └── company-dialog.tsx                       # Adopt PhoneField
│   ├── layout/
│   │   ├── notification-bell.tsx                    # Refactor to <Popover>
│   │   └── shell.tsx                                # Refactor mobile drawer to <Sheet>
│   ├── shared/
│   │   ├── pagination-footer.tsx                    # Refactor to shadcn <Pagination>
│   │   ├── peyvand-logo.tsx                         # Replace 42 hex colors with theme tokens
│   │   └── segmented-metrics-bar.tsx                # New unified metrics bar
│   └── ui/
│       ├── alert.tsx                                # DELETE (dead code)
│       ├── form.tsx                                 # DELETE (dead code)
│       ├── popover.tsx                              # NEW shadcn Popover primitive
│       ├── switch.tsx                               # Upgrade to @radix-ui/react-switch
│       ├── time-picker.tsx                          # Use toAsciiDigits from formatters
│       └── toast.tsx                                # Eliminate raw <button>
├── hooks/
│   └── use-reporting-stream.ts                      # Import API_BASE_URL
└── lib/
    ├── api.ts                                       # Import API_BASE_URL
    ├── constants.ts                                 # Centralized API_BASE_URL & page sizes
    └── formatters.ts                                # Canonical toAsciiDigits
```

---

## Execution Phases

### Phase 0: Outline & Research *(Complete)*
- Analyzed all hand-made components, dead code files, hardcoded strings, and duplicate logic.
- Evaluated Radix primitives (`react-switch`, `react-popover`) and verified zero external non-shadcn UI dependencies.
- Documented decisions and rationale in `research.md`.

### Phase 1: Design & Contracts *(Complete)*
- Created `data-model.md` specifying `SegmentedSlice`, `TrashItem`, `RoleOption`, and configuration models.
- Established `contracts/component-apis-contract.md` and `contracts/constants-and-tokens-contract.md`.
- Formulated `quickstart.md` with runnable PowerShell and browser verification scenarios.

### Phase 2: Implementation Sequencing (for `/speckit-tasks`)
1. **Core Utilities & Constants (Wave 1)**:
   - Add `API_BASE_URL` to `lib/constants.ts` and update `lib/api.ts`, `use-reporting-stream.ts`, and `campaigns/page.tsx`.
   - Consolidate digit normalization into `toAsciiDigits` in `lib/formatters.ts` and refactor callers.
2. **Dead Code Deletion & Cleanup (Wave 2)**:
   - Delete `src/components/ui/alert.tsx` and `src/components/ui/form.tsx`.
   - Prune unreferenced exports in `lib/`.
3. **Form & Data-Binding Upgrades (Wave 3)**:
   - Adopt `PhoneField` in `company-dialog.tsx` and `login/page.tsx`.
   - Dynamically bind user role select options in `admin/users/page.tsx` from `roleLabelMap`.
   - Bind `TrashItem` in `trash/page.tsx` eliminating `any`.
   - Rename `edit-user-quota-modal.tsx` to `edit-user-quota-dialog.tsx`.
4. **Shadcn Primitives & Drawers (Wave 4)**:
   - Add `@radix-ui/react-switch` and `@radix-ui/react-popover` / `popover.tsx`.
   - Refactor `switch.tsx` to Radix Switch.
   - Refactor `shamsi-date-picker.tsx` and `notification-bell.tsx` to `Popover`.
   - Refactor `shell.tsx` mobile drawer and `ai-assistant-drawer.tsx` to shadcn `<Sheet>`.
   - Refactor `toast.tsx` to remove raw `<button>`.
   - Refactor `pagination-footer.tsx` to shadcn `<Pagination>`.
5. **Brand Logo & Charts Design Tokens (Wave 5)**:
   - Map 42 hex colors in `peyvand-logo.tsx` to semantic CSS variables.
   - Align `bar-chart.tsx`, `funnel-chart.tsx`, and `gauge-chart.tsx` with semantic tokens.
6. **Unified Metrics Bar (Wave 6)**:
   - Create `src/components/shared/segmented-metrics-bar.tsx`.
   - Refactor `leads-metrics-bar.tsx` and `pipeline-metrics-bar.tsx` to consume the unified bar.
7. **Verification & Regression Gate (Wave 7)**:
   - Run `npm run typecheck`, `npm run lint`, and `npm test`.

---

## Complexity & Risk Tracking

| Potential Risk | Severity | Mitigation Strategy |
|---|---|---|
| Broken imports on `edit-user-quota-dialog` | LOW | Grep all occurrences before renaming and verify compilation with `tsc --noEmit`. |
| Z-index conflict between `Sheet` and `Dialog` | LOW | Radix UI primitives automatically manage portaled z-index layers via `@radix-ui/react-portal`. |
| Breaking logo contrast in dark mode | MED | Map fills to `--primary` and `--muted-foreground` which adapt automatically via `globals.css` dark theme variables. |
