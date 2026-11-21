# Implementation Plan: Frontend UX Consistency, Component Deduplication, and RTL Fixes

**Branch**: `011-frontend-ux-consistency-and-rtl` | **Date**: 2026-11-20 | **Spec**: [specs/011-frontend-ux-consistency-and-rtl/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/011-frontend-ux-consistency-and-rtl/spec.md)

**Input**: Feature specification from `/specs/011-frontend-ux-consistency-and-rtl/spec.md` synthesizing Wave 7 audit plans (Plans 028–033).

---

## Summary

This feature resolves high-impact visual defects, accessibility gaps, code duplication, and hardcoded development artifacts across the frontend application:
1. **RTL Select Fix (P1)**: Fixes all 17 Radix Select dropdowns by registering `@radix-ui/react-direction@1.2.0`, mounting `<DirectionProvider dir="rtl">` at the root layout (`app/layout.tsx`), and right-aligning trigger text (`text-start` in `ui/select.tsx`).
2. **Form Input Deduplication (P2)**: Extracts duplicated phone, email, and currency formatting into shared components (`PhoneField`, `EmailField`, `MoneyField`) and centralizes `statusLabelMap`, `priorityLabelMap`, and `roleLabelMap` in `lib/label-maps.ts`.
3. **Production Hardening (P2)**: Consolidates conversion rates, OTP timers, and page limits in `lib/constants.ts`; standardizes login phone validation with `validateIranianPhone`; and eliminates the fake default user (`09121234567`) in `Shell.tsx`.
4. **Accessible Drawers (P3)**: Creates `ui/sheet.tsx` wrapping `@radix-ui/react-dialog` to provide ESC key dismissal, backdrop dismiss, and focus trapping for `DealDetailSheet` and `CustomerProfileSheet`.
5. **Icon & Element Purity (P3)**: Replaces emojis with Lucide SVG icons and migrates raw `<button>`/`<input>` tags to shadcn `Button` and `Input`.
6. **Dead Component Adoption (P3)**: Adopts `ui/tabs.tsx` on the customers page and customer sheet, and unifies list cards via `ui/card.tsx`.

---

## Technical Context

**Language/Version**: TypeScript 5.x / JavaScript ES2022  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS 3.4, `@radix-ui/react-direction@1.2.0`, `@radix-ui/react-dialog`, `@radix-ui/react-tabs`, `lucide-react`  
**Storage**: Client-side React state, TanStack Query cache, Browser LocalStorage/Cookies (No database migration needed)  
**Testing**: Vitest / React Testing Library (`npm test`), TypeScript compiler (`npm run typecheck`), ESLint (`npm run lint`)  
**Target Platform**: Evergreen Web Browsers (Chrome, Edge, Firefox, Safari) across Desktop workstations and Mobile viewports  
**Project Type**: Next.js Web Application Frontend (`frontend/`)  
**Performance Goals**: Instant dropdown popup response (<16ms, 60fps), Sheet open/close transition <100ms, zero layout shifts on RTL render  
**Constraints**: Zero bundle bloat, zero new runtime packages beyond registering existing `react-direction`, strict Vazirmatn font, RTL logical tokens (`start`/`end`/`ms-`/`me-`), 100% green verification gates  
**Scale/Scope**: Touches ~14 frontend files across shared components, UI primitives, and 5 dashboard pages (`leads`, `customers`, `pipeline`, `dashboard`, `login`)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | All work specified before code generation | **PASS** | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created. |
| **II. Component Reusability** | Strictly NO duplicate UI components; use shadcn/ui primitives | **PASS** | Eliminates duplicate phone/email inputs, hand-rolled sheet overlays, and duplicate card styling. |
| **II. Zero Hardcoded Styling** | No inline styles or arbitrary hex classes | **PASS** | Centralizes label maps and color tokens; cleans raw button classes. |
| **II. Typography** | Strictly and exclusively Vazirmatn font | **PASS** | Preserves `font-vazirmatn` across all updated sheets, inputs, and triggers. |
| **II. RTL Directionality** | Native RTL from the ground up (`dir="rtl"`), logical utility classes | **PASS** | Resolves the primary RTL defect in Radix Select (`DirectionProvider` + `text-start`). |
| **II. Multi-Device Design** | Full Desktop & Mobile parity | **PASS** | Drawers and inputs adapt smoothly across mobile viewports (responsive max-width) and desktop density. |
| **III. Backend & RBAC** | 3-tier RBAC and FastAPI architecture | **PASS** | Frontend UX consistency preserves all role guards; eliminates fake mock admin in shell. |
| **IV. Async Queueing** | Redis-backed async tasks | **PASS** | N/A (Client-only refactor). |
| **V. Agentic AI & Generative UI** | AI workflows & Generative UI support | **PASS** | AI Assistant drawer cleaned of emojis and routed through shadcn primitives without disrupting streaming. |
| **VI. Ponytail Philosophy** | Minimal code, smallest working diff, no unnecessary abstractions | **PASS** | Solves 6 major UX audits using existing installed primitives and clean, direct props. |

---

## Project Structure

### Documentation (this feature)

```text
specs/011-frontend-ux-consistency-and-rtl/
├── spec.md              # Feature specification synthesizing Wave 7 plans
├── plan.md              # This implementation plan
├── research.md          # Phase 0 architectural decisions & trade-off analysis
├── data-model.md        # Phase 1 type definitions, props interfaces, and label models
├── quickstart.md        # Phase 1 verification and runnable smoke test guide
├── contracts/           # Phase 1 component contracts & interface specifications
│   ├── sheet-contract.md
│   ├── form-fields-contract.md
│   └── constants-and-labels-contract.md
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code Layout

```text
frontend/
├── package.json                                   # Register @radix-ui/react-direction
├── src/
│   ├── app/
│   │   ├── layout.tsx                             # Mount <DirectionProvider dir="rtl">
│   │   ├── (auth)/login/page.tsx                  # Standardized phone validation & OTP timer
│   │   └── (dashboard)/
│   │       ├── layout.tsx                         # Pass real auth user to Shell
│   │       ├── dashboard/page.tsx                 # Adopt label-maps and constants
│   │       ├── leads/page.tsx                     # Adopt PhoneField, EmailField, Card, label-maps
│   │       ├── customers/page.tsx                 # Adopt PhoneField, EmailField, Tabs, Card
│   │       └── pipeline/page.tsx                  # Adopt MoneyField, constants, Sheet
│   ├── components/
│   │   ├── shared/
│   │   │   ├── phone-field.tsx                    # Shared PhoneField (NEW)
│   │   │   ├── email-field.tsx                    # Shared EmailField (NEW)
│   │   │   └── money-field.tsx                    # Shared MoneyField (NEW)
│   │   ├── ui/
│   │   │   ├── select.tsx                         # Fix SelectTrigger text-start
│   │   │   ├── sheet.tsx                          # Shared Sheet primitive (NEW)
│   │   │   ├── tabs.tsx                           # Retained & adopted
│   │   │   ├── card.tsx                           # Retained & adopted
│   │   │   ├── button.tsx                         # Existing primitive consumed
│   │   │   └── input.tsx                          # Existing primitive consumed
│   │   ├── layout/
│   │   │   ├── shell.tsx                          # Remove fake default user; adopt roleLabelMap
│   │   │   └── notification-bell.tsx              # Clean button primitives
│   │   ├── deals/
│   │   │   └── deal-sheet.tsx                     # Migrate to ui/sheet.tsx & MoneyField
│   │   ├── customers/
│   │   │   └── customer-profile-sheet.tsx         # Migrate to ui/sheet.tsx, PhoneField, EmailField, Tabs
│   │   └── assistant/
│   │       └── ai-assistant-drawer.tsx            # Replace emojis with Lucide icons
│   └── lib/
│       ├── constants.ts                           # Global application constants (NEW)
│       ├── label-maps.ts                          # Single source of truth for label maps (NEW)
│       ├── formatters.ts                          # Consume constants.ts FX rates
│       ├── use-list-query.ts                      # Consume DEFAULT_PAGE_SIZE
│       └── __tests__/
│           ├── constants.test.ts                  # Verification unit test (NEW)
│           └── label-maps.test.ts                 # Verification unit test (NEW)
```

**Structure Decision**:
Follows established Next.js App Router conventions and shadcn/ui architecture. Shared specialized inputs are placed in `frontend/src/components/shared/`, house design-system primitives in `frontend/src/components/ui/`, and shared dictionaries/constants in `frontend/src/lib/`.

---

## Complexity Tracking

> *Constitution Check passes 100% with zero violations. No deviations to justify.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
