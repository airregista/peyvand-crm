# Implementation Plan: Comprehensive UI/UX Consistency, Design System Polish, and Refinement

**Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20 | **Spec**: [specs/006-ui-consistency-and-polish/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/006-ui-consistency-and-polish/spec.md)

**Input**: Feature specification from `specs/006-ui-consistency-and-polish/spec.md`

## Summary

Deliver a comprehensive UI/UX overhaul across all CRM modules (Dashboard, Pipeline, Calendar, Campaigns, Automations, Leads, Customers) by:
1. Eradicating all remaining raw unstyled HTML elements (`<select>`, `<textarea>`, unstyled buttons) and replacing them with centralized shadcn primitives.
2. Unifying button, card, and dropdown trigger alignment, vertical text centering (`leading-none`), and optical icon margins.
3. Enabling seamless Persian numeral typing, normalization, and live currency formatting across numeric inputs.
4. Implementing robust Iranian phone (mobile `09` and corporate landline `0`) and RFC email validation with paste normalization and Persian feedback.
5. Upgrading the deal details sheet with clear status badges, terminal state protection, role-based reopening control, and instant visual feedback via a lightweight toast notification system.
6. Adding an interactive Shamsi (Jalali) popover date picker for calendar activities, styling slim global theme-adaptive scrollbars, and anchoring the desktop sidebar.

---

## Technical Context

**Language/Version**: TypeScript 5.4+ / Next.js 16+ (App Router) & Python 3.11+ (FastAPI backend)  
**Primary Dependencies**: React 19, `@radix-ui/react-dialog`, `@radix-ui/react-select`, `@radix-ui/react-slot`, `@radix-ui/react-tabs`, `tailwind-merge`, `clsx`, `lucide-react`, `tailwindcss`  
**Storage**: PostgreSQL 16+ (Async SQLAlchemy), Redis 7+  
**Testing**: Vitest + React Testing Library (frontend), Pytest (backend)  
**Target Platform**: Responsive Web (Desktop 1080p-4K, Tablet, Mobile >=360px) across Chrome, Firefox, Safari, Edge  
**Project Type**: Full-stack Web Application (Next.js client + FastAPI backend)  
**Performance Goals**: <100ms UI interaction latency, zero layout shift (CLS < 0.05), instant toast delivery (<300ms)  
**Constraints**: Zero arbitrary inline styling; 100% semantic CSS tokens; strict Vazirmatn font; no new external npm packages (Ponytail minimalism)  
**Scale/Scope**: 7 primary dashboard modules (Dashboard, Leads, Pipeline, Calendar, Campaigns, Automations, Customers), ~15 components  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven & Docs-First** | Complete spec, plan, tasks before code | **PASS** | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created. |
| **II. Component Reusability** | Strictly NO duplicate UI components, all in `@/components/ui/` | **PASS** | Primitives centralized in `@/components/ui/` (`select`, `textarea`, `alert-dialog`, `toast`). |
| **II. Zero Hardcoded Styling** | All styling derives from semantic tokens in `globals.css` | **PASS** | All styles map to semantic Tailwind tokens (`bg-background`, `text-foreground`, `border-input`). |
| **II. Mandatory Vazirmatn Font** | Exclusively Vazirmatn across all surfaces | **PASS** | `font-vazirmatn` enforced across all new and upgraded components. |
| **II. RTL & Persian Directionality** | Native RTL (`dir="rtl"`), Shamsi dates, Persian numbers | **PASS** | `toPersianDigits`, `parsePersianDigits`, Shamsi Date Picker, RTL logical classes. |
| **II. Multi-Device Parity** | Full desktop productivity & responsive mobile parity | **PASS** | Sticky desktop sidebar, responsive cards, touch-friendly touch targets. |
| **III. RBAC Security** | 3-tier authorization strictly enforced | **PASS** | Deal reopening restricted to `admin` and `sales_manager` in UI (`deal-sheet.tsx`) and enforced at FastAPI dependency layer in backend (coordinated with Spec 007). |
| **VI. Ponytail Minimalism** | Smallest complete diff, standard dependencies, no bloat | **PASS** | Composing existing `@radix-ui/react-dialog` for `AlertDialog`; zero new npm packages. |

---

## Project Structure

### Documentation (this feature)

```text
specs/006-ui-consistency-and-polish/
├── spec.md              # Feature specification & clarification log
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 architectural & design decisions
├── data-model.md        # Phase 1 UI entities, state models & schemas
├── contracts/           # Phase 1 component and utility contracts
│   ├── ui-components.md # Textarea, AlertDialog, Toast, ShamsiDatePicker
│   └── validation-api.md# Phone, email, and numeral parser signatures
├── quickstart.md        # Phase 1 validation scenarios
└── checklists/
    └── requirements.md  # Spec quality checklist (16/16 passing)
```

### Source Code Layout

```text
frontend/src/
├── app/
│   ├── globals.css                       # Slim theme-adaptive scrollbar styling
│   ├── layout.tsx                        # Global Toaster provider mounting
│   └── (dashboard)/
│       ├── automations/page.tsx          # Replace raw selects with shadcn Select & AlertDialog for rule deletion
│       ├── calendar/page.tsx             # Replace raw selects/textareas, embed ShamsiDatePicker
│       ├── campaigns/page.tsx            # Replace raw selects/textareas, use AlertDialog for bulk send
│       ├── customers/page.tsx            # Phone/email validation, Persian numerals
│       ├── leads/page.tsx                # Phone/email validation, textarea upgrade, button centering
│       ├── pipeline/page.tsx             # Replace raw selects, deal value Persian helper
│       └── trash/page.tsx                # Replace window.confirm with shadcn AlertDialog (Phase 10 convergence)
├── components/
│   ├── shared/
│   │   └── csv-import-dialog.tsx         # Replace raw confirm dialogs with AlertDialog (Phase 10 convergence)
│   ├── calendar/
│   │   └── shamsi-date-picker.tsx        # Reusable Shamsi (Jalali) popover date picker
│   ├── customers/
│   │   └── customer-profile-sheet.tsx    # Replace raw textareas, add phone/email validation
│   ├── deals/
│   │   └── deal-sheet.tsx                # Status badge, terminal state lock, RBAC reopen, toast feedback
│   ├── layout/
│   │   └── shell.tsx                     # Sticky desktop sidebar (h-screen sticky top-0), streamline desktop header
│   └── ui/
│       ├── alert-dialog.tsx              # shadcn AlertDialog composing @radix-ui/react-dialog
│       ├── select.tsx                    # shadcn Select component (existing)
│       ├── textarea.tsx                  # shadcn Textarea component
│       └── toast.tsx                     # Accessible toast notification component and provider
└── lib/
    ├── formatters.ts                     # parsePersianDigits, toPersianDigits, formatMoney
    ├── use-toast.ts                      # useToast client hook
    └── validations.ts                    # validateIranianPhone, normalizePhone, validateEmail
```

---

## Complexity Tracking

*No constitutional violations; no unnecessary abstractions.*
