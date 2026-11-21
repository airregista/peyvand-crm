# Implementation Plan: Remediation of Code Review Findings

**Branch**: `005-remediate-review-findings` | **Date**: 2026-11-20 | **Spec**: [specs/005-remediate-review-findings/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/005-remediate-review-findings/spec.md)

**Input**: Feature specification from `/specs/005-remediate-review-findings/spec.md` (Lead creation automation fault isolation, customer-company CSV linkage, 5MB streaming upload bounding, KPI cache invalidation, and explicit attachment feedback).

---

## Summary

This feature hardens backend services against critical review findings:
1. **Lead Automation Isolation**: Protects lead creation against secondary automation exceptions using isolated try-except blocks and diagnostic logging.
2. **Customer Import Company Linkage**: Creates missing companies and populates `customer.company_id` during CSV import.
3. **Streaming Upload Size Limit**: Reads uploads in 64KB chunks and aborts with HTTP 413 upon exceeding 5MB, preventing memory exhaustion.
4. **Deal KPI Cache Invalidation**: Proactively clears reporting cache upon deal status changes.
5. **Clear Attachment Error Feedback**: Provides Persian error messages specifying accepted formats when uploads fail validation.

---

## Technical Context

**Language/Version**: Python 3.11  
**Primary Dependencies**: FastAPI, SQLAlchemy 2.0 Async, Redis, Pydantic v2  
**Storage**: PostgreSQL (`leads`, `customers`, `companies`, `deals`), Redis (KPI cache)  
**Testing**: Pytest (`tests/test_leads.py`, `tests/test_csv_import.py`, `tests/test_deals.py`)  
**Target Platform**: Linux / Containerized FastAPI Backend  
**Project Type**: RESTful Web Service Backend (`backend/`)  
**Performance Goals**: Sub-50ms lead creation; streaming upload aborts within 64KB of crossing limit  
**Constraints**: Zero data loss for leads, memory-bounded upload processing, Persian error detail strings  
**Scale/Scope**: 5 backend services/endpoints (`lead_service.py`, `csv_import.py`, `customers.py`, `leads.py`, `deal_service.py`, `attachments.py`)

---

## Constitution Check

| Principle | Requirement | Status | Notes |
|---|---|---|---|
| **I. Spec-Driven** | Specified and planned | **PASS** | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` created. |
| **III. Backend Architecture** | FastAPI clean architecture & RBAC | **PASS** | Service layer fault isolation and repository pattern adhered to. |
| **IV. Async Queueing** | Redis-backed queues | **PASS** | Redis KPI cache invalidation and async streaming. |
| **VI. Ponytail Philosophy** | Minimal code, smallest working diff | **PASS** | Simple chunk loop, try-except wrapper, and dictionary-based company lookup. |

---

## Project Structure

### Documentation

```text
specs/005-remediate-review-findings/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Fault isolation & streaming upload analysis
├── data-model.md        # Schemas and configuration limits
├── quickstart.md        # Automated unit tests & verification scenarios
└── contracts/
    └── remediation-contracts.md # Fault handling and endpoint contracts
```

### Source Code Layout

```text
backend/
├── app/
│   ├── core/
│   │   └── config.py          # MAX_IMPORT_BYTES = 5 * 1024 * 1024 (5MB), MAX_UPLOAD_SIZE_BYTES = 10MB
│   ├── services/
│   │   ├── lead_service.py    # Automation fault isolation wrapper (verified try/except & commit)
│   │   ├── csv_import.py      # Bulk company lookup, auto-creation, and linkage
│   │   └── deal_service.py    # Redis KPI cache invalidation on status change
│   └── api/
│       ├── customers.py       # 64KB chunk streaming upload guard on CSV import
│       ├── leads.py           # 64KB chunk streaming upload guard on CSV import
│       └── attachments.py     # Explicit Persian format validation messages & HTTP 415
```

---

## Complexity Tracking

> *Zero violations. No deviations to justify.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |
