# Plan 017: Frontend type contracts + shared list scaffolding + vitest for the auth interceptor

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open `frontend/src/lib/api.ts` and the dashboard pages; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW (additive types + extraction; vitest is new infra)
- **Depends on**: plan 001 (typecheck gate); plan 006 (the four crash pages fixed — same files touched here for typing)
- **Category**: tech-debt / tests
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Every frontend query is `apiFetch<any>` — backend field renames break pages at runtime with zero compile-time signal (the cost is already visible: `auth-context.tsx:45-48` maps `full_name || fullName` and `is_active ?? isActive ?? true` because the contract is unknown). The list pages hand-roll the same search+grid+pagination state and a byte-identical pagination footer twice. And the riskiest untested logic in the app — the token-refresh interceptor with its concurrent-401 dedup — has no test infrastructure to catch it. This plan adds typed contracts, extracts the shared scaffolding, and introduces vitest with interceptor tests.

## Current state

- `frontend/src/lib/api.ts`:
  - `:6-7` token keys `peyvand_access_token`/`peyvand_refresh_token` (localStorage; SEC-12 cookie work is NOT this plan)
  - `:4` `API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"`
  - `:100-125` the refresh dance: shared `refreshPromise` dedup, retry-once, `window.location.href = "/login"` fallback
  - `:154-172` `downloadBlob` — verified 2026-11-19: it ALREADY shares `refreshPromise` + `doRefreshToken` (lines 161-166); its only gap is a missing failed-refresh fallback (no `clearTokens()` + redirect), so a dead refresh session makes downloads fail silently instead of logging out (fix here)
- Pages hand-rolling: `leads/page.tsx:74-83` + `customers/page.tsx:64-70` query-state/url-building; byte-identical pagination footers `leads/page.tsx:363-391` vs `customers/page.tsx:274-302`; error styles: `alert()` in customers/calendar/automations/trash vs inline banner in leads/login/csv-dialog vs silent catch in notification-bell.
- Unused imports: `useMutation` imported in 6 pages and never used (`leads`, `customers`, `calendar`, `automations`, `campaigns`, `trash`); `logout` destructured in 8 pages, never called (Shell owns it); `Mail, Building2, Filter` icons in leads; `Filter, Tag` in customers; `toEnglishDigits` in `lib/formatters.ts:9-11` unused.
- Backend response schemas to mirror: `backend/app/schemas/customer.py` (`CustomerResponse`, `CustomerTimelineResponse` at :116 with `interactions: List[...]`), `backend/app/schemas/common.py` (`PaginatedResponse`), `backend/app/schemas/lead.py`, `backend/app/schemas/deal.py` (`DealResponse:71-83`).
- Backend datetime wire format: ISO strings — pages currently display raw `created_at` via `toLocaleDateString("fa-IR")` in some places.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Install (new dev deps) | `cd frontend && npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom` | exit 0 |
| Typecheck | `npm run typecheck` | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Frontend tests (new) | `npm test` | pass |

## Scope

**In scope**:
- `frontend/src/lib/types.ts` (create) — API response interfaces
- `frontend/src/lib/api.ts` — typed `apiFetch<T>` (no behavior change); unify `downloadBlob`'s refresh with the shared helper
- `frontend/src/components/shared/pagination-footer.tsx` (create) — extracted footer
- `frontend/src/lib/use-list-query.ts` (create) — shared page/search/filter state hook
- `frontend/src/app/(dashboard)/leads/page.tsx`, `customers/page.tsx` — adopt the two shared pieces + typed queries
- `frontend/src/app/(dashboard)/automations/page.tsx`, `calendar/page.tsx`, `campaigns/page.tsx`, `trash/page.tsx`, `dashboard/page.tsx` — delete dead imports only
- `frontend/src/lib/formatters.ts` — delete `toEnglishDigits`
- `frontend/vitest.config.ts` + `frontend/src/lib/__tests__/api.test.ts` (create)
- `frontend/package.json` — devDeps + `test` script

**Out of scope** (do NOT touch):
- localStorage→cookie migration (SEC-12 — separate plan-worthy work, needs backend cookie endpoint)
- `alert()` → toast migration on all pages (mechanical style sweep — one exemplar page max, note as follow-up)
- pipeline/calendar/pipeline page internals (calendar logic is plans/009's TECH-12 scope — not this plan)
- Backend files (types mirror, never import backend code)

## Git workflow

No git repo. If git exists: branch `advisor/017-frontend-contracts`, commits per step.

## Steps

### Step 1: `lib/types.ts` — mirror the backend schemas

Create `frontend/src/lib/types.ts` with the shapes the pages actually consume (read the backend schemas for exact field names; ISO datetime strings):

```ts
// Mirrors backend/app/schemas/*.py — keep in sync (backend is source of truth)
export interface Paginated<T> { items: T[]; total: number; page: number; page_size: number; total_pages: number; }

export interface CustomerResponse {
  id: string; name: string; phone: string; email: string | null;
  company_id: string | null; company?: { id: string; name: string } | null;
  owner_id: string; source: string | null;
  status?: string;
  interactions?: TimelineEntry[];
  created_at: string; updated_at: string;
}
export interface TimelineEntry { id: string; type: string; title: string; detail: string; author_id: string; created_at: string; }
export interface LeadResponse { id: string; full_name: string; phone: string; email: string | null; company_name: string | null; source: string | null; status: string; priority: string; assigned_to_id: string | null; created_at: string; }
export interface DealResponse { id: string; title: string; value: number; currency: string; status: string; stage_id: string | null; customer_id: string; customer?: { id: string; name: string } | null; owner_id: string; last_activity_at: string; created_at: string; }
export interface BoardStage { stage: { id: string; title: string; rotten_days: number }; deals: DealResponse[]; }
export interface BoardResponse { pipeline: { id: string; name: string }; stages: BoardStage[]; }
export interface ActivityResponse { id: string; title: string; type: string; due_date: string; is_done: boolean; customer_id: string | null; }
export interface TrashItem { id: string; entity_type: string; title: string; detail: string; deleted_at: string; }
```

(Check each page's actual usage — `pipeline/page.tsx:52-61` reads `stages[].stage.title` + `deals`; adjust field names to the real Pydantic outputs. Where unsure, read `backend/app/schemas/deal.py:71-83` and `services/deal_service.py` board builder.)

**Verify**: `npm run typecheck` → exit 0 (types.ts compiles standalone).

### Step 2: Type `apiFetch` and unify the refresh path

1. `apiFetch<T>` already takes a generic — change the 10+ call sites from `apiFetch<any>` to real types as you touch them (leads + customers pages in this plan; other pages keep `any` — progressive migration).
2. In `downloadBlob` (`:154-172`): it already shares the `refreshPromise` dedup — only add the missing failed-refresh fallback: when `newAccessToken` is falsy, `clearTokens()` and redirect to `/login` (same guard as `apiFetch`'s `:114-119`). This closes the silent-failure gap without duplicating anything.

**Verify**: typecheck + lint exit 0; manual: login → let access token expire (or force 401 by clearing localStorage access token) → a fetch succeeds after silent refresh; a download also succeeds.

### Step 3: Extract shared pagination footer

Create `frontend/src/components/shared/pagination-footer.tsx` — take the EXACT JSX from `leads/page.tsx:363-391` (the leads copy; they are byte-identical per audit), parametrize props:

```tsx
interface PaginationFooterProps {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}
```

Replace the footer in `leads/page.tsx` and `customers/page.tsx` with `<PaginationFooter ... />`.

**Verify**: typecheck; manual: pagination next/prev on both pages.

### Step 4: `useListQuery` hook

Create `frontend/src/lib/use-list-query.ts` encapsulating the leads/customers pattern (page, search, filters, queryKey/url building) — model it DIRECTLY on `leads/page.tsx:74-83`:

```ts
export function useListQuery<T>(endpoint: string, extraFilters: Record<string, string | undefined>) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  // debounced search enters the queryKey (audit PERF-05 fix lands here naturally)
  const deferredSearch = useDeferredValue(search);
  const url = buildUrl(endpoint, page, deferredSearch, extraFilters);
  const query = useQuery<Paginated<T>>({ queryKey: [endpoint, page, deferredSearch, extraFilters], queryFn: () => apiFetch<Paginated<T>>(url) });
  return { page, setPage, search, setSearch, ...query };
}
```

Adopt in leads + customers pages (replace their inline state blocks). While here, the debounce from PERF-05 comes free — note it.

**Verify**: typecheck + lint; manual: search + paginate both pages; type the search box fast — network requests are debounced (React devtools network tab).

### Step 5: Dead-code sweep (delete only, no logic)

- Remove `useMutation` from the import line in the 6 pages that never use it.
- Remove `logout` destructures in the 8 dashboard pages (Shell owns logout).
- Remove `Mail, Building2, Filter` from leads imports, `Filter, Tag` from customers imports (verify each is truly unused with a quick file search before deleting).
- Delete `toEnglishDigits` from `lib/formatters.ts`.

**Verify**: typecheck + lint exit 0 (lint's unused-vars rule is the guard).

### Step 6: vitest + interceptor tests

1. `npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom`
2. `frontend/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: { environment: "jsdom", globals: true },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
```

3. `package.json` scripts: `"test": "vitest run"`.
4. `frontend/src/lib/__tests__/api.test.ts`:

```ts
/** Token-refresh interceptor (audit TEST-11): the riskiest untested frontend logic. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// api.ts reads localStorage — jsdom provides it.

describe("apiFetch 401 → refresh → retry", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("retries once after a successful refresh", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "valid-refresh");

    let calls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      calls++;
      const auth = (init?.headers as Record<string, string>)?.Authorization ?? "";
      if (url.includes("/auth/refresh")) {
        return new Response(JSON.stringify({ access_token: "new-access", refresh_token: "new-refresh" }), { status: 200 });
      }
      if (auth === "Bearer expired") {
        return new Response(JSON.stringify({ detail: "unauthorized" }), { status: 401 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }));

    const { apiFetch } = await import("../api");
    const res = await apiFetch("/customers");
    expect(calls).toBe(3); // 401 → refresh → retry
    expect(res).toEqual({ ok: true });
  });

  it("single-flight: two concurrent 401s trigger one refresh", async () => {
    localStorage.setItem("peyvand_access_token", "expired");
    localStorage.setItem("peyvand_refresh_token", "valid-refresh");
    let refreshCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/auth/refresh")) { refreshCalls++; return new Response(JSON.stringify({ access_token: "na", refresh_token: "nr" }), { status: 200 }); }
      return new Response("{}", { status: 401 });
    }));
    const { apiFetch } = await import("../api");
    await Promise.allSettled([apiFetch("/a"), apiFetch("/b")]);
    expect(refreshCalls).toBe(1);
  });

  it("formatMoney: NaN coalesces to 0 and formats toman", async () => {
    const { formatMoney } = await import("../formatters");
    expect(formatMoney(NaN)).toBe(formatMoney(0));
  });
});
```

(Adapt to the real response field names of `/auth/refresh` — read `backend/app/schemas/auth.py:51-61`: `access_token`, `refresh_token`, `token_type`. If `apiFetch` throws on non-2xx instead of returning, adapt assertions to the real contract — READ `api.ts:75-125` first.)

**Verify**: `npm test` → all pass.

### Step 7: Full gates

**Verify**: `npm run typecheck && npm run lint && npm test` → all green. `npm run build` → exit 0.

## Test plan

- The 3 vitest cases (retry, single-flight, formatMoney) are the first frontend unit tests in the repo.
- Typecheck is the compile-time contract guard for the typed pages.
- Manual smoke of leads/customers pagination + search after the extraction.

## Done criteria

- [ ] `lib/types.ts` exists; leads+customers queries typed (no `any` in those two files' query calls)
- [ ] `downloadBlob` gained the failed-refresh fallback (clearTokens + redirect) matching `apiFetch`'s behavior
- [ ] `PaginationFooter` + `useListQuery` adopted in leads/customers; footers byte-identical copies gone
- [ ] Dead imports/exports removed (lint clean)
- [ ] `npm test` green with ≥3 tests; typecheck/lint/build green
- [ ] `plans/README.md` row updated

## STOP conditions

- The refresh response field names differ from `access_token`/`refresh_token` — read `schemas/auth.py` and adapt; if the interceptor contract itself differs from the audit description, report.
- Extraction of the footer/hook reveals the two pages' copies are NOT identical (behavior difference) — STOP and report the difference; do not silently unify.
- vitest + jsdom install fails under the proxy/npm registry constraints — report; the plan can land without tests (steps 1-5) but note it.

## Maintenance notes

- Extend typing progressively: each new page adopts `Paginated<T>` + its response interface; the goal is zero `apiFetch<any>` over time.
- The alert→banner→toast consolidation (TECH-08) is a natural follow-up using `useListQuery` pages as the exemplar.
- SEC-12 (refresh in HttpOnly cookie) will rewrite parts of `api.ts` — the extracted `doRefreshToken` makes that change smaller.
