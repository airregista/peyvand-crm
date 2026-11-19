# Plan 014: Extract the duplicated CSV import pipeline into one shared importer

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the two import blocks; confirm they are still ~170-line near-copies. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED (pure refactor of two working endpoints; plan 010's import-error tests are the safety net)
- **Depends on**: plan 010 (DB-backed import tests) — strongly recommended first
- **Category**: tech-debt
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

`backend/app/api/customers.py:92-268` and `backend/app/api/leads.py:106-281` are near-copies of the same CSV pipeline: encoding fallback, header synonym mapping, row validation with in-batch phone dedup, existing-phone lookup, bulk flush + IntegrityError 409, post-commit reconciliation. They have ALREADY drifted live: the email header synonym differs (`پست الکترونیکی` for customers vs `پست الکترونک` for leads) — a CSV with the customers' synonym imports email correctly but silently drops it for leads. Every future fix must be made twice and will keep diverging.

## Current state

Both blocks share this exact structure (customers shown; leads mirrors it):
- Decode loop (`customers.py:100-111` / `leads.py:114-126`): `for encoding in ("utf-8-sig", "utf-8", "cp1256")` → 400 on total failure.
- Header map (`:118-130` / `:133-148`): synonym lists per column; customers' email synonyms include `"پست الکترونیکی"`, leads' include `"پست الکترونک"` — THE drift.
- Row validation (`:143-166` / `:161-185`): missing name/phone → error row; `normalize_phone` → error row; in-batch dedup via `seen_in_batch`.
- Bulk insert + commit (`:200-247` / `:205-257`): flush, timelines (customers only), IntegrityError → rollback + 409 Persian "concurrent modification" detail.
- Post-commit reconcile (`:249-260` / `:259-273`): attempted vs landed phones → skipped rows.

Entity differences (what must be parametrized):
- Model + row builder (Customer has company linkage + Company creation + timeline rows; Lead has status/priority mapping + round-robin assignee).
- Dedup queries (customers: same-table phones; leads: customers AND leads).
- Header synonyms (name/phone/email/company/source for customers; leads adds `full_name`, `priority` with Persian values, and company maps to `company_name` string, not FK).

Also in-scope per the audit: the three CSV export writers (`customers.py:35-71`, `leads.py:33-85`, `deals.py:30-89`) share the writer shape — extract a small shared writer helper in the same pass ONLY if it stays trivial (see Step 4; skip if it turns non-mechanical).

Conventions: Persian error strings must be preserved EXACTLY (they are user-facing contracts; tests may assert them). Plan 011's size cap and sanitizer live in the same region — apply AFTER this refactor if 011 hasn't run (note in PR).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Import tests (from plan 010) | `python -m pytest tests/test_import_errors.py -q` | pass — THE safety net |

## Scope

**In scope**:
- `backend/app/services/csv_import.py` (create) — shared pipeline
- `backend/app/api/customers.py`, `backend/app/api/leads.py` — import endpoints become thin adapters
- `backend/tests/test_import_errors.py` — extend with the email-synonym drift regression case (if plan 010 hasn't created it, create the file with just the cases below)

**Out of scope** (do NOT touch):
- `deals.py` import (none exists)
- The benchmark path (`test_import_benchmark.py`) — must keep running against the refactored code with identical performance characteristics (single bulk flush — DO NOT reintroduce per-row savepoints; that decision is documented and measured: 6.1s/1000 rows)
- Response schema of the import endpoints (`total_rows/imported_count/skipped_count/errors[]`) — callers depend on it

## Git workflow

No git repo. If git exists: branch `advisor/014-csv-import-extraction`, one commit: `refactor: extract shared CSV import pipeline (unify customers/leads, fix email synonym drift)`.

## Steps

### Step 1: Create the shared pipeline

Create `backend/app/services/csv_import.py` with a dataclass-ish parametrization (keep it simple — functions + dicts, matching the repo's style; no abstract classes):

```python
"""Shared CSV import pipeline for customers & leads (audit TECH-01).

One implementation of: encoding fallback → header synonyms → row validation with
in-batch phone dedup → existing-phone filter → bulk flush → IntegrityError 409 →
post-commit reconcile. Entity differences come in via ImportSpec.
FR-007a + SC-002 semantics (Skip & Report, single bulk flush) are load-bearing:
per-row savepoints measured 6.1s/1000 rows — never reintroduce them.
"""
import csv
import io

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.utils.normalize import normalize_phone


class ImportSpec:
    def __init__(
        self,
        entity_label: str,               # "مشتری" / "لید" — used in error strings
        header_synonyms: dict,           # column_key -> [synonym, ...]
        required_cols: tuple,            # e.g. ("name", "phone")
        build_row: callable,             # (row_idx, row_dict) -> dict | None (None = error row already appended)
        dedup_query: callable,           # async (db, phones) -> set of phones that already exist
        finalize: callable,              # async (db, spec_rows, current_user, errors, counters) -> None (adds ORM rows)
    ):
        self.entity_label = entity_label
        self.header_synonyms = header_synonyms
        self.required_cols = required_cols
        self.build_row = build_row
        self.dedup_query = dedup_query
        self.finalize = finalize


async def run_csv_import(file_bytes: bytes, db: AsyncSession, spec: ImportSpec, current_user) -> dict:
    ...  # the pipeline, verbatim behavior from customers.py:100-260 (decode → headers → rows → dedup → flush → commit/reconcile)
```

Implementation detail: move the pipeline body AS-IS from customers.py (it is the cleaner copy), replacing entity-specific bits with `spec.*` calls. Preserve every Persian error string byte-for-byte, including the two shared ones (encoding 400, empty-file 400, headers 400, IntegrityError 409). The reconcile tail is generic already (phones-based).

**Verify**: `python -c "from app.services.csv_import import run_csv_import, ImportSpec; print('ok')"` → ok.

### Step 2: Build the two adapters

In `customers.py`, replace `import_customers_csv` body with: size-cap read (plan 011 if applied), then `return await run_csv_import(content, db, _customers_spec(db, current_user), current_user)`. Define `_customers_spec` constructing the `ImportSpec` with:
- header_synonyms: move the existing dict verbatim (INCLUDING `پست الکترونیکی`)
- build_row: name/phone/email/company/source extraction (verbatim logic)
- dedup_query: the existing `Customer.phone.in_(phones), deleted_at.is_(None)` query
- finalize: company-map creation + Customer construction + timeline rows (verbatim)

Mirror for `leads.py` `_leads_spec`: full_name field, priority mapping, customers+leads dedup query, round-robin assignee.

NOTE — round-robin per-row fix (audit CORRECTNESS-12) is tempting here: `assigned_id` is computed ONCE before the loop and every lead gets it. That is a behavior fix, not a refactor — DO IT HERE only if plan 010's tests cover import; otherwise note it and keep single-assign in this refactor. Decision: implement the fix now with an in-memory rotation:

```python
    # In-memory round-robin: fetch agents+counts once, rotate per row (audit CORRECTNESS-12)
    agent_ids, counts = ...  # same query as get_next_round_robin_agent, but return both
    rotation = _round_robin_iter(agent_ids, counts)  # yields next agent id per call, updating counts in memory
```

(Implement `_round_robin_iter` as a small generator inside `csv_import.py`; the adapter's finalize consumes one id per built row.)

**Verify**: `python -m pytest tests/test_import_errors.py -q` (or the 010 suite) → pass.

### Step 3: Regression test for the email-synonym drift

Add to `backend/tests/test_import_errors.py` (or create):

```python
@pytest.mark.asyncio
async def test_email_synonym_works_for_both_entities(client_or_db_fixture):
    """CSV header پست الکترونیکی must import email for customers AND leads (drift fix)."""
    csv_bytes = (
        "نام,شماره موبایل,پست الکترونیکی\n"
        "علی رضایی,09361110001,ali@example.com\n"
    ).encode("utf-8")
    # import as customer → email imported
    # import same row as lead (different phone) → email imported
```

Two sub-cases with unique phones; assert the created Customer.email / Lead.email equal `ali@example.com`.

**Verify**: test passes (it FAILS before the refactor — run it first against the old code to confirm red, then refactor to green. Record that red→green in the PR notes).

### Step 4 (optional): shared CSV export writer

If trivial: one `write_export_csv(headers: list[str], rows: Iterable[list[object]], filename: str) -> Response` helper used by the three export endpoints (each keeps its own query + row construction, passes through `sanitize_csv_cell` from plan 011 if present). If it becomes non-mechanical (response models differ), SKIP and note it.

**Verify**: full suite green; manual export downloads still open in Excel with BOM.

## Test plan

- Plan 010's import error-branch tests are the primary net (red→green recorded).
- New email-synonym regression test (Step 3).
- Benchmark equivalence: after refactor, manually run `python tests/test_import_benchmark.py` on the dev DB → SC-002 line prints ≤1000ms for 1000 contacts (audit-time: 372ms). This is REQUIRED — the refactor must not regress the perf contract.
- Full suite green.

## Done criteria

- [ ] `csv_import.py` exists; both import endpoints are thin adapters (<30 lines each)
- [ ] Email synonym drift fixed (regression test green)
- [ ] Round-robin per-row assignment in bulk import (or explicitly deferred with note)
- [ ] Persian error strings byte-identical (diff the old strings)
- [ ] Benchmark: 1000 contacts ≤ 1000ms (target ≈372ms)
- [ ] pytest green; `plans/README.md` row updated

## STOP conditions

- The two blocks have diverged more than described (e.g. leads has validation customers lacks) — parametrize those differences explicitly; if a difference is a BUG (one side wrong), STOP and report instead of silently unifying to one behavior.
- Benchmark regresses >2× (372ms → >750ms) — the shared abstraction added per-row overhead; report before optimizing.
- plan 010's tests don't exist AND you cannot create them safely — do the refactor but keep both old endpoints untouched under new names for one release? NO — that doubles surface. Instead: STOP and run plan 010 first.

## Maintenance notes

- New entity imports (e.g. deals) become one adapter away — that is the payoff of this plan.
- The 5MB cap (plan 011) belongs inside `run_csv_import` once both plans land.
- Reviewers: verify the response schema is unchanged and error strings identical (diff vs old file).
