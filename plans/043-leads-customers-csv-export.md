# Plan 043: Leads and Customers CSV/Excel Export Endpoints (DIR-02)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- backend/app/api/leads.py backend/app/api/customers.py frontend/src/app/(dashboard)/leads/page.tsx frontend/src/app/(dashboard)/customers/page.tsx`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

The platform currently supports CSV import for leads and customers (`backend/app/services/csv_import.py`) and CSV export for reporting metrics (`backend/app/api/reporting.py:108`), but sales teams cannot export their leads or customer directory. This is a noticeable surface asymmetry that forces sales managers to manually transcribe or screenshot contact records. Adding filtered, streaming CSV export endpoints with UTF-8 BOM allows one-click export into Microsoft Excel and Google Sheets with 100% Persian typography support.

## Current state

- `backend/app/api/leads.py`:
  Supports `GET /leads` (paginated list), but lacks an export endpoint.
- `backend/app/api/customers.py`:
  Supports `GET /customers` (paginated list), but lacks an export endpoint.
- `frontend/src/app/(dashboard)/leads/page.tsx` and `frontend/src/app/(dashboard)/customers/page.tsx`:
  Contains action bars with "+ سرنخ جدید" and "ایمپورت CSV", but no export button.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Backend lead tests | `cd backend && python -m pytest tests/test_leads.py -v` | all pass |
| Backend customer tests | `cd backend && python -m pytest tests/test_customers.py -v` | all pass |
| Frontend Typecheck | `cd frontend && npm run typecheck` | exit 0 |

## Scope

**In scope**:
- `backend/app/api/leads.py`
- `backend/app/api/customers.py`
- `backend/app/services/export_service.py` (new)
- `frontend/src/app/(dashboard)/leads/page.tsx`
- `frontend/src/app/(dashboard)/customers/page.tsx`
- `backend/tests/test_leads.py`
- `backend/tests/test_customers.py`

**Out of scope**:
- PDF generation or custom print layouts.

## Git workflow

- Branch: `advisor/043-leads-customers-export`
- Commit message: `feat(export): add streaming csv export for leads and customers with excel bom`

## Steps

### Step 1: Implement streaming CSV export helper in `export_service.py`
Create `backend/app/services/export_service.py`:
```python
import io
import csv
from typing import AsyncGenerator, Iterable, List

def generate_csv_stream(headers: List[str], rows: Iterable[List[str]]) -> AsyncGenerator[str, None]:
    # Yield UTF-8 BOM so Persian characters display correctly in Microsoft Excel
    yield "\ufeff"
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(headers)
    yield out.getvalue()
    out.seek(0)
    out.truncate(0)

    for row in rows:
        # Sanitize formulas against CSV injection (Plan 011 rule)
        clean_row = [
            f"'{cell}" if isinstance(cell, str) and cell.startswith(("=", "+", "-", "@")) else cell
            for cell in row
        ]
        writer.writerow(clean_row)
        yield out.getvalue()
        out.seek(0)
        out.truncate(0)
```

**Verify**: Test formula escaping and BOM output in a small test.

### Step 2: Add `GET /api/v1/leads/export` and `GET /api/v1/customers/export`
1. In `backend/app/api/leads.py`:
   Add `GET /export` endpoint with same filter parameters as list (`status`, `priority`, `assigned_to_id`, `search`). Stream `StreamingResponse(generate_csv_stream(...), media_type="text/csv")` with `Content-Disposition: attachment; filename="leads.csv"`.
2. In `backend/app/api/customers.py`:
   Add `GET /export` endpoint with filters (`status`, `owner_id`, `search`). Stream with filename `"customers.csv"`.

**Verify**: `cd backend && python -m pytest tests/test_leads.py tests/test_customers.py -k "test_export" -v` → passes.

### Step 3: Add export button in frontend pages
1. In `frontend/src/app/(dashboard)/leads/page.tsx`:
   Add button in the top action bar:
   ```tsx
   <Button
     variant="outline"
     onClick={() => window.open(`/api/v1/leads/export?${buildFilterQuery()}`, "_blank")}
   >
     <Download className="h-4 w-4 ml-1.5" />
     خروجی اکسل
   </Button>
   ```
2. In `frontend/src/app/(dashboard)/customers/page.tsx`:
   Add similar button for customers export.

**Verify**: `cd frontend && npm run typecheck` → exit 0.

## Done criteria

- [ ] `GET /api/v1/leads/export` streams CSV with UTF-8 BOM and formula sanitization.
- [ ] `GET /api/v1/customers/export` streams CSV with UTF-8 BOM and formula sanitization.
- [ ] Export buttons in frontend invoke export respecting active filters.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If CSV files exceed memory limits on large datasets, ensure `StreamingResponse` queries DB using chunked iterators (`yield_per(100)`).
