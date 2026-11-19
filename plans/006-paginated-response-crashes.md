# Plan 006: Fix the four frontend pages crashing on paginated responses

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the four pages and confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: LOW (pure client-side unwrap; no backend change)
- **Depends on**: none
- **Category**: bug
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Four dashboard pages declare their API response as an array and call `.filter`/`.map`/`.slice` on it — but the backend returns a pagination object `{items, total, page, page_size, total_pages}`. As soon as data loads, the page throws `TypeError: ...filter is not a function` and white-screens (no error boundary exists). Calendar, Trash, Dashboard tasks panel, and the Companies tab of Customers are all affected — daily-use surfaces.

## Current state

Backend response shapes (all return `PaginatedResponse` = `{items: [...], total, page, page_size, total_pages}`):
- `backend/app/api/activities.py:23,60` — `response_model=PaginatedResponse[ActivityResponse]`
- `backend/app/api/trash.py:78-84` — returns the dict inline
- `backend/app/api/customers.py:356-362` — `/customers/companies/all` returns `{items, ...}`
- `backend/app/api/notifications.py` — its two data payloads are plain arrays (no pagination) — NOT affected

Frontend mismatches (each declares `any[]` but receives the object):
- `frontend/src/app/(dashboard)/calendar/page.tsx:63` — `return apiFetch<any[]>(url);` consumed as `activities?.filter(...)` at :223 and `activities?.map(...)` at :297
- `frontend/src/app/(dashboard)/trash/page.tsx:30` — `queryFn: () => apiFetch<any[]>("/trash")`; consumed as array at :111
- `frontend/src/app/(dashboard)/dashboard/page.tsx:43` — `apiFetch<any[]>("/activities?is_done=false")` then `activitiesData?.slice(0,5)` at ~:219
- `frontend/src/app/(dashboard)/customers/page.tsx:75` — `apiFetch<any[]>("/customers/companies/all")` then `companiesData?.map(...)` at :308

Conventions to follow: the repo's other paginated consumers do it correctly — `frontend/src/app/(dashboard)/leads/page.tsx:74-83` types `apiFetch<any>` and reads `.items` (see how it renders `leadsData.items`). Match that. Persian UI strings use the `font-vazirmatn` class and existing `Card`/`Button` shadcn components.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Build (full check) | `cd frontend && npm run build` | exit 0 |

(If plan 001 isn't executed yet, `typecheck` script won't exist — use `npx tsc --noEmit`.)

## Scope

**In scope** (exactly these four files):
- `frontend/src/app/(dashboard)/calendar/page.tsx`
- `frontend/src/app/(dashboard)/trash/page.tsx`
- `frontend/src/app/(dashboard)/dashboard/page.tsx`
- `frontend/src/app/(dashboard)/customers/page.tsx` (only the companies query + its rendering; the main customers list already handles pagination correctly)

**Out of scope** (do NOT touch):
- Backend files — responses are correctly paginated; clients must adapt
- `leads/page.tsx` and `pipeline/page.tsx` — already correct
- `notification-bell.tsx` — `/notifications` returns arrays, not paginated
- Do NOT introduce a typed `fetchPage<T>` helper or shared types (that is plans/018) — minimal unwrap now
- Do NOT restructure the calendar grid logic (fake-30-day grid is plans/009's separate scope)

## Git workflow

No git repo. If git exists: branch `advisor/006-paginated-response-crashes`, one commit: `fix: unwrap paginated responses in calendar/trash/dashboard/companies pages`.

## Steps

For each page, the pattern is identical: change the queryFn type and unwrap `.items` at the consumption point. Follow `leads/page.tsx` as the exemplar.

### Step 1: Calendar page

1. `calendar/page.tsx:63` — change `return apiFetch<any[]>(url);` → `return apiFetch<any>(url);`
2. Immediately after the `useQuery` (or in the same queryFn), unwrap. Simplest minimal change preserving all usages: keep `activities` as the array by mapping the query result:

```tsx
  const { data: activitiesPage, isLoading, refetch } = useQuery({ ... });
  const activities = activitiesPage?.items ?? [];
```

3. All `activities?.filter(...)` / `activities?.map(...)` sites now work unchanged (optional chaining on a real array is harmless — you may leave them as-is).

**Verify**: `npm run typecheck` → exit 0.

### Step 2: Trash page

1. `trash/page.tsx:30` — `queryFn: () => apiFetch<any>("/trash")`
2. Unwrap: rename query result variable and derive the array:

```tsx
  const { data: trashPage, ... } = useQuery({ ... });
  const trashItems = trashPage?.items ?? [];
```

3. Update the render site (:111 area) that maps the old variable to use `trashItems`. Also check whether the page reads `trashPage?.total` / `.total_pages` for its pagination footer (the trash page has pagination controls) — if it currently computes from the array, switch those to the object fields.

**Verify**: `npm run typecheck` → exit 0.

### Step 3: Dashboard page

1. `dashboard/page.tsx:43` — `queryFn: () => apiFetch<any>("/activities?is_done=false")`
2. Unwrap: `const activities = activitiesData?.items ?? [];` and use `activities.slice(0, 5)` at the tasks-panel site (~:219).
3. While here (same file, one line): `dashboard/page.tsx:31-34` queries `/deals/board` under key `["pipeline-board-quick"]` — change that key to `["pipeline-board"]` to dedupe with the pipeline page's identical fetch (audit PERF-07; trivial and safe — both pages use the same default params).

**Verify**: `npm run typecheck` → exit 0.

### Step 4: Customers companies tab

1. `customers/page.tsx:75` — `queryFn: () => apiFetch<any>("/customers/companies/all")`
2. Unwrap: `const companies = companiesData?.items ?? [];` and update the render site (:308) from `companiesData?.map` → `companies.map`.
3. Check the loading/empty conditions in that tab reference the new variable.

**Verify**: `npm run typecheck` → exit 0.

### Step 5: Build + lint

**Verify**: `npm run lint` → exit 0; `npm run build` → exit 0. Build is the strongest static proof every touched file compiles in App Router context.

## Test plan

No frontend test infra exists (plans/017 adds vitest). Verification here is: typecheck + lint + build all green, plus the manual smoke below.

**Manual smoke** (if the dev stack is running: `docker compose up -d postgres redis`, backend via conda uvicorn, `npm run dev` in frontend):
1. Login with a seeded account (dev OTP `12345` if `DEV_OTP_BYPASS=true`, per plan 005).
2. Visit /calendar, /trash, / (dashboard tasks panel), /customers → Companies tab.
3. Each renders its list without a white screen.

Record smoke results in the PR/commit notes.

## Done criteria

- [ ] No `apiFetch<any[]>` remains in the four files (grep `apiFetch<any\[\]>` in `frontend/src/app/(dashboard)/` → only hits outside these files, if any)
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` all exit 0
- [ ] Manual smoke: all four surfaces render data without console TypeErrors
- [ ] No backend files modified
- [ ] `plans/README.md` row updated

## STOP conditions

- A page's consumption pattern differs materially (e.g. it already unwraps `.items` somewhere and the crash is elsewhere) — report what you found.
- `/activities` response shape is no longer `PaginatedResponse` (backend changed since audit).
- Typecheck surfaces PRE-EXISTING errors unrelated to your edits (was exit 0 at audit time) — report, do not fix unrelated errors here.

## Maintenance notes

- Plan 018 (typed API contracts) will replace these `any` unwraps with real interfaces — keep the unwrap points in one place per page so that migration is mechanical.
- If any new page is added, it MUST type paginated endpoints as objects from day one (note added to AGENTS.md gates section by plan 001... if plan 001 isn't executed, mention it in the commit message).
- Reviewers: the trash page's pagination footer is the highest-risk edit — verify page navigation still works.
