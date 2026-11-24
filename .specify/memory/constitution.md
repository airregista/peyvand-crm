<!--
Sync Impact Report:
- Version change: 1.4.0 → 1.5.0
- Modified principles:
  - Principle II (Frontend Architectural Purity & Design System Rules): Added explicit prohibition against emojis across the entire user interface and mandated standardized shadcn/ui Lucide icons (`lucide-react`); formalized on-demand installation and adoption of official shadcn/ui components (`npx shadcn@latest add <component>`) whenever new primitives are required.
  - Principle V (Agentic AI with LangGraph & Generative UI): Enforced strict zero-emoji policy for AI responses, traces, and Generative UI cards, requiring Lucide icon primitives for all visual cues and status indicators.
- Added sections: None
- Removed sections: None
- Follow-up TODOs: None
-->
# سامانه CRM پیوند (Peyvand CRM) - Project Constitution

## Core Principles

### I. Spec-Driven & Docs-First Development
All features, architectural decisions, and data models MUST be specified and planned using SpecKit (`specs/` and `docs/`) before writing implementation code. No code shall be generated without an approved specification, plan, and dependency-ordered task breakdown. Documentation serves as the single source of truth and shared memory across development sessions.

### II. Frontend Architectural Purity & Design System Rules
- **Component Reusability & Zero Raw HTML Tags (ممنوعیت مطلق تگ‌های خام و ساده)**: 
  Strictly NO duplicate UI components and strictly NO raw/plain native HTML elements (e.g., bare `<button>`, `<input>`, `<select>`, `<textarea>`, `<table>`, `<tr>`, `<td>`, `<dialog>`, etc.) across any view, form, modal, card, or widget. ALL interactive and structural primitives MUST strictly use the pre-built, accessible shadcn/ui components located in `@/components/ui/` (such as `Button`, `Input`, `Select`, `Textarea`, `Table`, `Badge`, `Card`, `Dialog`, `Sheet`, `Tabs`, `DropdownMenu`). Direct use of unstyled or bare HTML elements without shadcn/ui component encapsulation is treated as an automatic quality gate failure.
- **Zero Emojis & Mandatory Shadcn/Lucide Icons (ممنوعیت کامل استفاده از ایموجی و الزام آیکون‌های shadcn)**:
  Strictly NO emojis (e.g., 🚀, 📊, 👤, ⚠️, ❌, ✅, etc.) shall be used in any UI component, button, badge, navigation header, status tag, toast, or message. ALL visual indicators, status signals, actions, and markers MUST strictly use official shadcn/ui icons from `lucide-react` imported as React component objects (e.g., `Check`, `AlertCircle`, `Calendar`, `User`, `TrendingUp`, `Plus`, `Search`).
- **On-Demand Shadcn Component Installation (امکان و الزام نصب کامپوننت‌های رسمی shadcn)**:
  Whenever an interface requirement, new view, form control, sheet, dialog, chart, or AI Generative UI card requires a UI primitive not yet installed in `@/components/ui/`, developers and autonomous agents MUST install the official shadcn/ui component via the CLI (`npx shadcn@latest add <component>`) rather than fabricating bespoke custom or unstyled markup.
- **Zero Hardcoded Styling**: Strictly NO inline styles or hardcoded hex/arbitrary color classes (e.g., `text-[#123456]`, `bg-blue-600`). ALL styling MUST derive from semantic design tokens and CSS variables defined in `globals.css` (Tailwind config mapped to CSS variables).
- **Mandatory Typography (Vazirmatn Font)**: The entire user interface MUST strictly and exclusively use the **Vazirmatn** font family (`font-vazirmatn`, configured via `next/font/google` with full Persian glyph sets and subsets) across all layouts, dashboards, dialogs, forms, tables, and AI Generative UI widgets. Mixing with unapproved fallback sans-serif or arbitrary system fonts is strictly prohibited.
- **RTL & Persian Directionality**: Native Right-to-Left (RTL) layout support from the ground up (`dir="rtl"`), utilizing standard logical directional utility classes (`start`, `end`, `ms-`, `me-`), and clean Persian localized date/number formats (Shamsi/Jalali where appropriate).
- **Universal Multi-Device Design (Full Desktop & Mobile Parity)**: The entire application MUST deliver a complete, first-class user experience on **BOTH desktop workstations and mobile devices** (responsive across all viewports from 360px to 4K). Desktop views MUST maximize productivity with rich data density, multi-column layouts, expanded persistent sidebars, dense data tables, and multi-column Kanban pipelines. Mobile views MUST adapt gracefully without feature loss, using responsive drawer navigation (Sheet), touch-friendly tap targets (minimum 44x44px), and adaptive card/scroll presentations. Neither desktop nor mobile shall be compromised or treated as an afterthought.

### III. Backend Architecture & Strict RBAC Security
- **FastAPI Clean Architecture**: Clear separation of concerns: Routers → Services → Repositories → Schemas (Pydantic v2) → Models (SQLAlchemy 2.0 Async / asyncpg).
- **Authentication**: JWT (Access Token + Refresh Token) with secure HTTP-only cookies or Authorization Bearer header. Login via OTP stored and verified in Redis with TTL (120s) and rate-limiting.
- **Strict 3-Tier RBAC**: Endpoint authorization is enforced at the FastAPI Dependency injection level. Three strict roles:
  1. `admin`: Full system access, settings, user management, audit logs.
  2. `sales_manager`: Full CRM visibility across company, management and performance tracking of sales agents, lead/customer assignment, campaign creation, and automation configuration.
  3. `sales_agent`: Restricted visibility limited to their own assigned leads, customers, deals, and tasks. Strictly prohibited from accessing company-wide financial totals, managerial analytics, or agent performance logs.

### IV. Mandatory Asynchronous Queueing
Background operations—including SMS sending (Kavenegar/SMS.ir), Email dispatch (Pakat/SMTP), bulk campaign execution, and automation triggers—MUST be offloaded to an asynchronous background worker queue backed by Redis (e.g., ARQ or Celery). Endpoints triggering these tasks MUST respond immediately with a task receipt.

### V. Agentic AI with LangGraph & Generative UI
- **Orchestration**: The AI system MUST be built with LangChain and LangGraph to manage complex stateful CRM agent workflows (lead enrichment, task automation, query resolution, communication generation).
- **Generative UI & Component Purity**: AI responses MUST NOT be limited to raw Markdown text. Responses that return CRM data or actions MUST yield structured tool calls and stream interactive Generative UI widgets that compose shadcn/ui components (`Card`, `Table`, `Badge`, `Button`, etc. from `@/components/ui/`), strictly avoiding raw plain HTML tags.
- **Zero Emojis in AI Responses & Traces**: AI generated responses, reasoning traces, and Generative UI widgets MUST NEVER use emojis. All visual cues, status indicators, and actions within AI cards and messages MUST utilize official `lucide-react` icons (e.g. `Clock`, `CheckCircle2`, `AlertTriangle`, `TrendingUp`, `Sparkles`).

### VI. Ponytail Implementation Philosophy (Lazy Senior Dev Mode)
- **Minimal Code & Maximum Simplicity**: The best code is the code never written. Solve every requirement with the smallest, simplest, and most maintainable diff. Skip speculative abstractions, extra layers, wrappers, and config nobody asked for (YAGNI).
- **Platform & Standard Library First**: Always leverage standard library functions and native platform features first. Use existing dependencies before adding new ones; never add a package for what takes a few lines of clean code.
- **Shortest Working Solution**: Keep structures transparent and direct. Comment only the *why* that code cannot convey.
- **Non-Negotiable Boundaries**: Never cut validation at trust boundaries, error handling that prevents data loss, security, RBAC checks, or accessibility.
- **Tracked Shortcuts**: Any intentional shortcut with a known limitation MUST be documented inline as: `shortcut: <the limit>, <when to upgrade>`.

## Technology Stack & Constraints

- **Frontend**: Next.js 14+ (App Router), TypeScript, Tailwind CSS, shadcn/ui (mandatory for all UI primitives; on-demand installation via shadcn CLI; zero raw HTML tags; zero emojis), Vazirmatn Font (`next/font/google`), Lucide Icons (`lucide-react`), TanStack Query, Zustand / React Hook Form + Zod.
- **Backend**: Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (Async), Alembic.
- **Databases & In-Memory**: PostgreSQL (Primary Relational Store), Redis (OTP, Rate-Limiting, Caching, Asynchronous Queue Broker).
- **AI Stack**: LangChain, LangGraph, Generative UI streaming via shadcn/ui widgets.
- **Messaging / Gateway**: SMS Gateway (Kavenegar / SMS.ir adapter), Email Gateway (Pakat / SMTP adapter).
- **Testing & Verification**: Pytest for backend endpoints and RBAC security tests; Vitest / React Testing Library for frontend components and Generative UI widgets.

## Development Workflow & Quality Gates

1. **Specify**: Define the user stories, acceptance criteria, and edge cases in `specs/`.
2. **Clarify & Plan**: Align data model, API contracts, and architecture in `plan.md`.
3. **Task Breakdown**: Generate atomic, dependency-ordered tasks in `tasks.md`.
4. **Implementation & Strict Design System Gate**: Execute tasks incrementally, verifying database constraints, RBAC endpoint security, absolute absence of raw/plain HTML tags, zero emoji usage, standardized Lucide icon usage, and full shadcn/ui & token compliance at each step.
5. **Session Logging**: Each work session logs progress, resolved gaps, and handoffs in `docs/04-implementation-log/`.

## Governance

This Constitution supersedes all informal instructions. Any deviation from the core principles (such as bypassing RBAC, hardcoding styles, using raw plain HTML tags, using emojis instead of shadcn icons, skipping async queues, or single-platform neglect) requires explicit documentation and amendment.

**Version**: 1.5.0 | **Ratified**: 2026-11-18 | **Last Amended**: 2026-11-24
