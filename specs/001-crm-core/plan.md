# Implementation Plan: 001-crm-core (سامانه CRM پیوند | Peyvand CRM)

**Branch**: `001-crm-core` | **Date**: 2026-11-19 | **Spec**: [specs/001-crm-core/spec.md](file:///E:/AI%20bootcamp/PR/6/specs/001-crm-core/spec.md)

**Input**: Feature specification from `specs/001-crm-core/spec.md` with all 30 resolved clarification decisions.

---

## 1. Summary

The goal of this implementation is to build a production-grade, Persian-localized, full-featured CRM complying with all mandatory bootcamp requirements, solving the gaps identified in Didar CRM reverse engineering (specifically adding dedicated Lead Management and Campaign modules), and implementing modern AI capabilities using LangChain, LangGraph, and Generative UI widgets with shadcn/ui.

Key technical highlights:
- **Backend**: FastAPI with async SQLAlchemy 2.0 (PostgreSQL), Redis (OTP verification, rate-limiting, and async queue via ARQ).
- **Frontend**: Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui. Strictly NO duplicate components, zero hardcoded colors/styles, everything styled via semantic CSS variables in `globals.css` with native RTL support (`dir="rtl"`) and Vazirmatn typography.
- **Security & RBAC**: JWT Access & Refresh tokens, 3 strict hierarchical roles (`admin`, `sales_manager`, `sales_agent`) enforced at router dependencies.
- **AI & Generative UI**: LangChain & LangGraph agent for CRM actions; streaming structured tool calls to frontend client where they render as dynamic shadcn/ui widgets in a floating Sheet drawer.
- **Storage & Integrity**: Local disk file attachments (`backend/uploads/`), standardized offset pagination (`PaginatedResponse[T]`), field-level partial updates (`PATCH`), and indefinite trash retention.

---

## 2. Technical Context

- **Backend Language & Framework**: Python 3.12 (via pre-configured Conda environment `ai_bootcamp` at `C:\Users\user\miniconda3\envs\ai_bootcamp`), FastAPI (0.162+), Pydantic v2.
- **Database & ORM**: PostgreSQL 16, SQLAlchemy 2.0 (asyncio + asyncpg), Alembic migrations.
- **Cache & Async Task Queue**: Redis 7, ARQ (async Redis queue for SMS, Email, Campaign blasts, and Automations).
- **File Storage**: Local filesystem (`backend/uploads/`) with 10MB limit, magic MIME validation, and hashed paths (FR-020).
- **Frontend Framework & Library**: Next.js 14+ (App Router), React 18/19, TypeScript 5+, TanStack Query (with 30-45s short polling for notifications).
- **UI & Styling**: Tailwind CSS, shadcn/ui primitives, Lucide React, Vazirmatn font, RTL layout (`dir="rtl"`), strictly matching visual design tokens & blueprint from `template/peyvand_crm.tsx` (electric lime accent `hsl(82 72% 52%)`).
- **AI Agent Stack**: LangChain Core/Community, LangGraph (state machine for CRM tool calling, memory, routing, multi-provider Gemini/OpenAI + mock fallback).
- **Communication Adapters**: SMS (Kavenegar / SMS.ir adapter with sandbox mock), Email (Pakat / SMTP adapter with sandbox mock).
- **Testing**: Pytest & pytest-asyncio (backend API, auth, RBAC), Vitest & React Testing Library (frontend components).
- **Deployment & Orchestration**: Docker Compose (`docker-compose.yml`) running PostgreSQL 16 and Redis 7 with persistent volumes.

---

## 3. Constitution Check

*GATE: Evaluated against `.specify/memory/constitution.md`*

| Principle / Rule | Compliance Status | Implementation Strategy |
|---|---|---|
| **I. Spec-Driven & Docs-First** | ✅ PASS | All features tracked in `specs/001-crm-core/`, `plan.md`, `data-model.md`, `contracts/`, and `tasks.md`. |
| **II. Frontend Purity & Multi-Device (Desktop + Mobile)** | ✅ PASS | shadcn/ui primitives in `@/components/ui/`; zero hardcoded hex colors; CSS variables in `globals.css`; rich multi-column desktop experience + adaptive mobile drawer/touch interface; strictly Vazirmatn font. |
| **III. Backend Architecture & Strict RBAC** | ✅ PASS | Clean FastAPI architecture; JWT auth + Redis OTP; strict 3 roles (`admin`, `sales_manager`, `sales_agent`) guarded via FastAPI dependencies (`require_role`, `check_resource_access`). |
| **IV. Mandatory Asynchronous Queueing** | ✅ PASS | Background worker backed by Redis and ARQ handles SMS, Email, Campaign dispatch, and Automations with 3-stage exponential backoff. |
| **V. LangGraph Agent & Generative UI** | ✅ PASS | LangGraph orchestrates CRM agent; frontend renders structured tool payloads into interactive shadcn/ui widgets with Human-in-the-Loop confirmations. |
| **VI. Ponytail Implementation Philosophy** | ✅ PASS | Minimal code, platform features, short polling over WebSockets, local disk over S3, granular field-level PATCH over distributed locking, zero bloat. |

---

## 4. Project Structure

```text
E:\AI bootcamp\PR\6\
├── .specify/
│   ├── memory/constitution.md
│   └── feature.json
├── specs/
│   └── 001-crm-core/
│       ├── spec.md              # Feature specification (30 clarifications)
│       ├── plan.md              # This implementation plan
│       ├── research.md          # Architecture research & decisions
│       ├── data-model.md        # Database schema & DDL
│       ├── quickstart.md        # Environment setup & run guide
│       ├── contracts/           # API schemas & endpoints
│       └── tasks.md             # Dependency-ordered tasks breakdown
├── docs/                        # REA analysis & shared memory
│   ├── 00-STATE.md
│   ├── 01-requirements/
│   └── 02-didar-analysis/
├── backend/                     # FastAPI Application
│   ├── app/
│   │   ├── api/                 # API routers (v1)
│   │   │   ├── deps.py          # Auth & RBAC dependencies
│   │   │   ├── auth.py          # OTP & JWT endpoints
│   │   │   ├── leads.py         # Leads CRUD, dedup, round-robin & conversion
│   │   │   ├── customers.py     # Customers CRUD, unified tabs, timeline
│   │   │   ├── deals.py         # Pipeline & Kanban deals, lost reasons, rotten tags
│   │   │   ├── activities.py    # Tasks & Calendar activities
│   │   │   ├── campaigns.py     # SMS & Email campaigns & live segmentation
│   │   │   ├── automations.py   # Automation builder rules & recursion limit
│   │   │   ├── reporting.py     # Manager dashboards & 4-metric leaderboard
│   │   │   ├── attachments.py   # Local file upload, download & metadata (FR-020)
│   │   │   ├── notifications.py # Short polling endpoint for bell alerts (FR-008)
│   │   │   ├── trash.py         # Soft delete restore and purge (FR-016)
│   │   │   └── ai_agent.py      # LangGraph chat & Generative UI endpoint
│   │   ├── core/                # Config, security, database session
│   │   ├── models/              # SQLAlchemy async models
│   │   ├── schemas/             # Pydantic v2 schemas (PaginatedResponse, partials)
│   │   ├── services/            # Business logic
│   │   ├── workers/             # Async background tasks (ARQ / Redis)
│   │   └── ai/                  # LangGraph workflows & tools
│   ├── uploads/                 # Local directory for file attachments (FR-020)
│   ├── alembic/                 # Database migrations
│   ├── tests/                   # Pytest test suite
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                    # Next.js Application
│   ├── src/
│   │   ├── app/                 # Next.js App Router (pages & layouts)
│   │   │   ├── (auth)/login/    # OTP Login page
│   │   │   ├── (dashboard)/     # Authenticated layout
│   │   │   │   ├── leads/       # Lead management
│   │   │   │   ├── customers/   # Customer & Company profiles (unified with tabs)
│   │   │   │   ├── pipeline/    # Drag-and-drop Kanban (with mobile touch dual-mode)
│   │   │   │   ├── calendar/    # Tasks & Calendar
│   │   │   │   ├── campaigns/   # Campaign manager
│   │   │   │   ├── reporting/   # Manager KPI dashboards & agent leaderboard
│   │   │   │   ├── automations/ # Visual rule builder
│   │   │   │   └── trash/       # Trash Bin for soft-deleted records (FR-016)
│   │   │   ├── globals.css      # Design tokens & CSS variables (electric lime)
│   │   │   └── layout.tsx       # Root layout (RTL, Vazirmatn font)
│   │   ├── components/
│   │   │   ├── ui/              # shadcn/ui primitives
│   │   │   ├── generative-ui/   # AI-rendered interactive widgets
│   │   │   ├── assistant/       # Floating Sheet drawer AI assistant
│   │   │   └── shared/          # Reusable domain components (pagination bar, table)
│   │   ├── lib/                 # API client, auth session, utilities
│   │   └── types/               # TypeScript interfaces
│   ├── package.json
│   ├── tailwind.config.ts
│   └── Dockerfile
└── docker-compose.yml           # PostgreSQL 16 & Redis 7 services
```

---

## 5. Architectural & Design Decisions

### 5.1 RBAC Enforcement Architecture
- `get_current_user`: Decodes JWT from `Authorization: Bearer <token>` or HTTP-only cookie.
- `require_role(["admin", "sales_manager"])`: Validates role hierarchy.
- `check_resource_access(resource, current_user)`: Ensures sales agents can only read/mutate records assigned to their own user ID (`resource.assigned_to_id == current_user.id`).

### 5.2 Redis Queue Strategy
- A lightweight, native async Python queue (`arq`) connecting to Redis.
- Jobs:
  - `send_sms_task(phone, template, params)`
  - `send_email_task(to_email, subject, body)`
  - `dispatch_campaign_batch(campaign_id)`
  - `execute_automation_rule(rule_id, event_payload)`

### 5.3 Generative UI Protocol (LangGraph + Next.js)
1. User interacts via floating Sheet drawer icon.
2. LangGraph agent receives message, checks tools, calls CRM queries/actions.
3. Agent returns tool output wrapped in a Generative UI payload.
4. Next.js chat renderer reads `widget` type and dynamically instantiates `<GenerativeLeadListCard {...props} />` built with shadcn/ui components and global CSS tokens.
5. Mutating operations mandate user confirmation ("Human-in-the-Loop").

### 5.4 Standardized Pagination & Partial PATCH (FR-021 & FR-022)
- All table endpoints wrap results in generic `PaginatedResponse[T]` schema.
- Entity update endpoints use HTTP PATCH with Pydantic `exclude_unset=True` to prevent accidental overwriting of concurrent changes.

### 5.5 File Storage Architecture (FR-020)
- Files uploaded to `POST /api/v1/attachments/upload` are validated for size (<= 10MB) and MIME type.
- Stored on disk in `backend/uploads/{uuid}_{safe_filename}`.
- Metadata recorded in `attachments` table with foreign key linkage to `customer`, `deal`, or `activity`.
- Protected downloads enforce entity-level RBAC.

### 5.6 Real-Time Notification Polling (FR-008)
- TanStack Query short polling (`refetchInterval: 35000`) hits `GET /api/v1/notifications/poll`.
- Returns unread count and latest alerts (due tasks, stale rotten deals).
- Automatically pauses when browser tab is inactive, resuming on focus.
