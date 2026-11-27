<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="logo/logo-light.svg" />
    <img alt="Peyvand CRM Logo" src="logo/logo-light.svg" width="112" height="112" />
  </picture>

  <h1>Peyvand CRM (سامانه مدیریت ارتباط با مشتریان پیوند)</h1>

  <p>
    <strong>A production-grade, full-stack Persian (RTL) Sales CRM</strong> built with
    <strong>Next.js 16</strong>, <strong>FastAPI</strong>, <strong>PostgreSQL 16</strong>,
    <strong>Redis 7</strong>, <strong>ARQ</strong>, and an autonomous <strong>LangGraph AI Copilot</strong>.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/FastAPI-0.111%2B-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/PostgreSQL-16-316192?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 16" />
    <img src="https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis 7" />
    <img src="https://img.shields.io/badge/LangGraph-AI%20Copilot-1C3C3C?style=flat-square" alt="LangGraph AI" />
    <img src="https://img.shields.io/badge/License-MIT-C4F91A?style=flat-square" alt="MIT License" />
  </p>

  <p>
    <a href="#-features">Features</a> •
    <a href="#-visual-tour">Visual Tour</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-quick-start">Quick Start</a> •
    <a href="#-api-overview">API</a> •
    <a href="#-testing--quality-gates">Testing</a>
  </p>
</div>

---

## ✨ Overview

**Peyvand CRM** is an end-to-end, RTL-first Customer Relationship Management platform tailored for Persian-speaking sales teams. It combines core CRM workflows—leads, contacts, companies, Kanban deal pipelines, and a native Shamsi (Jalali) calendar—with asynchronous SMS/Email campaigns, an event-driven automation engine, real-time SSE analytics, strict 3-tier RBAC, and a Human-in-the-Loop (HITL) LangGraph AI assistant with Generative UI widgets.

---

## 🚀 Features

### 🔐 Security & Role-Based Access Control (RBAC)
- **Passwordless OTP Authentication:** Iranian mobile validation, 5-digit OTP codes stored in Redis (`120s` TTL) with rate limiting and failed-attempt tracking.
- **Hardened Session Management:** HS256 JWT access & refresh tokens delivered via `HttpOnly` cookies, backed by a Redis `JTI` denylist on logout.
- **CSRF & Request Tracing:** Custom `csrf_cookie_guard` middleware blocking cross-origin simple-content-type form posts, plus `X-Request-ID` correlation headers.
- **3-Tier RBAC:** Strict role isolation across `admin`, `sales_manager`, and `sales_agent`, enforced at both API endpoints and AI tool bindings.

### 📊 Core CRM & Sales Pipeline
- **Lead Management:** Lead capture, priority/source tracking, deduplication, rejection with reason, and one-click conversion to customer + deal.
- **Customers & Companies:** B2B/B2C directory, interaction timeline, file attachments (IDOR-protected), and bulk CSV import/export (`O(1)` streaming with UTF-8 BOM & formula-injection sanitization).
- **Kanban Sales Pipeline:** Multi-stage deal board with win probabilities, stale/rotten deal detection, drag-and-drop stage transitions, and optimistic UI updates.
- **Shamsi (Jalali) Calendar & Tasks:** Native Persian calendar (`jdatetime` backend + custom Shamsi date picker) for scheduling calls, meetings, follow-ups, and tasks.
- **Soft Delete & Recycle Bin:** Recoverable deletion across leads, customers, companies, and deals with conflict-safe restoration.

### ⚡ Automation, Campaigns & Async Workers
- **ARQ Background Queue:** Redis-backed async worker (`max_jobs=10`, `job_timeout=300s`) handling SMS, Email, campaign batches, and delayed automation actions.
- **SMS & Email Gateways:** Built-in integrations for **Kavenegar** (`VerifyLookup`), **SMS.ir** (`SendVerify`), **Pakat**, and **SMTP**, with automatic console-log sandbox fallback in development.
- **Visual Automation Builder:** Event-driven `Trigger → Condition (AND/OR) → Action` rules with a 3-layer infinite-loop guard and execution audit logs (`automation_logs`).

### 🤖 Autonomous AI Copilot & Analytics
- **LangGraph ReAct Agent:** Multi-step reasoning assistant supporting **Google Gemini** and **OpenAI** adapters, plus an offline keyword-matcher fallback when no API key is configured.
- **Generative UI & HITL Staging:** Renders interactive deal pipelines, lead lists, KPI cards, and staged action cards (`TASK_ACTION_CARD`, `DEAL_ACTION_CARD`) that require explicit user confirmation before mutating data.
- **Real-Time Reporting:** Role-tailored dashboards, monthly user quotas, Server-Sent Events (SSE) reporting streams, and Recharts/shadcn analytics with PNG/SVG/CSV export.

---

## 📸 Visual Tour

<details open>
<summary><strong>Authentication, Dashboards (Light &amp; Dark), and Core Modules</strong></summary>

| Passwordless OTP Login | Admin Dashboard (Light Mode) |
| :---: | :---: |
| <img src="docs/assets/screenshots/01-login-otp.png" alt="OTP Login Page" width="100%" /> | <img src="docs/assets/screenshots/02-dashboard-light.png" alt="Admin Dashboard Light" width="100%" /> |

| Admin Dashboard (Dark Mode) | Lead Management &amp; Conversion |
| :---: | :---: |
| <img src="docs/assets/screenshots/03-dashboard-dark.png" alt="Admin Dashboard Dark" width="100%" /> | <img src="docs/assets/screenshots/04-leads-management.png" alt="Leads Management" width="100%" /> |

| Kanban Sales Pipeline | Shamsi (Jalali) Calendar |
| :---: | :---: |
| <img src="docs/assets/screenshots/05-sales-pipeline-kanban.png" alt="Kanban Pipeline" width="100%" /> | <img src="docs/assets/screenshots/06-shamsi-calendar.png" alt="Shamsi Calendar" width="100%" /> |

| Automation Builder | Reporting &amp; Analytics |
| :---: | :---: |
| <img src="docs/assets/screenshots/07-automation-builder.png" alt="Automation Builder" width="100%" /> | <img src="docs/assets/screenshots/08-reporting-analytics.png" alt="Reporting & Analytics" width="100%" /> |

</details>

### 🤖 LangGraph AI Copilot (Generative UI)

<div align="center">
  <img src="docs/assets/screenshots/09-ai-assistant-genui.png" alt="LangGraph AI Assistant Drawer with Generative UI" width="85%" />
</div>

---

## 🏗 Architecture

### System & Backend Architecture

<div align="center">
  <img src="docs/assets/diagrams/backend-architecture.svg" alt="Peyvand CRM System and Backend Architecture" width="100%" />
</div>

### Authentication Security & Async Automation Pipeline

<div align="center">
  <img src="docs/assets/diagrams/auth-async-flow.svg" alt="Peyvand CRM Auth Security and Async Pipeline" width="100%" />
</div>

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS 3, shadcn/ui (Radix Primitives), TanStack Query v5, Recharts 3, Lucide Icons |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 (Async + `asyncpg`), Alembic (`0001`–`0008`), `jdatetime`, `pyjwt` |
| **Database & Cache** | PostgreSQL 16, Redis 7 |
| **Background Queue** | ARQ (async Redis queue worker) |
| **AI Stack** | LangGraph, LangChain Core, `langchain-google-genai`, `langchain-openai` |
| **Testing & QA** | Pytest, Vitest, Testing Library, ESLint 9, TypeScript `tsc --noEmit` |
| **Infrastructure** | Docker, Docker Compose |

---

## 📁 Project Structure

```text
peyvand-crm/
├── backend/
│   ├── alembic/                 # Database migrations (0001_initial_schema .. 0008_automation_logs)
│   ├── app/
│   │   ├── ai/                  # LangGraph ReAct graph, state, RBAC tool registry & tools
│   │   ├── api/                 # 13 FastAPI v1 routers (auth, leads, customers, deals, etc.)
│   │   ├── core/                # Config, async DB session, Redis, ARQ pool, JWT & denylist
│   │   ├── models/              # SQLAlchemy ORM models
│   │   ├── schemas/             # Pydantic request/response schemas
│   │   ├── services/            # Business logic, CSV streaming, SMS/Email providers
│   │   ├── utils/               # Normalization & CSV formula sanitization
│   │   ├── workers/             # ARQ worker settings & background tasks
│   │   ├── initial_data.py      # Demo data & seeded RBAC users
│   │   └── main.py              # FastAPI app, lifespan, CORS, CSRF guard, exception handlers
│   ├── tests/                   # Backend unit & integration test suite
│   ├── entrypoint.sh            # Auto-runs Alembic migrations before starting Uvicorn
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                 # Next.js App Router ((auth)/login, (dashboard)/*)
│   │   ├── components/          # UI primitives, charts, Kanban, Shamsi calendar, Generative UI
│   │   ├── hooks/               # SSE reporting stream hook
│   │   └── lib/                 # API client, auth context, formatters, validations
│   └── package.json
├── docs/                        # Analysis, design specs, implementation logs & README assets
├── logo/                        # Brand SVG marks (light, dark, horizontal, adaptive, favicon)
├── scripts/                     # Cross-platform backend test runner (test-backend.cjs)
├── docker-compose.yml           # postgres, redis, backend, worker, frontend
├── .env.example                 # Environment variable template
└── package.json                 # Root verification scripts (npm run verify)
```

---

## ⚡ Quick Start

### Option 1: Docker Compose (Recommended)

1. **Clone the repository and configure environment variables:**
   ```bash
   git clone https://github.com/<your-username>/peyvand-crm.git
   cd peyvand-crm
   cp .env.example .env
   ```

2. **Install frontend dependencies on the host** *(required by `docker-compose.yml` build context `host-node-modules`)*:
   ```bash
   npm ci --prefix frontend
   ```

3. **Start all services:**
   ```bash
   docker compose up -d --build
   ```
   - `backend/entrypoint.sh` automatically runs `alembic upgrade head` and seeds demo data (`SEED_ON_START=true`) before booting FastAPI.
   - `worker` waits for `backend` to become healthy before launching the ARQ worker.

4. **Access the application:**
   - **Frontend:** http://localhost:3000
   - **Backend API & Swagger Docs:** http://localhost:8000/docs
   - **Health Check:** http://localhost:8000/health

---

### Option 2: Local Development

1. **Start PostgreSQL 16 and Redis 7:**
   ```bash
   docker compose up -d postgres redis
   ```

2. **Set up the Python backend (Python 3.12):**
   ```bash
   cd backend
   pip install -r requirements.txt -r requirements-dev.txt
   alembic upgrade head
   python -m app.initial_data
   uvicorn app.main:app --reload --port 8000
   ```

3. **Start the ARQ background worker** *(in a separate terminal from `backend/`)*:
   ```bash
   python -m arq app.workers.worker.WorkerSettings
   ```

4. **Start the Next.js frontend** *(in a separate terminal)*:
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

---

### 🔑 Demo Accounts (Development Only)

When `initial_data.py` runs in `development` mode, three role-based users are seeded. If `DEV_OTP_BYPASS=true` is set in `.env` (strictly blocked at boot in `production`), you can log in using OTP code **`12345`**:

| Role | Phone | Name |
| :--- | :--- | :--- |
| **Admin** (`admin`) | `09121234567` | مدیر ارشد پیوند |
| **Sales Manager** (`sales_manager`) | `09129876543` | سارا احمدی |
| **Sales Agent** (`sales_agent`) | `09121111111` | امیرحسین رضایی |

---

## ⚙️ Environment Variables

See [`.env.example`](.env.example) for the full template. Key variables:

| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `ENVIRONMENT` | `development` or `production` (enforces strict security boot guards) | `development` |
| `SECRET_KEY` | JWT signing key (min 32 chars; default dev key refused in production) | — |
| `DATABASE_URL` | Async PostgreSQL connection string (`postgresql+asyncpg://...`) | `postgresql+asyncpg://crm_user:crm_pass@localhost:5432/crm_db` |
| `REDIS_URL` | Redis connection string for OTP, JWT denylist, and ARQ | `redis://localhost:6379/0` |
| `KAVENEGAR_API_KEY` / `SMS_IR_API_KEY` | Optional SMS gateway credentials (empty = console sandbox mode) | `""` |
| `PAKAT_API_KEY` / `SMTP_HOST` | Optional email gateway credentials | `""` |
| `LLM_PROVIDER` | Optional `gemini` or `openai` (empty = offline fallback mode) | `""` |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional LLM API keys for the LangGraph AI Copilot | `""` |
| `NEXT_PUBLIC_API_URL` | Build-time frontend API base URL | `http://localhost:8000/api/v1` |
| `COOKIE_SECURE` | Must be `true` in production for `HttpOnly` auth cookies | `false` |
| `DEV_OTP_BYPASS` | Enables fixed `12345` OTP for seeded phones (refused in production) | `false` |

---

## 🔌 API Overview

All domain endpoints are mounted under `/api/v1` (interactive OpenAPI documentation available at `/docs`):

| Router | Prefix / Scope | Highlights |
| :--- | :--- | :--- |
| `auth` | `/api/v1/auth` | OTP request/verify, JWT refresh, secure logout, user management |
| `leads` | `/api/v1/leads` | CRUD, status/priority filtering, lead-to-customer conversion, CSV import/export |
| `customers` | `/api/v1/customers` | Customers & companies CRUD, timeline notes, CSV import/export |
| `deals` | `/api/v1/deals` | Pipelines, stages, Kanban drag-and-drop updates, stale deal tracking |
| `activities` | `/api/v1/activities` | Calls, meetings, tasks, Shamsi calendar queries |
| `campaigns` | `/api/v1/campaigns` | SMS & Email campaigns dispatched asynchronously via ARQ |
| `automations` | `/api/v1/automations` | Trigger/condition/action rules, toggle, execution logs |
| `reporting` | `/api/v1/reporting` | KPIs, funnel/trend analytics, SSE live stream, CSV export |
| `ai_agent` | `/api/v1/ai` | LangGraph ReAct chat, session history, staged HITL actions |
| `notifications` | `/api/v1/notifications` | In-app notification feed & read state |
| `attachments` | `/api/v1/attachments` | RBAC-checked file upload & download |
| `trash` | `/api/v1/trash` | Soft-deleted record listing, restore, and permanent purge |
| `system_settings` | `/api/v1/settings` | Company-wide quotas and platform configuration |

---

## 🧪 Testing & Quality Gates

The root `package.json` provides unified verification commands across both backend and frontend:

```bash
# Run all verification gates (backend pytest + frontend vitest + typecheck + lint)
npm run verify

# Backend tests only (auto-discovers virtualenv / Conda env via scripts/test-backend.cjs)
npm run test:backend

# Frontend checks only
cd frontend
npm run typecheck
npm run lint
npm run test
```

---

## 📄 License

This project is licensed under the **MIT License**.
