# Implementation Plan: 002-system-hardening-and-completion (ارتقا، تثبیت امنیتی و رفع نقایص جامع سامانه CRM پیوند)

**Branch**: `002-system-hardening-and-completion` | **Date**: 2026-11-19 | **Spec**: [`specs/002-system-hardening-and-completion/spec.md`](spec.md)

**Input**: Feature specification from [`specs/002-system-hardening-and-completion/spec.md`](spec.md)

---

## Summary

This feature resolves all critical defects, security vulnerabilities, performance bottlenecks, and architectural debt identified during the comprehensive CRM codebase audit. Specifically, it eliminates CSV export runtime crashes, patches IDOR authorization holes in file attachments, ensures organization deletion safety (preventing customer data destruction), fixes Alembic model discovery, eliminates N+1 query loops across reporting and lead distribution, bounds background notification polling, unifies the Next.js application shell into `(dashboard)/layout.tsx`, implements silent JWT token refreshing, activates event-driven automation triggers, and delivers touch-friendly Kanban transitions and a Persian Jalali calendar.

---

## Technical Context

**Language/Version**: Python 3.12 (Conda environment `ai_bootcamp`), TypeScript 5.4+ (Node.js 20+ / 26+)

**Primary Dependencies**: 
- Backend: FastAPI 0.111+, SQLAlchemy 2.0+ (asyncpg), Alembic 1.13+, Pydantic v2, Redis 5.0+ (redis-py async), ARQ 0.28+, PyJWT, bcrypt.
- Frontend: Next.js 14+ (App Router), React 18, Tailwind CSS, TanStack Query v5, Radix UI primitives / shadcn/ui, Lucide React, Vazirmatn font.

**Storage**: PostgreSQL 16 (Relational Store), Redis 7 (OTP, Rate-Limiting, Queue Broker), Filesystem (`backend/uploads/`)

**Testing**: Pytest 8+, pytest-asyncio, httpx

**Target Platform**: Linux/Windows Containerized Services (Docker Compose), Modern Browsers (Full Desktop & Mobile Parity)

**Project Type**: Full-Stack Web Application (FastAPI backend + Next.js App Router frontend)

**Performance Goals**: 
- Background notification polling latency < 50ms.
- Sales manager leaderboard calculation < 1.0s for 50+ sales agents via single-batch database queries.
- Zero N+1 query loops in reporting, lead distribution, and customer lists.
- Instant, non-flashing route transitions in Next.js frontend.

**Constraints**: 
- Strict 3-Tier RBAC (`admin`, `sales_manager`, `sales_agent`) enforced at route and object-ownership levels.
- Full RTL and Vazirmatn typography compliance (Constitution Principle II).
- IDOR and path traversal protection on all file uploads.
- Maximum 3-level recursion depth limit on automation chains.

**Scale/Scope**: 50+ concurrent agents, 10,000+ active leads and deals, 15 core architectural improvements across 13 modules.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Status | Verification & Evidence |
|---|---|:---:|---|
| **I. Spec-Driven & Docs-First** | Complete spec and planning artifacts before code | ✅ PASS | Detailed `spec.md`, `research.md`, `data-model.md`, `contracts/api-spec.md`, and `quickstart.md` created. |
| **II. Frontend Architectural Purity** | Zero hardcoded styling, semantic tokens, Vazirmatn font, RTL, unified desktop/mobile parity | ✅ PASS | Centralizes `<Shell>` into `(dashboard)/layout.tsx`, eliminates redundant wrappers, preserves theme & mobile drawer state. |
| **III. Backend Architecture & Strict RBAC** | FastAPI Clean Architecture, JWT tokens, strict 3-tier RBAC boundary | ✅ PASS | Patches IDOR on attachments with `check_record_access`, secures AI assistant tool, adds `/auth/refresh` endpoint. |
| **IV. Mandatory Asynchronous Queueing** | Offload background jobs to Redis queue | ✅ PASS | Connects automation engine hooks and async queue task definitions for campaigns and notifications. |
| **V. Agentic AI & Generative UI** | LangGraph orchestration and Generative UI streaming | ✅ PASS | Ensures CRM tools invoked by AI agents enforce caller role constraints to prevent unauthorized lead leakage. |
| **VI. Ponytail Philosophy** | Minimal code, platform/stdlib first, maximum simplicity | ✅ PASS | Replaces 200+ N+1 queries with single SQL `GROUP BY`; uses `Path.name` for sanitization; uses standard Next.js layouts. |

---

## Project Structure

### Documentation (this feature)

```text
specs/002-system-hardening-and-completion/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 architectural research & decisions
├── data-model.md        # Phase 1 refined schema and entity relationships
├── quickstart.md        # Phase 1 end-to-end validation scenarios
├── contracts/           # Phase 1 OpenAPI contracts
│   └── api-spec.md
└── checklists/          # Validation checklists
    └── requirements.md
```

### Source Code (repository layout)

```text
backend/
├── alembic/
│   ├── versions/
│   │   └── 0001_initial_schema.py    # Baseline Alembic schema migration
│   └── env.py
├── app/
│   ├── ai/
│   │   ├── agent.py
│   │   └── tools.py                  # RBAC-scoped AI lead search
│   ├── api/
│   │   ├── activities.py
│   │   ├── attachments.py            # Secured IDOR & path-sanitized attachments
│   │   ├── auth.py                   # Token refresh endpoint (/auth/refresh)
│   │   ├── automations.py
│   │   ├── campaigns.py
│   │   ├── customers.py              # Fixed CSV export relationship & pagination
│   │   ├── deals.py                  # Deal transitions with automation triggers
│   │   ├── deps.py                   # check_record_access helpers
│   │   ├── leads.py                  # Fixed CSV export enum & automation hooks
│   │   ├── notifications.py          # Bounded SQL notification polling
│   │   ├── reporting.py
│   │   └── trash.py                  # Paginated trash queries
│   ├── core/
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── redis.py
│   │   └── security.py
│   ├── models/
│   │   ├── __init__.py               # Full entity discovery export for Alembic
│   │   ├── customer.py               # Added owner relationship, fixed Company cascade
│   │   ├── lead.py                   # LeadStatus enum definition
│   │   └── deal.py
│   ├── schemas/
│   ├── services/
│   │   ├── automation_service.py     # Connected event execution engine
│   │   ├── customer_service.py       # Decoupled timeline on list queries
│   │   ├── deal_service.py
│   │   ├── lead_service.py           # Batched round-robin distribution query
│   │   ├── otp_service.py
│   │   └── reporting_service.py      # Batched GROUP BY manager leaderboard
│   └── workers/
└── tests/
    ├── test_auth_rbac.py
    ├── test_attachments_security.py  # New IDOR security test suite
    ├── test_exports_crash_fix.py     # New CSV export test suite
    └── test_query_optimizations.py   # New performance batching test suite

frontend/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx            # NEW: Unified persistent shell & auth guard
│   │   │   ├── automations/page.tsx  # Unwrapped local shell
│   │   │   ├── calendar/page.tsx     # Persian Jalali monthly/weekly calendar grid
│   │   │   ├── campaigns/page.tsx    # Unwrapped local shell
│   │   │   ├── customers/page.tsx    # Unwrapped local shell
│   │   │   ├── dashboard/page.tsx    # Unwrapped local shell
│   │   │   ├── leads/page.tsx        # Unwrapped local shell
│   │   │   ├── pipeline/page.tsx     # Interactive Kanban drag & drop
│   │   │   ├── reporting/page.tsx    # Unwrapped local shell
│   │   │   └── trash/page.tsx        # Unwrapped local shell
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── layout/
│   │   │   ├── notification-bell.tsx
│   │   │   └── shell.tsx
│   │   └── ui/
│   └── lib/
│       ├── api.ts                    # Automatic 401 token refresh interceptor
│       ├── auth-context.tsx
│       └── formatters.ts
```

**Structure Decision**: Standard web application structure with separate `backend` (FastAPI) and `frontend` (Next.js 14 App Router) operating against containerized PostgreSQL and Redis.

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | All decisions adhere strictly to Constitution and Ponytail principles. | N/A |
