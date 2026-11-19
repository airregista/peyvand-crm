# Data Model: Audit Remediation, System Hardening & Optimization

**Feature**: `003-audit-fixes-and-hardening`  
**Date**: 2026-11-19  
**Status**: Complete  

---

## 1. Entity Enhancements & Invariants

### 1.1 Authentication & Tokens
- **AccessTokenPayload**:
  - `sub`: `UUID` (User ID)
  - `role`: `UserRole` (`admin`, `sales_manager`, `sales_agent`)
  - `type`: Literal `"access"` (**Mandatory**)
  - `exp`: Timestamp (UTC, +60 minutes)
- **RefreshTokenPayload**:
  - `sub`: `UUID` (User ID)
  - `type`: Literal `"refresh"` (**Mandatory**)
  - `exp`: Timestamp (UTC, +7 days)
- **Invariant**: A token with `type != "access"` MUST NEVER authenticate a user in `deps.py:get_current_user`. A token with `type != "refresh"` MUST NEVER be accepted by `auth.py:refresh_access_token`.

---

### 1.2 Deal & Lead Conversion Integrity
- **Deal**:  - `id`: `UUID` (Primary Key)
  - `title`: `String(200)`
  - `pipeline_id`: `UUID` (**Foreign Key to `pipelines.id`**, Non-Nullable on active boards)
  - `stage_id`: `UUID` (**Foreign Key to `pipeline_stages.id`**, Non-Nullable on active boards)
  - `customer_id`: `UUID` (Foreign Key to `customers.id`, Non-Nullable)
  - `owner_id`: `UUID` (Foreign Key to `users.id`, Non-Nullable)
  - `value`: `Numeric(15, 2)` (Default: 0.0)
  - `currency`: `CurrencyCode` (Default: `TOMAN`)
  - `status`: `DealStatus` (`open`, `won`, `lost`)
  - `last_activity_at`: `DateTime(timezone=True)` (Default: `func.now()`)
- **Conversion Rule**: When converting a lead with `create_deal: true`:
  - System resolves the active default pipeline (`is_default == True`).
  - If no default pipeline exists, the system creates one with an initial stage (self-healing, per FR-006a); if multiple defaults exist, the deterministic one (lowest `id`) is selected.
  - `pipeline_id` is set to `default_pipeline.id`.
  - `stage_id` is set to the first stage ordered by `order_index ASC`.
  - `Deal` must be queryable via `WHERE pipeline_id = :default_id`.

---

### 1.3 Attachment Authorization & Entity Linkage
- **Attachment**:
  - `id`: `UUID` (Primary Key)
  - `file_name`: `String(255)`
  - `file_path`: `String(500)` (Storage structure: `uploads/{entity_type}/{YYYY-MM}/{uuid}_{safe_filename}`)
  - `file_size`: `Integer` (Constraint: `<= 10,485,760` bytes)
  - `mime_type`: `String(100)`
  - `entity_type`: `AttachmentEntityType` (`customer`, `deal`, `lead`)
  - `entity_id`: `UUID`
  - `uploaded_by_id`: `UUID` (Foreign Key to `users.id`)
  - `created_at`: `DateTime(timezone=True)`
- **Storage Invariant**:
  - Physical files MUST be saved under partitioned directories: `uploads/{entity_type}/{YYYY-MM}/`.
  - Non-blocking I/O via `asyncio.to_thread` MUST be used for all filesystem write and read operations.
- **Access Rule (RBAC)**:
  - If user is `admin` or `sales_manager`: Allowed.
  - If user is `sales_agent`:
    - If `entity_type == customer`: `customer.owner_id == user.id`.
    - If `entity_type == deal`: `deal.owner_id == user.id`.
    - If `entity_type == lead`: `lead.assigned_to_id == user.id`.
  - If parent entity is not found or deleted (`deleted_at IS NOT NULL`): Reject with HTTP 404.

---

### 1.4 Bulk Ingestion Batches (Customers & Leads)
- **CustomerImportBatch**:
  - `total_rows`: `Integer`
  - `imported_count`: `Integer`
  - `skipped_count`: `Integer`
  - `errors`: `List[RowError]` (row number, phone, failure reason)
- **Duplicate Policy (Option A - Skip & Report)**:
  - If a phone number from the CSV matches an existing active customer/lead in the database or appears earlier in the same CSV batch, the existing record is preserved without modification.
  - The duplicate row is skipped from insertion, counted in `skipped_count`, and added to `errors` with its row index and phone number.
- **Performance Invariant**:
  - Existing phone verification MUST execute as a single set query:
    ```sql
    SELECT phone FROM customers WHERE phone IN (:cleaned_phones) AND deleted_at IS NULL;
    ```
  - Batch insertion MUST use bulk objects in a single commit transaction.
- **Uniqueness Invariant (concurrency, per FR-007a)**:
  - A database-level unique constraint on `phone` among active records (`WHERE deleted_at IS NULL`, i.e. partial unique index) MUST back the in-memory duplicate check; a constraint violation during import is handled by the same Skip & Report policy (row counted in `skipped_count`, listed in `errors`).
  - shortcut: pre-existing duplicate rows in current deployments will block the index until cleaned; tasks.md includes a dedup cleanup step before the migration.

---

### 1.5 Pagination Contracts
- **PaginatedQuery**:
  - `page`: `int >= 1` (default: 1)
  - `page_size`: `int >= 1 and <= 100` (default: 50 for all bounded listing endpoints; out-of-range requests rejected with `422`, per FR-009a)
- **PaginatedResponse[T]**:
  - `items`: `List[T]`
  - `total`: `int`
  - `page`: `int`
  - `page_size`: `int`
  - `total_pages`: `int`
