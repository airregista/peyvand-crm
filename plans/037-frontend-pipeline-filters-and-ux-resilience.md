# Plan 037: Frontend Pipeline Filters, Query Invalidation, and UX Resilience

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- frontend/src/app/(dashboard)/pipeline/page.tsx frontend/src/app/(auth)/login/page.tsx frontend/src/app/(dashboard)/leads/page.tsx frontend/src/lib/use-list-query.ts frontend/src/components/calendar/shamsi-date-picker.tsx frontend/src/lib/formatters.ts`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug / ux
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

1. In `pipeline/page.tsx:138-140`, the kanban drag-and-drop optimistic mutation queries and updates `["pipeline-board"]`, but the query hook is mounted on `["pipeline-board", statusFilter, ownerFilter]`. When any filter is active, dragging a deal card causes it to disappear or flicker because the cache mutation targets the wrong query key.
2. In `login/page.tsx:65` and `leads/page.tsx:230`, `setError(err.detail || "...")` passes FastAPI error details directly into React JSX. When FastAPI returns validation errors as an array of error objects (`[{"loc": [...], "msg": "..."}]`), React throws `Error: Objects are not valid as a React child`, crashing the entire component tree.
3. In `useListQuery.ts:24-41`, `page` is never reset to 1 when `deferredSearch` or `extraFilters` change. A user browsing page 4 who enters a search term with only 1 page of results sees a blank table.
4. In `shamsi-date-picker.tsx:85, 92`, month navigation adds/subtracts a static 30 days (`setDate(getDate() +- 30)`), which drifts the day of the month across 31-day and 29-day Persian months.
5. In `formatters.ts:65-74`, `formatCurrency` divides foreign currency amounts by `USD_TO_IRR_RATE`, causing nominal currency values ($1,000) to format as "۰ دلار".

## Current state

- `frontend/src/app/(dashboard)/pipeline/page.tsx:83, 138-140`:
  ```tsx
  queryKey: ["pipeline-board", statusFilter, ownerFilter],
  ...
  onMutate: async ({ dealId, stageId }) => {
    await queryClient.cancelQueries({ queryKey: ["pipeline-board"] });
    const prevBoard = queryClient.getQueryData(["pipeline-board"]);
    queryClient.setQueryData(["pipeline-board"], (old: any) => { ... });
  ```
- `frontend/src/app/(auth)/login/page.tsx:65`:
  ```tsx
  setError(err.detail || "خطا در برقراری ارتباط با سرور. لطفاً مجدداً تلاش کنید.");
  ```
- `frontend/src/lib/use-list-query.ts:31-39`:
  No `useEffect` or setter synchronization to reset `page` to 1 on search or filter change.
- `frontend/src/components/calendar/shamsi-date-picker.tsx:85, 92`:
  ```tsx
  prev.setDate(prev.getDate() - 30);
  ...
  next.setDate(next.getDate() + 30);
  ```
- `frontend/src/lib/formatters.ts:65-68`:
  ```tsx
  if (curr === "USD") {
    const usd = Math.round(num / USD_TO_IRR_RATE);
    const formatted = toPersianDigits(usd.toLocaleString("en-US"));
    return showUnit ? `${formatted} دلار` : formatted;
  }
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Frontend Tests | `cd frontend && npm run test` | 88 passed |
| Frontend Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Frontend Lint | `cd frontend && npm run lint` | exit 0 |

## Scope

**In scope**:
- `frontend/src/app/(dashboard)/pipeline/page.tsx`
- `frontend/src/app/(auth)/login/page.tsx`
- `frontend/src/app/(dashboard)/leads/page.tsx`
- `frontend/src/lib/use-list-query.ts`
- `frontend/src/components/calendar/shamsi-date-picker.tsx`
- `frontend/src/lib/formatters.ts`
- `frontend/src/components/leads/leads-metrics-bar.tsx`

**Out of scope**:
- Backend deal API endpoints.
- Altering currency exchange rate endpoints.

## Git workflow

- Branch: `advisor/037-pipeline-ux-resilience`
- Commit message: `fix(frontend): align board mutation keys, sanitize error objects, and fix shamsi month navigation`

## Steps

### Step 1: Align pipeline optimistic update query key with active filters
In `frontend/src/app/(dashboard)/pipeline/page.tsx`:
1. Define the active board key:
   ```tsx
   const activeBoardKey = ["pipeline-board", statusFilter, ownerFilter];
   ```
2. Update `onMutate`:
   ```tsx
   onMutate: async ({ dealId, stageId }) => {
     await queryClient.cancelQueries({ queryKey: ["pipeline-board"] });
     const prevBoard = queryClient.getQueryData(activeBoardKey);
     queryClient.setQueryData(activeBoardKey, (old: any) => { ... });
     return { prevBoard, activeBoardKey };
   },
   onError: (_err, _vars, context) => {
     if (context?.prevBoard && context?.activeBoardKey) {
       queryClient.setQueryData(context.activeBoardKey, context.prevBoard);
     }
   },
   onSettled: () => {
     queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
   }
   ```
3. Add URL query param support for `dealId` and `lost_reason` so deep-linking opens the deal sheet and activates lost filters if present.

**Verify**: `cd frontend && npm run test -- pipeline` → passes.

### Step 2: Sanitize error detail before rendering in React JSX
Create a helper function `formatApiError(err: any): string` in `frontend/src/lib/utils.ts` or in `api-client.ts`:
```tsx
export function formatApiError(err: any, fallback = "خطایی رخ داده است."): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  const detail = err.detail || err.message;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d: any) => d.msg || JSON.stringify(d)).join("، ");
  }
  if (typeof detail === "object" && detail !== null) {
    return Object.values(detail).map((v) => String(v)).join("، ");
  }
  return fallback;
}
```
Use `formatApiError(err)` in `login/page.tsx:65, 160` and `leads/page.tsx:230`.

**Verify**: `cd frontend && npm run typecheck` → 0 errors.

### Step 3: Reset pagination to page 1 on filter or search changes in `useListQuery`
In `frontend/src/lib/use-list-query.ts`:
Add an effect that monitors `deferredSearch` and serialized `extraFilters`:
```tsx
const filtersString = JSON.stringify(extraFilters);
useEffect(() => {
  setPage(1);
}, [deferredSearch, filtersString]);
```

**Verify**: Test list queries in Vitest; confirm page resets to 1 when search string changes.

### Step 4: Fix month navigation day drift in `ShamsiDatePicker`
In `frontend/src/components/calendar/shamsi-date-picker.tsx:82-95`:
Instead of `setDate(getDate() +- 30)`, navigate by month using `jalaali-js` or setting month index:
```tsx
const handlePrevMonth = (e: React.MouseEvent) => {
  e.stopPropagation();
  const j = jalaali.toJalaali(viewDate);
  const prevMonth = j.jm === 1 ? 12 : j.jm - 1;
  const prevYear = j.jm === 1 ? j.jy - 1 : j.jy;
  const g = jalaali.toGregorian(prevYear, prevMonth, 1);
  setViewDate(new Date(g.gy, g.gm - 1, g.gd));
};

const handleNextMonth = (e: React.MouseEvent) => {
  e.stopPropagation();
  const j = jalaali.toJalaali(viewDate);
  const nextMonth = j.jm === 12 ? 1 : j.jm + 1;
  const nextYear = j.jm === 12 ? j.jy + 1 : j.jy;
  const g = jalaali.toGregorian(nextYear, nextMonth, 1);
  setViewDate(new Date(g.gy, g.gm - 1, g.gd));
};
```

**Verify**: Click next and prev month 12 times; verify month increments cleanly without drifting days.

### Step 5: Fix nominal currency formatting in `formatters.ts`
In `frontend/src/lib/formatters.ts:65-74`:
Do not divide by exchange rates when formatting nominal currencies. Format `num` directly with appropriate symbol/label:
```tsx
if (curr === "USD") {
  const formatted = toPersianDigits(Math.round(num).toLocaleString("en-US"));
  return showUnit ? `${formatted} دلار` : formatted;
}
if (curr === "EUR") {
  const formatted = toPersianDigits(Math.round(num).toLocaleString("en-US"));
  return showUnit ? `${formatted} یورو` : formatted;
}
```

**Verify**: `cd frontend && npm run test` → all pass.

## Done criteria

- [ ] Kanban drag-and-drop correctly updates the filtered board query key.
- [ ] Passing `{detail: [{msg: "error"}]}` to error handlers renders string message without React crashes.
- [ ] Search input changes reset pagination page to 1.
- [ ] `ShamsiDatePicker` month navigation does not drift day numbers.
- [ ] `formatCurrency(1000, "USD")` outputs `"۱,۰۰۰ دلار"`.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If `jalaali-js` is not installed, use standard `Intl.DateTimeFormat("fa-IR-u-ca-persian")` calculation.
