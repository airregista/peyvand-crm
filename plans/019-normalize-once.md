# Plan 019: Normalize once — one phone normalizer, one pagination helper, calendar truth, seed/bypass constants

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: MED on the phone-validator step (tightening rejects previously-accepted inputs — mitigated by the explicit design decision below), LOW elsewhere
- **Depends on**: plan 010 (tests) recommended; plan 014 (import extraction) ideally BEFORE this so the normalizer has one caller-set
- **Category**: tech-debt
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Four copies of "phone cleanup" with different rules: canonical `normalize_phone` (`utils/normalize.py:12-29` — Persian/Arabic digits, +98/0098, mobile-only), two identical weak `clean_phone_number` copies in `schemas/customer.py:8-14` and `schemas/lead.py:11-17` (whitespace+prefix only, Persian digits pass through), and a client-side check in `login/page.tsx:34-38`. Result: the same logical phone enters the system in different canonical forms depending on path — dedup guarantees silently break between CSV import (strong normalizer) and API create (weak one). Alongside: pagination boilerplate copied 5×, the calendar's fake 30-day grid matching days by number only (activities from other months appear, day 31 never renders), and the seed/bypass phone trio duplicated as invisible lockstep pairs in two files.

## Current state

1. Canonical — `backend/app/utils/normalize.py:12-29`:
   ```python
   def normalize_phone(raw: str) -> str | None:  # returns "09XXXXXXXXX" or None
   ```
   self-checks at `:32-42` under `__main__` (promoted to pytest by plan 010).
2. Weak copies — `backend/app/schemas/customer.py:8-14` and `backend/app/schemas/lead.py:11-17`:
   ```python
   def clean_phone_number(v: str) -> str:  # strips spaces, requires 09/+98/98 prefix, len >= 8
   ```
   used as validators on create/update schemas (`schemas/customer.py:58-64`).
3. Pagination copies — `backend/app/services/customer_service.py:63-87`, `lead_service.py:96-119`, `backend/app/api/activities.py:52-66`, `customers.py:348-362`, `trash.py:78-84`; defaults disagree (service default 20 vs API default 50); `import math` inline in two handlers; `PaginatedResponse` exists in `schemas/common.py:7-12`. Role-scoping filter (`role == SALES_AGENT → owner`) repeated in 5+ handlers.
4. Calendar — `frontend/src/app/(dashboard)/calendar/page.tsx:49-55` hardcoded weekdays + `Array.from({length: 30})`; `:221-236` dual-match (Persian day-number OR `getDate()`), no month/year comparison; formatter constructed per cell (PERF-06). Real formatter exists in-file at `:50-53` (`fa-IR-u-ca-persian`).
5. Lockstep trio — `backend/app/initial_data.py:16-38` seeds `09121234567/09129876543/09121111111`; `otp_service.py:32` hardcodes the same trio for code `12345` (plan 005 moved the gate to `DEV_OTP_BYPASS` — the list remains duplicated).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| Frontend gates | `cd frontend && npm run typecheck && npm run lint` | exit 0 |

## Scope

**In scope**:
- `backend/app/schemas/common.py` — add shared phone validator
- `backend/app/schemas/customer.py`, `backend/app/schemas/lead.py` — delete weak copies, use shared
- `backend/app/core/config.py` — add `DEV_BYPASS_PHONES` setting
- `backend/app/initial_data.py`, `backend/app/services/otp_service.py` — read the setting
- `backend/app/services/pagination.py` (create) — shared paginate helper
- The 5 pagination call sites
- `frontend/src/lib/formatters.ts` — add Jalali helpers
- `frontend/src/app/(dashboard)/calendar/page.tsx` — real month grid + keyed date match + formatter hoist

**Out of scope** (do NOT touch):
- Stored data cleanup (existing phones in DB may be weak-normalized — a one-off migration is a separate decision; this plan fixes inputs only)
- CSV import pipeline internals (plan 014 owns it; its `normalize_phone` usage stays)
- Other Jalali date rendering sites (dashboard/profile sheets — optional follow-up once helpers exist)
- Error message wording on schemas (Persian, keep minimal)

## Git workflow

No git repo. If git exists: branch `advisor/019-normalize-once`, commits per unit.

## Steps

### Step 1: One phone validator (design decision included)

DECISION (make it explicit in a comment): the shared validator uses `normalize_phone` semantics (mobile-only, full canonicalization) and REJECTS unparseable input with a Persian message. This tightens the API create/update path — inputs like `۰۹۱۲...` (Persian digits) now normalize correctly instead of being stored raw. Landline numbers are rejected (matching import behavior and OTP expectations).

In `backend/app/schemas/common.py` add:

```python
from app.utils.normalize import normalize_phone


def normalize_phone_validator(v: str) -> str:
    """One canonicalizer for every phone entry path (audit TECH-03).

    Mobile-only canonical form ("09XXXXXXXXX"); rejects landlines/garbage.
    CSV import already uses this via utils/normalize — API paths now agree.
    """
    canonical = normalize_phone(v)
    if not canonical:
        raise ValueError("شماره موبایل معتبر نیست. نمونه درست: ۰۹۱۲۳۴۵۶۷۸۹ یا 09123456789")
    return canonical
```

In `schemas/customer.py` and `schemas/lead.py`: DELETE the local `clean_phone_number` functions; replace their usage on phone fields with `field_validator("phone")(normalize_phone_validator)` (import from `schemas.common`). Keep the `phone` field definitions otherwise unchanged.

**Verify**: `python -c "from app.schemas.customer import CustomerCreate; CustomerCreate(name='x', phone='۰۹۱۲۳۴۵۶۷۸۹')"` → succeeds, stored value `09123456789`; `CustomerCreate(name='x', phone='02112345678')` → ValidationError. From `backend/`.

### Step 2: Shared pagination helper

Create `backend/app/services/pagination.py`:

```python
"""Shared count→slice→PaginatedResponse helper (audit TECH-04)."""
import math

from sqlalchemy import Select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.common import PaginatedResponse


async def paginate(db: AsyncSession, query: Select, page: int, page_size: int) -> PaginatedResponse:
    """query must already carry WHERE + ORDER BY. Returns PaginatedResponse with rows as scalars."""
    count_q = query.order_by(None).with_only_columns(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0
    rows = (await db.execute(query.offset((page - 1) * page_size).limit(page_size))).scalars().all()
    return PaginatedResponse(
        items=[r for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total > 0 else 1,
    )
```

(Check `PaginatedResponse`'s constructor signature in `schemas/common.py:7-12` — it may be a dataclass or BaseModel with different field types; adapt. The count-over-subquery form avoids duplicating the WHERE clause.)

Convert the 5 call sites one at a time, running pytest between each:
1. `customer_service.py:63-87` (list_customers — default stays 50 per the API layer's convention; the service's own default 20 was shadowed anyway — keep behavior identical per site)
2. `lead_service.py:96-119`
3. `api/activities.py:52-66`
4. `api/customers.py:348-362` (companies)
5. `api/trash.py:78-84` — NOTE: trash is a THREE-query windowed union, NOT a simple paginate; leave trash's windowing alone (plan 010 tests it) and only move its `total_pages` math if trivial. Skip trash if not mechanical.

Also move `import math` to top of the two files that inline it (`activities.py:58`, `customers.py:348` — after conversion they may not need it at all).

**Verify**: pytest green after each conversion; manual: customers list pagination + activities list work.

### Step 3: Seed/bypass constants

In `backend/app/core/config.py`:

```python
    # Phones seeded by app.initial_data; also used by the dev OTP bypass (plan 005 flag).
    DEV_BYPASS_PHONES: list[str] = ["09121234567", "09129876543", "09121111111"]
```

In `otp_service.py:32`: `if settings.DEV_OTP_BYPASS and phone in settings.DEV_BYPASS_PHONES:` (replacing the literal list).
In `initial_data.py`: seed users iterate `settings.DEV_BYPASS_PHONES` (adapt the seed loop; keep the names/roles assignment logic identical — check how the three users get distinct roles today and preserve the mapping, e.g. by index or explicit dict keyed by phone).

**Verify**: pytest green (auth tests unaffected); dev login still works.

### Step 4: Calendar truth (frontend)

In `frontend/src/lib/formatters.ts` add:

```ts
/** Jalali helpers — Intl with the persian calendar (proven in calendar/page.tsx:50). */
export function jalaliDayInfo(d: Date): { day: number; month: number; year: number } {
  const fmt = new Intl.DateTimeFormat("en-u-ca-persian", { day: "numeric", month: "numeric", year: "numeric" });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  return { day: Number(parts.day), month: Number(parts.month), year: Number(parts.year.replace(/[^0-9]/g, "")) };
}

const jalaliDayFmt = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" });
export function jalaliDayLabel(d: Date): string {
  return jalaliDayFmt.format(d);
}
```

In `calendar/page.tsx`:
1. Delete the fake `currentMonthDays = Array.from({length: 30})` and hardcoded weekday alignment assumptions. Build the grid from real dates: start from today, walk back to the first day of the current Jalali month (use `jalaliDayInfo` comparisons), walk forward to the month end (next month's day 1 minus one). Keep it simple — a 35-cell fixed grid (real first-day offset + up to 31 days + padding) is acceptable; the weekday header must match the grid's first cell.
2. Replace the dual-match filter (`:221-236`) with a keyed match: group activities by absolute date key (`YYYY-MM-DD` from the activity's due_date) once in a `useMemo`, and look up each cell's date key.
3. Hoist the formatter (PERF-06): one module-level formatter + `useMemo` grouping (the helpers above already hoist).

**Verify**: typecheck + lint + build; manual smoke: calendar shows the real month (today highlighted correctly), activities land on their true dates, no cross-month leakage (create an activity due next month — it must NOT appear on this month's grid).

## Test plan

- Backend: existing normalize self-checks (pytest via plan 010) + schema validator cases (add 2 quick tests to `test_normalize.py`: Persian-digit input accepted via schema; landline rejected).
- Pagination: existing query tests; manual page navigation.
- Calendar: manual smoke (Step 4) — logic is visual; keep the pure helpers testable (unit-test `jalaliDayInfo` in a future vitest pass — note it).

## Done criteria

- [ ] `grep -rn "clean_phone_number" backend/app` → 0 matches; all phone entry paths use `normalize_phone`
- [ ] Shared `paginate()` used by ≥3 list sites; trash windowing untouched
- [ ] `DEV_BYPASS_PHONES` single source; no literal trio in otp_service/initial_data
- [ ] Calendar grid derives from real dates; keyed matching; no per-cell formatter construction
- [ ] pytest + frontend gates green; `plans/README.md` row updated

## STOP conditions

- Tightening the phone validator breaks existing tests that pass weak phones (adapt test data to canonical form; if production flows depend on weak input, report — the tightening may need a staging period).
- `PaginatedResponse` constructor shape differs from the assumed kwargs — adapt once, report if it's incompatible with a shared helper.
- Calendar month-walk logic produces off-by-one grids — this is fiddly; if two attempts still misplace days, STOP and report rather than shipping a wrong calendar.

## Maintenance notes

- Stored-data normalization (existing weak phones) is the follow-up: a one-off script/migration could canonicalize — requires the uniqueness story (plans/015) settled first.
- Jalali helpers centralize date logic — adopt in dashboard/profile pages opportunistically.
- plans/017's typed contracts will type the pagination helper's responses.
