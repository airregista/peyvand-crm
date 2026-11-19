# Implementation Plan: Audit Remediation, System Hardening & Optimization

**Branch**: `003-audit-fixes-and-hardening` | **Date**: 2026-11-19 | **Spec**: [specs/003-audit-fixes-and-hardening/spec.md](file:///e:/AI%20bootcamp/PR/6/specs/003-audit-fixes-and-hardening/spec.md)

**Input**: Feature specification from `specs/003-audit-fixes-and-hardening/spec.md`

---

## Summary

This plan addresses all 11 vetted findings from the system audit to harden security, eliminate data corruption bugs, optimize bulk ingestion performance, and establish robust verification gates:
1. **Frontend Authentication & Routing**: Fix token retrieval keys (`peyvand_access_token`) and eliminate hardcoded backend URLs in CSV export and import components.
2. **JWT Security & Token Type Validation**: Enforce explicit claim checks (`type == "access"` vs `type == "refresh"`) to eliminate token type confusion.
3. **Pipeline Integrity**: Ensure lead-converted deals automatically attach to the default pipeline and starting stage.
4. **File Attachment RBAC & Non-Blocking I/O**: Verify parent record permissions and offload file writes to non-blocking worker threads.
5. **Bulk Processing Optimization**: Eliminate N+1 queries in CSV import routines through set-based duplicate checks and batched database writes.
6. **Timezone Normalization**: Standardize inactivity calculations and reminder checks on UTC timezone conversions.
7. **Bounded Query Pagination**: Introduce bounds and pagination across activities, trash, and company listings.
8. **Asynchronous Queue Integration**: Connect marketing campaigns and automation event actions to real ARQ task workers.
9. **Tooling & Containerization**: Add ESLint dependencies to the frontend and containerize all services in `docker-compose.yml`.

---

## Technical Context

**Language/Version**: Python 3.12 (Backend) / TypeScript 5.4 + Node.js 20+ (Frontend)  
**Primary Dependencies**: FastAPI 0.111+, SQLAlchemy 2.0 (Asyncpg), Next.js 14.2 (App Router), TanStack Query v5, ARQ 0.28, Redis 5.0+  
**Storage**: PostgreSQL 16 (Primary DB), Redis 7 (OTP, Rate-Limiting, Task Queue Broker), Local disk storage (`uploads/{entity_type}/{YYYY-MM}/`)  
**Testing**: Pytest 8.2 + Pytest-Asyncio (Backend), ESLint + TypeScript Compiler `tsc` (Frontend). Deviation note: Constitution mandates Vitest/RTL for frontend components; this feature ships frontend changes only as token-key/URL fixes and dialog migration to `apiFetch` (no new component logic), so automated frontend component tests are deferred — full Vitest coverage returns with the next component-building feature.  
**Target Platform**: Multi-platform web application (Dockerized Linux / Windows Localhost)  
**Project Type**: Full-Stack Web Application (FastAPI Backend + Next.js Frontend)  
**Performance Goals**:
- 1,000-row CSV bulk import in `< 1,000ms` (down from ~15,000ms) — this is the binding threshold; SC-002 was updated to match (2026-11-19 clarify session).
- Sub-500ms response times for all listing endpoints under 10k historic rows — **non-binding engineering target** (decided 2026-11-19: deliberately not promoted to a numbered success criterion; enforceable benchmarking deferred until the Postgres/Redis validation environment is available — see T040/T042).
- Zero event-loop stalls during 10MB file uploads.
**Constraints**:
- Strict 3-tier RBAC (`admin`, `sales_manager`, `sales_agent`).
- Vazirmatn typography and RTL Persian layout strictly maintained.
- Zero breaking changes to existing database table schemas.
**Scale/Scope**: 12+ targeted files touched across backend and frontend; 1 migration required (partial unique index on `phone`, with a pre-migration dedup cleanup step — see Data-Model §1.4 Uniqueness Invariant).

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

- [x] **Principle I (Spec-Driven & Docs-First)**: Complete specification, research document, data model, API contract, and quickstart generated in `specs/003-audit-fixes-and-hardening/`.
- [x] **Principle II (Frontend Purity & Design System)**: Uses semantic tokens, Vazirmatn typography, RTL native directionality, and maintains full desktop/mobile layout parity.
- [x] **Principle III (Clean Architecture & Strict RBAC)**: Strict role boundaries enforced in FastAPI dependencies; parent entity authorization validated on all attachment operations; JWT token type confusion eliminated.
- [x] **Principle IV (Mandatory Asynchronous Queueing)**: Background operations offloaded to ARQ worker queue backed by Redis.
- [x] **Principle V (Agentic AI with Generative UI)**: AI Assistant Drawer trigger restored and connected.
- [x] **Principle VI (Ponytail Senior Dev Mode)**: Minimal diffs; standard library and native platform features used first; no redundant abstractions or unrequested dependencies added.
- [x] **Post-design re-check (2026-11-19, post-clarify)**: FR-004a/006a/007a/009a and SC-002 (< 1000ms) integrated into data-model, contracts, and plan; partial unique index on `phone` added to scope (1 migration + cleanup step); page_size defaults unified to 50 across all documents.

---

## Project Structure

### Documentation (this feature)

```text
specs/003-audit-fixes-and-hardening/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Technical research & architectural decisions
├── data-model.md        # Data model & entity enhancements
├── contracts/
│   └── api-spec.md      # API contracts & endpoint specifications
├── quickstart.md        # Validation scenarios & test instructions
├── checklists/
│   ├── requirements.md      # Specification quality checklist
│   ├── audit-hardening.md   # Custom reviewer checklist (35 items)
│   ├── gaps-and-conflicts.md # Custom reviewer checklist (20 items)
│   ├── security.md          # Security requirement-quality checklist (22 items)
│   └── performance.md       # Performance requirement-quality checklist (40 items)
└── tasks.md             # Generated by /speckit-tasks — 43 tasks (T001–T043)
```

### Source Code Touched by this Feature

```text
backend/
├── app/
│   ├── main.py                 # RequestValidationError handler → Persian 422 (T038)
│   ├── models/
│   │   └── attachment.py       # AttachmentEntityType aligned to customer/deal/lead (T039)
│   ├── api/
│   │   ├── auth.py              # Enforce type == 'refresh' in /refresh
│   │   ├── deps.py              # Enforce type == 'access' in get_current_user
│   │   ├── attachments.py       # Non-blocking file I/O, parent entity RBAC, GET .../download endpoint
│   │   ├── customers.py         # Batch CSV import optimization & pagination
│   │   ├── leads.py             # Batch CSV import optimization
│   │   ├── campaigns.py         # ARQ queue task dispatching
│   │   ├── activities.py        # Pagination query params
│   │   ├── trash.py             # Pagination query params
│   │   └── notifications.py     # ensure_utc timezone normalization
│   ├── services/
│   │   ├── lead_service.py      # Populate pipeline_id & stage_id on conversion
│   │   ├── deal_service.py      # ensure_utc timezone normalization
│   │   └── automation_service.py# ARQ task dispatching for automated actions
│   ├── utils/
│   │   ├── __init__.py
│   │   └── normalize.py         # Phone normalization (Persian digits, +98/0098 → canonical 09...)
│   ├── workers/
│       ├── tasks.py             # ARQ worker task handlers
│       └── worker.py            # ARQ worker entrypoint; Redis DSN = settings.REDIS_URL (T035)
├── alembic/
│   └── versions/
│       └── 0002_unique_active_phone.py  # Partial unique indexes on active phones + dedup cleanup
├── tests/
│   ├── test_auth_refresh.py     # Security regression tests for token claims
│   ├── test_attachments_security.py # Security regression tests for attachments
│   ├── test_import_benchmark.py # SC-002 benchmark: 1,000-row import < 1000ms (T040)
│   └── test_timezone.py         # SC-005 ensure_utc tests incl. DST boundaries (T041)
└── Dockerfile                   # Backend container definition

frontend/
├── src/
│   ├── lib/
│   │   └── api.ts               # downloadBlob helper & token storage alignment
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx       # Pass onOpenAiAssistant to Shell
│   │   │   ├── customers/page.tsx # Fix CSV export auth token & URL
│   │   │   ├── leads/page.tsx   # Fix CSV export auth token & URL
│   │   │   └── pipeline/page.tsx# Fix deal create stage fallback
│   └── components/
│       └── shared/
│           └── csv-import-dialog.tsx # Migrate to apiFetch & eliminate hardcoded URL
├── package.json                 # Add eslint & eslint-config-next to devDependencies
└── Dockerfile                   # Frontend container definition

docker-compose.yml               # Complete full-stack multi-container orchestration
```

---

## Complexity Tracking

> Zero constitution violations. All enhancements use existing models, libraries, and architectural conventions.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| *None* | *N/A* | *Standard patterns within existing codebase are strictly maintained* |
