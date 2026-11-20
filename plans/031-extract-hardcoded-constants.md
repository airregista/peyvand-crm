# Plan 031: Extract hardcoded constants (FX rates, OTP timer, page sizes) + standardize login validation + kill the fake shell user

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20 (the tree has plan-024..027 work ahead of commit `63faedc`). Re-open every "Current state" file and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (constants extraction + one validation swap; the login validation change is behavior-visible but uses the existing tested helper)
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: working tree of 2026-11-20 (uncommitted plan-024..027 work ahead of commit `63faedc`)

## Why this matters

Magic numbers and fake data live in production code: the USD/EUR conversion rates (65000/70000) are buried in a formatter with no comment on where they come from; the OTP resend timer (120s) is hardcoded three times in the login page while the backend exposes `OTP_TTL_SECONDS`; page sizes (12/50/5) are scattered; `shell.tsx` carries a **fake default user with a dev phone number** (`09121234567`) that renders if a caller forgets the prop; and the login page hand-rolls a phone check that rejects valid landline-free inputs the shared, tested `validateIranianPhone` accepts. None of these are crashes — they are silent inconsistencies that cost real debugging time (e.g. the FX rate drifting from reality with no single place to update).

## Current state

- `frontend/src/lib/formatters.ts:29-40` — `formatMoney`:
  ```ts
  if (currency === "USD") {
    const usd = Math.round(num / 65000);
    return `${toPersianDigits(usd.toLocaleString("en-US"))} دلار`;
  }
  if (currency === "EUR") {
    const eur = Math.round(num / 70000);
    return `${toPersianDigits(eur.toLocaleString("en-US"))} یورو`;
  }
  ```
- `frontend/src/app/(auth)/login/page.tsx`:
  - `:16` `const [timer, setTimer] = useState(120);`
  - `:48` `setTimer(120);` (after successful OTP request)
  - `:99` `setTimer(120);` (resend)
  - `:35-39` hand-rolled phone validation:
    ```ts
    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone.startsWith("09") || cleanPhone.length !== 11) {
      setError("شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");
      return;
    }
    ```
  - `:61-64` OTP length check `code.length !== 5` — keep (matches backend's 5-digit OTP).
- `frontend/src/lib/use-list-query.ts:14` — `` url = `${endpoint}?page=${page}&page_size=12` ``
- `frontend/src/app/(dashboard)/pipeline/page.tsx:70` — `apiFetch<any>("/customers?page=1&page_size=50")`
- `frontend/src/app/(dashboard)/dashboard/page.tsx:54` — `apiFetch<any>("/leads?page=1&page_size=5")`
- `frontend/src/components/layout/shell.tsx:51-56` — fake default user:
  ```tsx
  export function Shell({
    children,
    user = { fullName: "مدیر سیستم", role: "admin", phone: "09121234567" },
    onLogout,
    onOpenAiAssistant,
  }: ShellProps) {
  ```
- Backend exposes TTL: `backend/app/core/config.py:17` — `OTP_TTL_SECONDS: int = 120` (frontend has no /config endpoint; do NOT add one — see Step 3 note).
- Text-level hardcodes that merely restate backend constants (automations "سقف عمق: ۳ لایه" `automations/page.tsx:270`; trash "نگهداری ۳۰ روزه" `trash/page.tsx:120`): leave as display copy — they are user-facing sentences, not logic. Record as considered-and-rejected.
- Palette colors (`text-red-600` etc. in `leads/page.tsx:194-198` and spot usages in calendar/dashboard/reporting): move verbatim into label-maps (plan 028 already does); a full design-token pass is out of scope here (record in rejected).
- `shell.tsx` renders `user?.fullName?.slice(0, 1) || "ک"` etc. — after removing the default, `user` may be `null` while auth boots; verify the guards hold (they use `?.` already).
- Where Shell is used: `frontend/src/app/(dashboard)/layout.tsx` passes real user/auth props (read it before editing).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass incl. new constants test |
| Backend tests | `cd backend && python -m pytest tests/ -q` | green (unchanged, sanity) |

## Scope

**In scope** (the only files you should modify):
- `frontend/src/lib/constants.ts` (create)
- `frontend/src/lib/formatters.ts`
- `frontend/src/app/(auth)/login/page.tsx`
- `frontend/src/lib/use-list-query.ts`
- `frontend/src/app/(dashboard)/pipeline/page.tsx` (page_size constant import only)
- `frontend/src/app/(dashboard)/dashboard/page.tsx` (page_size constant import only)
- `frontend/src/components/layout/shell.tsx` (remove default user)
- `frontend/src/app/(dashboard)/layout.tsx` (if Shell's props need a required-user adjustment)
- `frontend/src/lib/__tests__/constants.test.ts` (create)

**Out of scope** (do NOT touch):
- `backend/app/core/config.py` — the backend is the source of truth; do not add an endpoint to expose OTP_TTL (frontend caches its own constant; see Step 3).
- `automations/page.tsx` / `trash/page.tsx` display copy (۳ لایه / ۳۰ روزه) — user-facing sentences.
- Raw Tailwind palette colors beyond what plan 028 already moves.
- `deal-sheet.tsx` / `customer-profile-sheet.tsx` (plan 029/030 territory).
- The OTP length check (5 digits) — correct as-is.

## Git workflow

- Branch `advisor/031-constants-and-login-validation`, commit per step. Style: `refactor:`/`fix:` prefixes.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: `lib/constants.ts` — named constants

Create `frontend/src/lib/constants.ts`:

```ts
// Frontend constants. Keep in sync with backend/app/core/config.py where noted.

/** Toman per USD — manual rate, update alongside EUR; last reviewed 2026-11-20. */
export const TOMAN_PER_USD = 65000;
/** Toman per EUR — manual rate; shortcut: no live FX source exists yet, update when one is added. */
export const TOMAN_PER_EUR = 70000;

/** OTP resend countdown shown on the login page (seconds).
 * shortcut: duplicated from backend OTP_TTL_SECONDS (120) — no /config endpoint exists; if the backend TTL changes, update here too. */
export const OTP_RESEND_SECONDS = 120;

/** Default page size for paginated list views (backend PaginatedResponse caps page_size). */
export const LIST_PAGE_SIZE = 12;
```

Then wire them:
1. `formatters.ts` — import both rates; `Math.round(num / TOMAN_PER_USD)` and `/ TOMAN_PER_EUR`.
2. `login/page.tsx` — import `OTP_RESEND_SECONDS`; replace the three `120`s (`:16`, `:48`, `:99`).
3. `use-list-query.ts:14` — import `LIST_PAGE_SIZE`; use in `buildUrl`.
4. `pipeline/page.tsx:70` — `` `...?page=1&page_size=50` `` → keep 50 (it's a deliberate "first 50 customers for a dropdown", not a list page); add a one-line comment: `// dropdown feed, not a paginated list — 50 is intentional`. Same for dashboard's `page_size=5` (`// recent-leads preview`). Lazy call: don't force them into the constant; the comment documents the intent.

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 2: Login page → shared validation helper

In `login/page.tsx`:
1. Replace the hand-rolled block (`:35-39`) with the tested helper (the file already imports `normalizePhone` — extend the import):
   ```ts
   import { normalizePhone, validateIranianPhone } from "@/lib/validations";
   // ...
   const cleanPhone = normalizePhone(phone);
   const phoneRes = validateIranianPhone(cleanPhone);
   if (!phoneRes.isValid || phoneRes.type !== "mobile") {
     setError("شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");
     return;
   }
   ```
   The `type !== "mobile"` guard preserves the current "mobile only" rule (validateIranianPhone accepts landlines; the OTP flow is mobile-only). Read `frontend/src/lib/validations.ts` first to confirm the `type` field values (`"mobile" | "landline" | "invalid"`).
2. Use `cleanPhone` for the request body (`:45`) instead of the re-derived value (today it posts `cleanPhone` — keep posting the normalized value).
3. `handleVerifyOtp` posts `phone.trim()` (`:71`) — change it to post the same normalized `phone` state (the state is already normalized on input via `onChange={... setPhone(normalizePhone(...))}` at `:181`; confirm before changing — if state is already clean, leave as-is).

**Verify**: manual: `+98 912 345 6789` in the login phone field → accepted, normalized to `09123456789`; `02188888888` → rejected with the mobile-only message; `0912345` → rejected. Typecheck exit 0.

### Step 3: Kill the fake Shell default user

1. `shell.tsx` — make `user` required (drop the fake default):
   ```tsx
   interface ShellProps {
     children: React.ReactNode;
     user: {
       fullName: string;
       role: string;
       phone: string;
     } | null;
     onLogout?: () => void;
     onOpenAiAssistant?: () => void;
   }
   ```
2. Read `frontend/src/app/(dashboard)/layout.tsx` to see how Shell is fed. It passes the auth-context user; if it maps fields, keep that mapping but pass `user` explicitly with no default. If the auth user is `null` during boot, passing `null` is fine — Shell's render already guards with `?.` and fallback initials (`|| "ک"`).
3. If layout currently relies on the default (i.e. passes nothing), pass `{ fullName: user?.fullName ?? "", role: user?.role ?? "", phone: user?.phone ?? "" }`.

**Verify**: `cd frontend && npm run typecheck` → exit 0; manual: login flow renders Shell with the real name; `grep -n "09121234567" frontend/src/components/layout/shell.tsx` → no matches.

### Step 4: Constants smoke test

Create `frontend/src/lib/__tests__/constants.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { TOMAN_PER_USD, TOMAN_PER_EUR, OTP_RESEND_SECONDS, LIST_PAGE_SIZE } from "../constants";

describe("shared constants", () => {
  it("keeps FX rates and OTP timer in sane ranges", () => {
    expect(TOMAN_PER_USD).toBeGreaterThan(10000);
    expect(TOMAN_PER_EUR).toBeGreaterThan(TOMAN_PER_USD);
    expect(OTP_RESEND_SECONDS).toBe(120); // sync with backend OTP_TTL_SECONDS
    expect(LIST_PAGE_SIZE).toBeGreaterThan(0);
  });
});
```

And a formatter regression (append to the constants test or `validations.test.ts`-style file):

```ts
import { formatMoney } from "../formatters";
it("formatMoney converts via the named rates", () => {
  expect(formatMoney(65000000, "USD")).toBe("۱٬۰۰۰ دلار");
  expect(formatMoney(140000000, "EUR")).toBe("۲٬۰۰۰ یورو");
  expect(formatMoney(1000000)).toBe("۱٬۰۰۰٬۰۰۰ تومان");
});
```

(Adjust the expected strings to the actual `toPersianDigits`/`toLocaleString("en-US")` output — run once and pin the real values; the point is that changing a rate now breaks a visible test.)

**Verify**: `cd frontend && npm test` → all pass including the new tests.

## Test plan

- New: `frontend/src/lib/__tests__/constants.test.ts` (ranges + pinned formatMoney outputs).
- Existing suites keep passing.
- Manual smoke: login validation cases (Step 2 verify), shell renders real user.
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0, including `constants.test.ts`
- [ ] `grep -n "65000\|70000" frontend/src/lib/formatters.ts` → no magic numbers (only the imported names)
- [ ] `grep -rn "120" frontend/src/app/(auth)/login/page.tsx` → no bare timer literals (only `OTP_RESEND_SECONDS`)
- [ ] `grep -n "09121234567" frontend/src/components/layout/shell.tsx` → no matches
- [ ] `grep -n 'page_size=12' frontend/src/lib/use-list-query.ts` → no match (constant used instead)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The cited code doesn't match the excerpts (drift — e.g. plan 029 already touched login/page.tsx inputs; take the post-029 state as base).
- `validateIranianPhone` in the live `validations.ts` has no `type` field or uses different values — report the actual shape rather than guessing.
- `(dashboard)/layout.tsx` doesn't render Shell with a user prop (i.e. the fake default was load-bearing) — report the actual wiring.
- Changing the phone state normalization in `handleVerifyOtp` would alter what the backend receives (compare with `backend/app/api/auth.py` verify endpoint's normalization) — if the backend normalizes anyway, leave the frontend value untouched and note it.
- Any test pins a `formatMoney` output that doesn't match actual runtime output after one run — pin the real value; if the real value exposes a bug in `formatMoney` (wrong grouping character etc.), STOP and report instead of fixing the formatter here.

## Maintenance notes

- When a live FX source exists, `TOMAN_PER_USD`/`TOMAN_PER_EUR` move to an env or backend config — the constant module is the single import to change.
- If the backend ever exposes a `/config` bootstrap endpoint, `OTP_RESEND_SECONDS` should be read from it (the `shortcut:` comment in constants.ts marks this).
- Reviewer should scrutinize: login still rejects landlines (mobile-only rule preserved), and no Shell caller relied on the fake default user for tests (grep for `<Shell` usages).
