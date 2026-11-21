# Research: Deal Pipeline Mutation & Serialization Remediation

**Feature**: `007-deal-pipeline-fixes`
**Status**: Resolved
**Date**: 2026-11-20

---

## 1. SQLAlchemy Async Lazy-Loading Root Cause (`MissingGreenlet`)

### Decision
Update `deal_service.py` (`create_deal`, `update_deal`, `transition_stage`) to eagerly load relations (`selectinload(Deal.customer)`, `selectinload(Deal.stage)`) or construct the `DealResponse` DTO directly using loaded scalar attributes and explicit nested dictionaries, rather than triggering deferred relationship lazy-loading during Pydantic v2 `model_validate(from_attributes=True)`.

### Rationale
- SQLAlchemy 2.0 Async prohibits synchronous I/O. When an ORM model is serialized by Pydantic and encounters a relationship that was not eagerly loaded in the query, SQLAlchemy attempts to trigger a lazy-load on an async session outside an event loop, raising `sqlalchemy.orm.exc.DetachedInstanceError: MissingGreenlet`.
- In `deal_service.py`, `create_deal` commits the deal object, which by default expires attributes. Subsequent access to `deal.customer` or `deal.stage` triggers an async failure.
- Using `selectinload` in the query or refreshing with explicit attribute options (`await session.refresh(deal, ["customer", "stage"])` or explicit eager select) guarantees all fields required by `DealResponse` are present in memory.
- Completely adheres to FastAPI Clean Architecture (Principle III) and Ponytail simplicity (Principle VI) by fixing the defect directly at the service layer without adding complex middleware.

### Alternatives Considered
- *Setting `expire_on_commit=False` globally*: While good practice in async sessions, it does not solve newly created objects whose relationships were never loaded in the first place.
- *Removing customer and stage from `DealResponse`*: Rejected. The frontend Kanban board and Deal Sheet require `customer` (name, company) and `stage` (title, color) to render cards and columns properly.

---

## 2. Global CORS Resilience on 4xx/5xx Exception Responses

### Decision
Verify and ensure that FastAPI exception handlers in `backend/app/main.py` explicitly attach CORS response headers (`Access-Control-Allow-Origin: http://localhost:3000`, `Access-Control-Allow-Credentials: true`) when returning custom `JSONResponse` objects, preventing browser-level opaque CORS masking when backend errors occur.

### Rationale
- Browsers block error responses if the preflight or response headers lack explicit `Access-Control-Allow-Origin`. When this happens, client fetch calls report "Failed to fetch / Network Error" instead of revealing the underlying 422 or 500 error message, severely impeding debugging.

---

## 3. Frontend Currency & Persian Numeral Normalization in Pipeline

### Decision
Standardize numeric parsing in `pipeline/page.tsx` (Create Deal dialog) and `deal-sheet.tsx` (Edit Deal drawer) using `parsePersianDigits` and `toPersianDigits`. Enforce mandatory customer selection before allowing submission.

### Rationale
- Prevents invalid `0` or `NaN` values from reaching the API when users enter Persian numerals (`۱۵۰،۰۰۰،۰۰۰`).
- Clear Persian error toasts prevent confusing silent form failures.
