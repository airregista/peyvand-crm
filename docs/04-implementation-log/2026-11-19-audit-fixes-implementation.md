# Session Log: 003-audit-fixes-and-hardening — Implementation

**Date**: 2026-11-19
**Scope**: Full implementation of all 34 tasks (T001–T034); T033 (quickstart E2E validation) remains open pending a running Postgres/Redis (Docker not installed on this machine).

## Completed Work

### Backend
- **Migration `0002_unique_active_phone`**: pre-dedup cleanup (lowest-id active record wins, rest soft-deleted) + partial unique indexes on `customers.phone` / `leads.phone` (`WHERE deleted_at IS NULL`) — FR-007a.
- **`app/utils/normalize.py`**: `normalize_phone()` — Persian/Arabic digits → Latin, `+98`/`0098` → `0`, canonical `09xxxxxxxxx`; self-check passes.
- **Token isolation (FR-003)**: `deps.get_current_user` rejects `type != "access"`; `auth.refresh` rejects `type != "refresh"` with Persian 401 details — SC-004.
- **Attachments (FR-004/004a/005)**: new `verify_parent_entity()` (404 missing parent / 403 cross-agent), `Content-Length` early guard (413), `asyncio.to_thread` disk writes, `uploads/{entity_type}/{YYYY-MM}/` partitioning, filename capped at 255; download endpoint re-verifies parent entity per Contracts §2.2.
- **Bulk imports (FR-007)**: customers & leads rewritten — encoding detection (UTF-8-sig → UTF-8 → cp1256), single set-based `phone IN (...)` lookups (customers, leads, companies pre-loaded), single commit, Skip & Report preserved; `IntegrityError` → controlled 409 retry notice.
- **Lead conversion (FR-006/006a)**: deals now get `pipeline_id` + `stage_id` from `get_or_create_default_pipeline()` (deterministic lowest-id default, self-heals a stage-less pipeline).
- **Timezone (FR-008)**: `ensure_utc()` helper replaces `.replace(tzinfo=utc)` misuse in `deal_service` + `notifications`.
- **Pagination (FR-009/009a)**: activities, trash, companies/all now `page`/`page_size` (default 50, `le=100` → 422 via Query validation), `PaginatedResponse` shape; Kanban board bounded to open/recent-30d deals, limit 500.
- **Async queue (FR-010, Principle IV)**: campaign launch enqueues real ARQ job (`dispatch_campaign_batch`), queue failure → revert to draft + 503 Persian notice; worker task performs real DB status transitions; AutomationEngine dispatches SMS/email via ARQ with error boundaries (print-simulations removed).

### Frontend
- **`downloadBlob()`** helper in `lib/api.ts` (Bearer + auto-401-refresh + `API_BASE_URL`); customers/leads export buttons and CSV import dialog migrated off raw `fetch`/`localStorage("token")`/hardcoded localhost (FR-001/FR-002).
- **Manual deal-create** falls back to first board stage (FR-006 parity).
- **AI Assistant Drawer** re-wired: controlled component in dashboard layout, triggered from Shell (Principle V).
- **ESLint** added (`eslint` + `eslint-config-next`); `npm run lint` → 0 errors (SC-006); `tsc --noEmit` clean.

### Infrastructure
- `backend/Dockerfile`, `frontend/Dockerfile` (multi-stage), `docker-compose.yml` expanded to the 5-tier stack (postgres, redis, backend, worker, frontend) with health checks (FR-012).

## Verification
- `pytest` (backend, full suite): **35/35 passed** — includes new SC-004 token-segregation and attachments boundary tests.
- `npm run lint`: exit 0; `npx tsc --noEmit`: exit 0.
- Not run (needs services): `alembic upgrade head`, quickstart scenarios A–F E2E, docker compose up.

## Known Limitations
- T033 open: quickstart E2E validation requires Docker/Postgres/Redis which are not installed on this workstation.
- Migration dedup keeps lowest-id and soft-deletes other active duplicates — manual data merge deferred (noted as `shortcut:` in migration).
- SMTP/SMS remain sandbox mocks inside real ARQ jobs.
