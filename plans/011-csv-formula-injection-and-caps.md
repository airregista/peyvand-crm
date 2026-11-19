# Plan 011: CSV hardening — formula-injection sanitizer on exports and size cap on imports

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the export writers and import endpoints; confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW (sanitizer changes cell display for values that intentionally begin with `=`,`+`,`-`,`@` — rare; size cap rejects only >5MB CSVs)
- **Depends on**: plan 010 gives endpoint tests to lean on (works without it — just add the tests here)
- **Category**: security
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Export writers put raw record fields into CSV cells with no escaping: a customer named `=HYPERLINK(...)` (enterable by any agent through the API) becomes a live formula when an admin opens the export in Excel — data exfiltration/content injection on the exporter's machine. On the import side, the entire uploaded CSV is read into memory with no size cap (`await file.read()`), so an oversized upload is a trivial memory-exhaustion vector.

## Current state

Export writers (three copies of the same shape):
- `backend/app/api/customers.py:35-71` — `writer.writerow([c.name, c.phone, c.email or "", comp_name, c.source or "", owner_name, ...])`
- `backend/app/api/leads.py:33-85` — same pattern (`full_name`, `phone`, `email`, `company_name`, `source`, `assigned_name`...)
- `backend/app/api/deals.py:30-89` — same (`d.title`, `cust_name`, `stage_name`, value, currency, `lost_reason_category`...)

Each ends with `csv_data = output.getvalue().encode("utf-8-sig")` and returns a `Response` with `Content-Disposition: attachment; filename=peyvand_<entity>.csv`.

Import size gap:
- `backend/app/api/customers.py:99` — `content = await file.read()` (no cap)
- `backend/app/api/leads.py:114` — same

Shared schema module exists for cross-endpoint helpers: `backend/app/schemas/common.py` (holds `PaginatedResponse`). Persian user-facing strings are the convention (see any HTTPException detail).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_csv_sanitizer.py -q` | pass |

## Scope

**In scope**:
- `backend/app/utils/csv_sanitize.py` (create) — shared sanitizer
- `backend/app/api/customers.py`, `leads.py`, `deals.py` — apply sanitizer to string cells; add import size cap
- `backend/tests/test_csv_sanitizer.py` (create)

**Out of scope** (do NOT touch):
- Export streaming/column projection (perf work, plans/019)
- Import pipeline structure (plans/014 dedupes customers/leads importers — do not merge them here)
- Attachment upload streaming (plans/016's scope)

## Git workflow

No git repo. If git exists: branch `advisor/011-csv-hardening`, one commit: `security: CSV formula-injection sanitizer on exports + import size cap`.

## Steps

### Step 1: Create the sanitizer

`backend/app/utils/csv_sanitize.py`:

```python
"""CSV cell sanitizer: prevent formula injection when exports open in Excel/LibreOffice.

Prefixes a tab to text cells beginning with formula metacharacters (=, +, -, @),
so they render as text. Numbers/dates pass through untouched.
"""
FORMULA_CHARS = ("=", "+", "-", "@", "\t", "\r")


def sanitize_csv_cell(value: object) -> object:
    if not isinstance(value, str):
        return value
    if value.startswith(FORMULA_CHARS):
        return "'" + value
    return value
```

Also add self-check asserts at the bottom (matching the repo's `normalize.py` self-check style):

```python
if __name__ == "__main__":
    assert sanitize_csv_cell("=cmd|' /C calc'!A0") == "'=cmd|' /C calc'!A0"
    assert sanitize_csv_cell("+1-234") == "'+1-234"
    assert sanitize_csv_cell("علی") == "علی"
    assert sanitize_csv_cell(123) == 123
    print("csv_sanitize self-check OK")
```

**Verify**: `python app/utils/csv_sanitize.py` from `backend/` → prints self-check OK.

### Step 2: Apply in the three export writers

In each export loop, wrap TEXT fields only (never the numeric `value` or datetime). Exemplar for customers (`customers.py` loop):

```python
from app.utils.csv_sanitize import sanitize_csv_cell
...
        writer.writerow([
            sanitize_csv_cell(c.name),
            c.phone,
            sanitize_csv_cell(c.email or ""),
            sanitize_csv_cell(comp_name),
            sanitize_csv_cell(c.source or ""),
            sanitize_csv_cell(owner_name),
            c.created_at.strftime("%Y-%m-%d %H:%M") if c.created_at else "",
        ])
```

Do the same mapping for `leads.py` (full_name, email, company_name, source, assigned_name) and `deals.py` (title, cust_name, stage_name, lost_reason_category, owner_name). Leave `phone` numeric-ish but sanitize it too if trivial (phones can start with `+`) — decision: sanitize phone as well; a leading `'` on a phone in Excel is cosmetically invisible.

**Verify**: `grep -n "sanitize_csv_cell" backend/app/api/*.py` → ≥3 files; `python -m pytest tests/ -q` → all pass.

### Step 3: Cap import upload size

In both import endpoints, replace the bare `content = await file.read()`:

```python
    MAX_IMPORT_BYTES = 5 * 1024 * 1024  # 5MB CSV cap (audit SEC-07)
    content = await file.read(MAX_IMPORT_BYTES + 1)
    if len(content) > MAX_IMPORT_BYTES:
        raise HTTPException(
            status_code=413,
            detail="حجم فایل CSV بیش از حد مجاز (۵ مگابایت) است.",
        )
```

(`file.read(n)` reads at most n bytes — the +1 detects overflow. `UploadFile` is a SpooledTemporaryFile so this does not buffer unbounded.)

**Verify**: `grep -n "MAX_IMPORT_BYTES" backend/app/api/customers.py backend/app/api/leads.py` → 2+2 matches.

### Step 4: Tests

Create `backend/tests/test_csv_sanitizer.py`:

```python
"""CSV formula-injection sanitizer + import cap (audit SEC-06/07)."""
from app.utils.csv_sanitize import sanitize_csv_cell


def test_formula_chars_prefixed():
    for bad in ("=x", "+x", "-x", "@x"):
        assert sanitize_csv_cell(bad).startswith("'")


def test_normal_text_untouched():
    assert sanitize_csv_cell("علی رضایی") == "علی رضایی"
    assert sanitize_csv_cell("+989123456789").startswith("'")


def test_non_string_passthrough():
    assert sanitize_csv_cell(123.45) == 123.45
    assert sanitize_csv_cell(None) is None
```

If plan 010's DB fixtures exist, add one endpoint-level case (seed customer named `=1+1`, export, assert the cell starts with `'=1+1`); otherwise skip the endpoint case — unit coverage suffices for the sanitizer.

**Verify**: `python -m pytest tests/test_csv_sanitizer.py -q` → pass.

## Test plan

- Unit: every formula char prefixed; normal text untouched; non-strings pass through.
- Optional endpoint case per plan 010.
- Manual: export customers, open in Excel, formula-named row shows as text.

## Done criteria

- [ ] `app/utils/csv_sanitize.py` exists with self-check passing
- [ ] All three export writers sanitize text cells
- [ ] Both import endpoints cap at 5MB with 413 Persian message
- [ ] pytest green; `plans/README.md` row updated

## STOP conditions

- Export writers have been refactored into a shared helper (then apply the sanitizer in that one helper).
- `file.read(n)` semantics unavailable (custom Upload type) — report.

## Maintenance notes

- plans/014 merges the two import endpoints into a shared service — the cap belongs in that shared code afterward; keep both until then.
- Streaming exports (plans/019) must keep per-cell sanitization — the sanitizer operates per cell, orthogonal to streaming.
