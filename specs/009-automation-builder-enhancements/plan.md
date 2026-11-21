# Implementation Plan: Automation Builder Enhancements & Visual Node Canvas

**Branch**: `009-automation-builder-enhancements` | **Date**: 2026-11-20 | **Spec**: [specs/009-automation-builder-enhancements/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/spec.md)

**Input**: Feature specification from `/specs/009-automation-builder-enhancements/spec.md` (Automation detail sheet, visual flow canvas, edit modal, dynamic variable chips, clone capability, and expanded triggers/actions).

---

## Summary

This feature significantly elevates the CRM automation builder to enterprise standards:
1. **Automation Detail Drawer (`AutomationDetailSheet`)**: Slide-out drawer with rule metadata, condition inspector, action parameters, and recent execution counters.
2. **Zero-Dependency Visual Node Canvas (`automation-flow-canvas.tsx`)**: Lightweight SVG and Tailwind CSS flow diagram rendering sequential workflow steps (`Trigger ──> Conditions ──> Actions`) with native RTL directionality.
3. **Comprehensive Rule Editing (`AutomationFormDialog`)**: Full editing modal pre-filled with existing settings, sending updates to `PATCH /api/v1/automations/{id}`.
4. **Variable Chips & Multi-Actions**: Clickable chips (`{نام}`, `{شماره}`, `{مبلغ}`) to insert placeholders into message templates, supporting multi-action pipelines (`send_sms`, `send_email`, `create_task`, `change_stage`).
5. **Quick Cloning**: Duplicate existing rules with a single click.
6. **Detail Sheet Visual Polish (US5, from live browser review)**: Full rule titles without ellipsis truncation, exactly one close control, aligned badges in canvas cards, and Persian primary labels for trigger/action badges.

---

## Technical Context

**Language/Version**: Python 3.11 / TypeScript 5.x / Next.js 16  
**Primary Dependencies**: FastAPI, SQLAlchemy 2.0 Async, Redis (ARQ worker), React 19, Tailwind CSS 3.4, Lucide React, shadcn/ui (`Dialog`, `Sheet`, `Button`, `Input`)  
**Storage**: PostgreSQL (`automation_rules`, `activities`, `deals`), Redis (async task queue)  
**Testing**: Pytest (`tests/test_automations_triggers.py`, `tests/test_automation_events.py`, `tests/test_automation_trigger_names.py`), Vitest (`npm test`), TypeScript typecheck (`npm run typecheck`)  
**Target Platform**: Responsive Web Browsers (Desktop & Mobile viewports)  
**Project Type**: Next.js Client & FastAPI Backend  
**Performance Goals**: Flow canvas render <16ms, zero third-party canvas bundle bloat, rule updates <200ms  
**Constraints**: 3-layer recursion protection, zero external heavy canvas dependencies, strict Vazirmatn typography  
**Scale/Scope**: 2 backend files (`automation_service.py`, `api/automations.py`), 4 frontend files (`automations/page.tsx`, `automation-detail-sheet.tsx`, `automation-form-dialog.tsx`, `automation-flow-canvas.tsx`); US5 polish adds no new files — edits stay within the same frontend files plus the shared `ui/sheet.tsx` usage  

---

## Constitution Check

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven** | Specified and planned | **PASS** | `spec.md` (incl. US5 visual polish from browser review), `research.md`, `data-model.md`, `contracts/`, `quickstart.md` maintained. |
| **II. Frontend Purity** | Zero duplicate UI components, Vazirmatn, RTL | **PASS** | Detail sheet uses house `Sheet` primitive (single close control from the primitive, custom duplicate X removed per FR-012); Persian primary labels per FR-014. |
| **III. Backend Architecture** | Strict 3-tier RBAC | **PASS** | Rule creation, editing, and duplication restricted to `admin` and `sales_manager`. |
| **IV. Async Queueing** | Redis-backed asynchronous queue for communications | **PASS** | `send_sms` and `send_email` dispatched to ARQ queue worker. |
| **VI. Ponytail Philosophy** | Minimal code, smallest working diff | **PASS** | US5 fixes are class-string swaps and one badge-map lookup — no new components or dependencies. |

---

## Project Structure

### Documentation

```text
specs/009-automation-builder-enhancements/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Visual flow canvas & action execution analysis
├── data-model.md        # Schemas, triggers, and action definitions
├── quickstart.md        # Quality gates & browser smoke verification guide
└── contracts/
    └── automation-contracts.md # Detail, edit, and execution endpoint contracts
```

### Source Code Layout

```text
backend/
├── app/
│   ├── api/
│   │   └── automations.py     # Detail & patch endpoints with RBAC enforcement
│   ├── services/
│   │   └── automation_service.py # AutomationEngine: multi-action execution, operator evaluation (<, >, contains), recursion protection
│   └── models/
│       └── automation.py      # Expanded trigger & action type definitions
frontend/
└── src/
    ├── app/(dashboard)/automations/
    │   └── page.tsx           # Automation rules management page
    └── components/automations/
        ├── automation-detail-sheet.tsx # Sliding drawer with canvas preview (house Sheet primitive)
        ├── automation-form-dialog.tsx  # Pre-filled create/edit/duplicate modal with variable chips
        └── automation-flow-canvas.tsx  # Zero-dependency SVG flow diagram
```

---

## Complexity Tracking

> *Zero violations. No deviations to justify.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
