# Research: Code Review Remediation (Fault Isolation, CSV Linkage, Bounded Streaming)

**Feature**: `005-remediate-review-findings`
**Status**: Resolved
**Date**: 2026-11-20

---

## 1. Lead Creation Automation Fault Isolation

### Decision
Wrap downstream automation event emission in `lead_service.py:create_lead` in a dedicated `try...except Exception` block with structured error logging (`logger.exception(...)`), committing the primary lead record before automation dispatch.

### Rationale
- Lead capture is mission-critical. If an automation rule fails (e.g. invalid SMS template, Redis connection blip, or syntax error), the customer lead must NOT be rolled back or lost.
- Logging the error allows administrators to inspect and replay automation events without disrupting incoming leads.

---

## 2. Customer CSV Import Company Linkage

### Decision
In `shared_importer.py` / `customer_service.py:import_customers_csv`, identify all unique company names in the CSV batch, query/create missing `Company` records in bulk, build an in-memory lookup map (`company_name -> company_id`), and assign `customer.company_id` to each imported customer row before committing.

### Rationale
- Prevents customer records from being imported as orphans when the CSV specifies a new company.
- Bulk lookup/creation ensures high import speed without N+1 query bottlenecks.

---

## 3. Streaming Upload Size Cap (5 MB)

### Decision
Read incoming CSV and attachment file uploads in 64KB chunks (`await file.read(65536)`), keeping a running byte counter. If accumulated bytes exceed `MAX_IMPORT_BYTES = 5 * 1024 * 1024` (5,242,880 bytes), immediately abort and raise `HTTPException(status_code=413, detail="حجم فایل ارسالی بیش از ۵ مگابایت است")`.

### Rationale
- Prevents memory exhaustion attacks where multi-gigabyte files are uploaded to exhaust server RAM.
- Terminates network transfer at the exact threshold without materializing the remaining payload.

---

## 4. Deal KPI Cache Invalidation

### Decision
In `deal_service.py` on any status change (`status` updated to `won`, `lost`, or `open`), invoke `await redis_client.delete_pattern("kpi:reporting:*")` or invalidate the manager KPI cache key.

### Rationale
- Guarantees immediate synchronization between the Kanban board outcome changes and managerial reporting dashboards.
