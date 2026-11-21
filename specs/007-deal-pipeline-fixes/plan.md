# Implementation Plan: Deal Pipeline Mutation & Serialization Remediation

**Branch**: `007-deal-pipeline-fixes` | **Date**: 2026-11-20 | **Spec**: [specs/007-deal-pipeline-fixes/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/007-deal-pipeline-fixes/spec.md)

**Input**: User description: "صفحه پایپ لاین معاملات رو با مروگر همه جاش رو تست کن نه میشه معامله ثبت کرد نه تغییرات ذخیره کرد نه برد / باخت مشخص کرد و ..."

---

## Summary

This feature resolves the root cause behind failed deal mutations on the sales pipeline:
1. **Async Greenlet Serialization Fix**: Modifies `deal_service.py` to eagerly load `customer` and `stage` relationships or serialize scalar fields directly, eliminating the `MissingGreenlet` exception during Pydantic response serialization.
2. **Global CORS Resilience**: Ensures FastAPI exception handlers return standard CORS headers on error responses so frontend clients receive informative error payloads instead of opaque network blocks.
3. **Pipeline Modal & Sheet UI Polish**: Ensures the new deal modal requires a customer, correctly converts Persian digits, and persists won/lost transitions reactively.

---

## Technical Context

**Language/Version**: Python 3.11 / TypeScript 5.x  
**Primary Dependencies**: FastAPI, SQLAlchemy 2.0 (Async), asyncpg, Pydantic v2, Next.js 16, React 19  
**Storage**: PostgreSQL (`deals`, `pipeline_stages`, `customers`)  
**Testing**: Pytest (`tests/test_deals.py`), TypeScript typecheck (`npm run typecheck`)  
**Target Platform**: FastAPI Backend / Next.js Web Application Frontend  
**Project Type**: Web Service API & Frontend Client  
**Performance Goals**: Deal creation & update response time <250ms (p95); zero uncaught greenlet errors  
**Constraints**: SQLAlchemy async session safety, strict 3-tier RBAC for reopening deals, zero CORS masking  
**Scale/Scope**: 2 backend files (`deal_service.py`, `app/main.py`), 2 frontend files (`pipeline/page.tsx`, `deal-sheet.tsx`)

---

## Constitution Check

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven** | Specified and planned | **PASS** | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created. |
| **II. Frontend Purity** | Zero duplicate UI, Vazirmatn, RTL | **PASS** | Maintains standard shadcn dialogs and Persian inputs. |
| **III. Backend Architecture** | FastAPI clean architecture, SQLAlchemy 2.0 Async | **PASS** | Resolves async relationship loading at service layer without breaking separation of concerns. |
| **VI. Ponytail Philosophy** | Minimal code, smallest working diff | **PASS** | Eagerly loads needed attributes in 2 service methods; fixes root cause cleanly. |

---

## Project Structure

### Documentation

```text
specs/007-deal-pipeline-fixes/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # SQLAlchemy async serialization analysis
├── data-model.md        # Pydantic schemas & TypeScript types
├── quickstart.md        # Automated tests & browser smoke verification guide
└── contracts/
    └── deal-contracts.md # Deal creation & update endpoint contracts
```

### Source Code Layout

```text
backend/
├── app/
│   ├── schemas/
│   │   └── deal.py         # DealResponse uses CustomerBriefResponse to prevent lazy-load MissingGreenlet
│   ├── services/
│   │   └── deal_service.py # Eagerly load relationships and add RBAC status guard
│   ├── api/
│   │   └── deals.py        # Route handlers and response models
│   └── main.py             # Ensure exception handlers return CORS headers
frontend/
└── src/
    ├── app/(dashboard)/pipeline/
    │   └── page.tsx        # Deal creation dialog, stage transition API, and Persian numeral handling
    └── components/deals/
        └── deal-sheet.tsx  # Deal Sheet save, mobile stage fallback, & won/lost transition handling
```

---

## Complexity Tracking

> *Zero violations. No deviations to justify.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
