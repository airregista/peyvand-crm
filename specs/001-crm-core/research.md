# Research & Architecture Decisions: 001-crm-core (سامانه CRM پیوند | Peyvand CRM)

## 1. Gap Analysis Resolution

### 1.1 Lead vs. Customer / Deal Separation
- **The Didar Pattern**: Didar merges contacts, deals, and activities into an interconnected web without a distinct "Lead" stage.
- **Bootcamp Mandate**: The instructor explicitly requires a distinct "Lead Management" module with source, priority, status, and assignment.
- **Decision**: We create an independent `leads` table. A lead undergoes qualification:
  - When status changes to `CONVERTED`, a database transaction:
    1. Creates a `Customer` (and optionally links a `Company`).
    2. Conditionally creates a `Deal` attached to the pipeline in stage 1 (if user opts in).
    3. Updates `lead.status = 'CONVERTED'` and sets `lead.converted_customer_id = customer.id`.

### 1.2 Campaign Engine Architecture
- **Bootcamp Mandate**: Sales managers must be able to create and launch SMS or Email campaigns to customer/lead segments.
- **Decision**: `campaigns` table holds metadata, channel (`SMS`/`EMAIL`), message template, and target filter criteria.
  - When the campaign is launched, the FastAPI endpoint queries the audience IDs, creates `campaign_logs` rows in status `PENDING`, and pushes a batch job to the Redis queue.
  - Background workers execute rate-limited calls to SMS/Email providers (or mock sandbox gateways) with 3-stage exponential backoff retry and update delivery status.

### 1.3 Asynchronous Queue Technology Choice
- **Options**:
  1. *Celery + Redis*: Traditional, but heavy, complex configuration, not natively async.
  2. *ARQ (Async Redis Queue)*: Python asyncio native, ultralight, runs in the same async event loop as FastAPI, perfect fit for high-performance FastAPI projects.
  3. *SAQ (Simple Async Queue)*: Similar to ARQ with built-in web dashboard.
- **Decision**: **ARQ**. It operates natively with `asyncio` and `redis-py` (async), requires zero heavy dependencies, and handles retries, job timeouts, and cron-like scheduled tasks with ease.

---

## 2. Real-Time & Communication Decisions

### 2.1 In-App Notifications: Short Polling vs. WebSockets (FR-008)
- **Options**:
  1. *WebSockets*: Persistent bidirectional connection. Requires connection state management, reconnection logic, ping/pong heartbeats, and Redis pub/sub broker scaling.
  2. *Server-Sent Events (SSE)*: Unidirectional stream, but still holds persistent HTTP connections.
  3. *TanStack Query Short Polling (30-45s)*: Simple, resilient, stateless REST requests with automatic exponential backoff on window blur and tab focus refetching.
- **Decision**: **TanStack Query Short Polling (30-45s)**. Aligns strictly with the Ponytail/YAGNI philosophy. For CRM notifications (due task reminders, stale deals, campaign completions), 30-45 second intervals provide excellent real-time user perception without the overhead, fragility, and complex infrastructure of WebSockets.

### 2.2 File Attachments & Storage Strategy (FR-020)
- **Options**:
  1. *Cloud Object Storage (S3 / MinIO)*: Requires dedicated cloud bucket, credentials, or running MinIO container.
  2. *Local Server Disk Storage (`backend/uploads/`)*: Simple file persistence on local filesystem using UUID-hashed filenames, MIME validation, and database records.
- **Decision**: **Local Disk Storage (`backend/uploads/`)**. Stores files locally with strict 10MB limits, magic MIME-type validation, and unique hashed names. An `Attachment` table links files to Customers, Deals, and Activities with RBAC-protected streaming download endpoints.

---

## 3. Data Integrity & Query Architecture

### 3.1 Standardized Offset Pagination (FR-021)
- **Options**:
  1. *Cursor-based Pagination*: Good for infinite scroll feeds, but awkward for jumping to specific pages in enterprise data tables.
  2. *Offset-based Pagination*: Direct page numbers, items-per-page selector (10, 20, 50), and total count metrics.
- **Decision**: **Offset Pagination with `PaginatedResponse[T]`**. Enterprise CRM users frequently jump across pages and sort columns. Responses wrap data in `{ items: [...], total: int, page: int, page_size: int, total_pages: int }`.

### 3.2 Granular Field-Level HTTP PATCH Concurrency (FR-022)
- **Options**:
  1. *Full PUT Overwrites*: High risk of overwriting concurrent changes made by other agents or automation workers.
  2. *Distributed Locking / Optimistic Locking (version column)*: Complex version incrementing and conflict dialogs.
  3. *Field-Level Partial PATCH (`exclude_unset=True`)*: Only supplied fields in request payload are updated in PostgreSQL.
- **Decision**: **Field-Level Partial PATCH**. Using Pydantic v2 `model_dump(exclude_unset=True)`, updates mutate only touched columns, preventing accidental overwrites while logging discrete changes in the activity timeline.

### 3.3 Soft Deletion & Indefinite Trash Retention (FR-016)
- **Decision**: Non-destructive `deleted_at` timestamp. Records in trash are hidden from standard queries (`WHERE deleted_at IS NULL`) and kept indefinitely until manually purged or restored by an Admin or Sales Manager.

---

## 4. UI/UX & Generative AI Protocol

### 4.1 Generative UI Protocol (LangGraph + Next.js)
1. User sends message via floating Sheet drawer: `"Show me high priority leads from this week"`.
2. LangGraph agent evaluates intent, calls CRM query tool, and formats structured widget response:
   ```json
   {
     "type": "generative_widget",
     "widget": "LeadListCard",
     "props": {
       "leads": [...],
       "actions": ["assign", "convert", "call"]
     },
     "summary": "Here are 4 high-priority leads needing your attention."
   }
   ```
3. Next.js chat renderer dynamically instantiates `<GenerativeLeadListCard {...props} />` built with shadcn/ui components and global CSS tokens.
4. Mutating actions (e.g., SMS dispatch) require explicit user click on the widget ("Human-in-the-Loop").

### 4.2 Visual Design System & Tokens
- **Reference Blueprint**: `template/peyvand_crm.tsx`
- **Brand Accent**: Electric Lime (`hsl(82 72% 52%)`).
- **Typography**: Strictly **Vazirmatn** (`font-vazirmatn`) via `next/font/google`.
- **Geometry**: `rounded-2xl` for cards/inputs, `rounded-3xl` for main panels, `rounded-full` for badges/pills.
- **Navigation**: Unified `/customers` route with tabs for individuals and companies; floating AI assistant Sheet drawer.
- **Mobile Kanban**: Touch-optimized dual mode (long-press drag to avoid scroll conflict + card quick-action buttons/menus).
