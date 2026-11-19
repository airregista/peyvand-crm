# Phase 0: Technical Research & Architectural Decisions

**Feature**: `002-system-hardening-and-completion` (سامانه CRM پیوند | Peyvand CRM)  
**Spec**: [`specs/002-system-hardening-and-completion/spec.md`](spec.md)  
**Constitution**: [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md)  

---

## 1. Technical Decisions & Trade-off Analysis

### Research 1: CSV Export Crash Resolution (Lead Status & Customer Owner Relationship)

- **Problem**: 
  1. [`backend/app/api/leads.py:54`](file:///e:/AI%20bootcamp/PR/6/backend/app/api/leads.py#L54) maps `LeadStatus.UNQUALIFIED`, but `LeadStatus` enum in [`backend/app/models/lead.py`](file:///e:/AI%20bootcamp/PR/6/backend/app/models/lead.py) only has `NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, and `LOST`. Accessing the non-existent attribute raises `AttributeError` on every `/leads/export` call.
  2. [`backend/app/api/customers.py:42,53`](file:///e:/AI%20bootcamp/PR/6/backend/app/api/customers.py#L42-L53) calls `selectinload(Customer.owner)` and reads `c.owner.full_name`, but the `Customer` model has `owner_id: Mapped[uuid.UUID]` without an explicit `owner: Mapped["User"] = relationship("User")`. This throws an unhandled SQLAlchemy `ArgumentError`.
- **Decision**:
  1. Update `status_labels` in `leads.py` to map `LeadStatus.LOST: "سوخته / ناموفق"`.
  2. Add `owner: Mapped["User"] = relationship("User", foreign_keys=[owner_id])` to `Customer` in `backend/app/models/customer.py`.
- **Rationale**: Minimal, surgically precise diff following Ponytail Principle VI. Fixes the root cause without altering database schemas or public API contracts.
- **Alternatives Considered**: 
  - *Add UNQUALIFIED to LeadStatus enum*: Rejected because `LOST` is already used in existing seed data, filters, and UI components; adding an unused enum value would cause data model drift.
  - *Query User table independently in export*: Rejected because a clean SQLAlchemy relationship enables eager loading (`selectinload`) and avoids an N+1 query.

---

### Research 2: File Attachment Security (IDOR Authorization & Path Traversal)

- **Problem**:
  1. [`backend/app/api/attachments.py:66-106`](file:///e:/AI%20bootcamp/PR/6/backend/app/api/attachments.py#L66-L106) provides `GET /{id}/download` and `DELETE /{id}` with `current_user: User = Depends(get_current_user)`, but does NOT check if `current_user` has permission to view or delete the record. Any agent can access or delete any file in the system by guessing/passing its UUID (BOLA / IDOR).
  2. [`backend/app/api/attachments.py:38`](file:///e:/AI%20bootcamp/PR/6/backend/app/api/attachments.py#L38) writes to `UPLOAD_ROOT / f"{file_uuid}_{file.filename}"` without stripping directory traversal tokens or path delimiters (`../`, `..\`).
- **Decision**:
  1. Implement ownership authorization: In `download_attachment` and `delete_attachment`, call `check_record_access(current_user, attachment.uploaded_by_id)`. If the current user is a `sales_agent` and not the uploader, check if they own the parent entity (Customer, Deal, or Lead); otherwise raise `403 Forbidden`.
  2. Sanitize filename: Extract `safe_name = Path(file.filename or "file").name` and strip any path separator or null byte.
  3. Ensure upload root path is anchor-safe: Use `Path(__file__).resolve().parent.parent.parent / "uploads"` so backend works whether executed from repo root or `backend/` directory.
- **Rationale**: Directly resolves OWASP Top 10 vulnerabilities (A01: Broken Access Control, A03: Injection/Path Traversal) while honoring Constitution Principle III (Strict 3-Tier RBAC).
- **Alternatives Considered**:
  - *Admin-only attachments*: Rejected because sales agents must upload customer proposals and deal notes as part of daily work.

---

### Research 3: Organizational Entity Lifecycle & Alembic Model Discovery

- **Problem**:
  1. In [`backend/app/models/customer.py:49`](file:///e:/AI%20bootcamp/PR/6/backend/app/models/customer.py#L49), `Company.customers` defines `cascade="all, delete-orphan"`, whereas `Customer.company_id` is nullable with `ondelete="SET NULL"`. When a company is deleted via SQLAlchemy session, SQLAlchemy deletes all customer contacts!
  2. [`backend/app/models/__init__.py:1-3`](file:///e:/AI%20bootcamp/PR/6/backend/app/models/__init__.py#L1-L3) only exports `User` and `UserRole`. `alembic/env.py` does `import app.models`, so `Base.metadata` only registers the `users` table, causing Alembic autogenerate to miss all other 11 models.
- **Decision**:
  1. Change `Company.customers` relationship cascade to `cascade="save-update, merge"` and remove `delete-orphan`.
  2. Update `backend/app/models/__init__.py` to import and export all models (`User`, `Customer`, `Company`, `CustomerTimeline`, `Lead`, `Deal`, `Pipeline`, `PipelineStage`, `Activity`, `Attachment`, `Campaign`, `CampaignLog`, `AutomationRule`).
  3. Generate baseline Alembic initial migration (`0001_initial_schema.py`).
- **Rationale**: Prevents catastrophic customer data loss when an enterprise organization account is closed, and establishes a single reproducible database migration baseline for CI/CD and production deploys.

---

### Research 4: Query Optimization (Leaderboard, Round-Robin, and Customer List)

- **Problem**:
  1. [`backend/app/services/reporting_service.py:87-139`](file:///e:/AI%20bootcamp/PR/6/backend/app/services/reporting_service.py#L87-L139) iterates over each active sales agent and issues 4 independent SQL queries per agent (Won Revenue, Won Count, Lost Count, Completed Activities). For 50 agents, this generates 200 SQL queries per page load.
  2. [`backend/app/services/lead_service.py:42-53`](file:///e:/AI%20bootcamp/PR/6/backend/app/services/lead_service.py#L42-L53) queries active leads count per agent in a sequential loop.
  3. [`backend/app/services/customer_service.py:42`](file:///e:/AI%20bootcamp/PR/6/backend/app/services/customer_service.py#L42) loads all `interactions` (customer timelines) on every paginated customer list query, bloating memory.
- **Decision**:
  1. In `reporting_service.py`, execute two aggregated queries with `GROUP BY`:
     - Aggregated deal metrics by `owner_id`: `SELECT owner_id, status, count(id), sum(value) FROM deals WHERE deleted_at IS NULL GROUP BY owner_id, status`
     - Aggregated activities by `assigned_to_id`: `SELECT assigned_to_id, count(id) FROM activities WHERE is_done = TRUE AND deleted_at IS NULL GROUP BY assigned_to_id`
     - Map in Python memory into agent response structures. Total queries reduced from $4N + 1$ to exactly $3$ queries.
  2. In `lead_service.py`, query `SELECT assigned_to_id, count(id) FROM leads WHERE status != 'converted' AND deleted_at IS NULL GROUP BY assigned_to_id` in a single query.
  3. In `customer_service.py:list_customers`, remove `selectinload(Customer.interactions)`. Keep `interactions` exclusively on `get_customer_by_id`.
- **Rationale**: Eliminates severe N+1 latency spikes; enables sub-second reporting for large sales teams.

---

### Research 5: Bounded Notification Short Poller Query

- **Problem**:
  [`backend/app/api/notifications.py:57-80`](file:///e:/AI%20bootcamp/PR/6/backend/app/api/notifications.py#L57-L80) fetches ALL open deals in the company (`select(Deal).where(Deal.status == DealStatus.OPEN)`) and iterates over them in Python to compute rotten days. Because every connected frontend client polls every 35s, this causes continuous table scans and massive memory churn.
- **Decision**:
  Perform the rotten deal filter directly in SQL by joining `PipelineStage`:
  ```python
  rotten_query = (
      select(Deal)
      .join(PipelineStage, Deal.stage_id == PipelineStage.id)
      .where(
          Deal.status == DealStatus.OPEN,
          Deal.deleted_at.is_(None),
          Deal.last_activity_at <= func.now() - (PipelineStage.rotten_days * func.cast('1 day', INTERVAL))
      )
  )
  if current_user.role == UserRole.SALES_AGENT:
      rotten_query = rotten_query.where(Deal.owner_id == current_user.id)
  rotten_query = rotten_query.order_by(Deal.last_activity_at.asc()).limit(5)
  ```
- **Rationale**: Query cost becomes $O(1)$ with index on `(status, last_activity_at)`, returning at most 5 records in under 5ms without loading thousands of ORM instances.

---

### Research 6: Next.js Layout Architecture & Auth Session Continuity

- **Problem**:
  1. All 9 dashboard pages in `frontend/src/app/(dashboard)/` manually import and wrap `<Shell user={user} onLogout={logout}>`. Navigating between `/leads` and `/pipeline` unmounts and remounts the sidebar, theme toggle, and notification poller.
  2. No Next.js App Router layout exists for `(dashboard)`.
  3. No route protection: Unauthenticated visitors render pages for a fraction of a second while queries trigger 401s in triplicate.
  4. Backend generates a `refresh_token` in `POST /auth/otp/verify`, and frontend stores it, but there is no `POST /auth/refresh` endpoint and no automatic fetch interceptor.
- **Decision**:
  1. Create `frontend/src/app/(dashboard)/layout.tsx`:
     - Wraps children in `<Shell user={user} onLogout={logout}>`.
     - Checks `isLoading` and `isAuthenticated` from `useAuth()`. If loading, renders a clean Persian skeleton loader; if unauthenticated, redirects to `/login` immediately.
  2. Remove redundant `<Shell>` wrappers from all 9 dashboard pages.
  3. Implement `POST /api/v1/auth/refresh` on the backend:
     - Accepts `{ refresh_token: str }`.
     - Validates token with `decode_token`, verifies user is active, and issues a fresh 60-minute access token.
  4. In `frontend/src/lib/api.ts`:
     - If response status is 401, check for stored `refresh_token`.
     - Attempt silent token refresh. If refresh succeeds, retry the original request; if refresh fails or no refresh token is present, clear tokens and redirect to `/login`.
- **Rationale**: Adheres to Next.js App Router conventions (Constitution Principle II), prevents layout shift, and eliminates unexpected mid-task logouts.

---

### Research 7: Automation Engine Trigger Hooks & Calendar Jalali Experience

- **Problem**:
  1. [`backend/app/services/automation_service.py`](file:///e:/AI%20bootcamp/PR/6/backend/app/services/automation_service.py) has an `AutomationEngine` with conditions and 3-depth recursion limiter, but no routers call `execute_event`.
  2. Calendar page displays a flat card list without monthly or weekly calendar grid representation.
- **Decision**:
  1. Emit automation events in:
     - `POST /leads` -> `execute_event("on_lead_created", lead_data)`
     - `PATCH /deals/{id}/stage` -> `execute_event("on_deal_stage_changed", deal_data)`
     - `POST /deals` -> `execute_event("on_deal_created", deal_data)`
  2. In `frontend/src/app/(dashboard)/calendar/page.tsx`:
     - Implement a monthly/weekly grid view with day cells showing count of tasks/calls/meetings.
     - Use native `Intl.DateTimeFormat("fa-IR")` to render Jalali month name and day numbers without adding heavyweight external dependencies.
- **Rationale**: Connects dormant business capabilities and provides the promised executive calendar experience.
