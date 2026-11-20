# Plan 028: Shared form fields (Phone/Email/Money) + single source for status/role label maps

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20 (the tree has plan-024..027 work ahead of commit `63faedc`). Re-open every "Current state" file and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW (extraction of near-identical blocks; no payload/API changes)
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: working tree of 2026-11-20 (uncommitted plan-024..027 work ahead of commit `63faedc`)

## Why this matters

The same ~30-line phone input block (onChange normalize + onPaste normalize + length-check validation + error `<p>`) and ~20-line email block (onChange validate + error `<p>`) are copy-pasted in **three files**, and the lead-status label map is defined **twice** with identical content. Any future change to validation UX must be replicated in 3 places and will drift. Shared `<PhoneField>`/`<EmailField>`/`<MoneyField>` components and one label-map module collapse ~150 duplicated lines to ~40 and give one place to change.

## Current state

- `frontend/src/app/(dashboard)/leads/page.tsx:509-541` — phone input block: `Input` with `onChange` → `normalizePhone`, `onPaste` → preventDefault + normalize, 11-length check, error `<p>` "شماره باید ۱۱ رقم باشد"; email block `:543-567`
- `frontend/src/app/(dashboard)/customers/page.tsx:400-432` — same phone block; email block `:434-456`
- `frontend/src/components/customers/customer-profile-sheet.tsx:380-410` — same phone block; email block `:412-433`
- `frontend/src/app/(dashboard)/leads/page.tsx:186-192` — `statusLabelMap`:
  ```ts
  const statusLabelMap: Record<string, { label: string; variant: "default" | "secondary" | "accent" | "success" | "warning" | "destructive" }> = {
    new: { label: "جدید", variant: "accent" },
    contacted: { label: "تماس اولیه", variant: "secondary" },
    qualified: { label: "واجد شرایط", variant: "warning" },
    converted: { label: "تبدیل شده", variant: "success" },
    lost: { label: "رد شده", variant: "destructive" },
  };
  ```
- `frontend/src/app/(dashboard)/leads/page.tsx:194-199` — `priorityLabelMap`:
  ```ts
  const priorityLabelMap: Record<string, { label: string; color: string }> = {
    urgent: { label: "فوری", color: "text-red-600 bg-red-500/10 border-red-500/20" },
    high: { label: "بالا", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" },
    medium: { label: "متوسط", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" },
    low: { label: "پایین", color: "text-slate-600 bg-slate-500/10 border-slate-500/20" },
  };
  ```
- `frontend/src/app/(dashboard)/dashboard/page.tsx:28-34` — `leadStatusMap`: identical content to leads' `statusLabelMap`
- `frontend/src/components/layout/shell.tsx:70-74` — `roleLabelMap`:
  ```ts
  const roleLabelMap: Record<string, string> = {
    admin: "مدیر سیستم",
    sales_manager: "مدیر فروش",
    sales_agent: "کارشناس فروش",
  };
  ```
- `frontend/src/app/(dashboard)/dashboard/page.tsx:74-79` — inline role-label ternary with the same three Persian labels
- Money input pattern — `frontend/src/app/(dashboard)/pipeline/page.tsx:418-429` and `frontend/src/components/deals/deal-sheet.tsx:251-262`:
  ```tsx
  <Input
    type="text"
    inputMode="numeric"
    dir="ltr"
    value={value ? toPersianDigits(value.toLocaleString("en-US")) : ""}
    onChange={(e) => {
      const rawDigits = parsePersianDigits(e.target.value);
      setValue(Number(rawDigits) || 0);
    }}
    required
  />
  ```
- Exemplar for shared components: `frontend/src/components/shared/pagination-footer.tsx` — props interface + direct JSX, no abstraction beyond props. Match it.
- Helpers already exist: `frontend/src/lib/validations.ts` (`validateIranianPhone`, `normalizePhone`, `validateEmail`), `frontend/src/lib/formatters.ts` (`toPersianDigits`, `parsePersianDigits`, `formatMoney`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass (existing suites + 1 new) |

## Scope

**In scope** (the only files you should modify):
- `frontend/src/components/shared/phone-field.tsx` (create)
- `frontend/src/components/shared/email-field.tsx` (create)
- `frontend/src/components/shared/money-field.tsx` (create)
- `frontend/src/lib/label-maps.ts` (create)
- `frontend/src/lib/__tests__/label-maps.test.ts` (create)
- `frontend/src/app/(dashboard)/leads/page.tsx`
- `frontend/src/app/(dashboard)/customers/page.tsx`
- `frontend/src/app/(dashboard)/dashboard/page.tsx` (map import + role ternary)
- `frontend/src/app/(dashboard)/pipeline/page.tsx` (money field only)
- `frontend/src/components/customers/customer-profile-sheet.tsx`
- `frontend/src/components/deals/deal-sheet.tsx` (money field only)
- `frontend/src/components/layout/shell.tsx` (role map import only)

**Out of scope** (do NOT touch):
- `frontend/src/lib/validations.ts` — validators are correct; only call sites move.
- `frontend/src/app/(auth)/login/page.tsx` — its hand-rolled validation is plan 031's scope.
- Lead-convert dialog, calendar, campaigns, automations, trash, reporting pages.
- Any change to POST/PATCH payload shapes — the extracted fields produce the same values.
- The `priorityLabelMap` color classes (raw Tailwind palette) — plan 031 handles raw colors; keep classes as-is when moving.

## Git workflow

- Branch `advisor/028-shared-form-fields`, commit per step. Message style from `git log`: `refactor:`/`test:` prefixes, e.g. `refactor: extract shared PhoneField/EmailField/MoneyField from three form pages`.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: `lib/label-maps.ts` — single source of label maps

Create `frontend/src/lib/label-maps.ts` with exactly this content (moved verbatim from the cited locations):

```ts
// Single source for Persian label maps (was duplicated in leads/dashboard/shell).
export type LeadBadgeVariant = "default" | "secondary" | "accent" | "success" | "warning" | "destructive";

export const LEAD_STATUS_MAP: Record<string, { label: string; variant: LeadBadgeVariant }> = {
  new: { label: "جدید", variant: "accent" },
  contacted: { label: "تماس اولیه", variant: "secondary" },
  qualified: { label: "واجد شرایط", variant: "warning" },
  converted: { label: "تبدیل شده", variant: "success" },
  lost: { label: "رد شده", variant: "destructive" },
};

export const LEAD_PRIORITY_MAP: Record<string, { label: string; color: string }> = {
  urgent: { label: "فوری", color: "text-red-600 bg-red-500/10 border-red-500/20" },
  high: { label: "بالا", color: "text-amber-600 bg-amber-500/10 border-amber-500/20" },
  medium: { label: "متوسط", color: "text-blue-600 bg-blue-500/10 border-blue-500/20" },
  low: { label: "پایین", color: "text-slate-600 bg-slate-500/10 border-slate-500/20" },
};

export const ROLE_LABEL_MAP: Record<string, string> = {
  admin: "مدیر سیستم",
  sales_manager: "مدیر فروش",
  sales_agent: "کارشناس فروش",
};
```

Then:
1. `leads/page.tsx` — delete local `statusLabelMap` and `priorityLabelMap`; import `LEAD_STATUS_MAP`/`LEAD_PRIORITY_MAP`; replace the 3 usages (`:174`, `:325`, `:329`).
2. `dashboard/page.tsx` — delete local `leadStatusMap` (`:28-34`); import `LEAD_STATUS_MAP`; replace usage at `:205`. Replace the inline role ternary (`:74-79`) with `ROLE_LABEL_MAP[user?.role || ""] || user?.role`.
3. `shell.tsx` — delete local `roleLabelMap` (`:70-74`); import `ROLE_LABEL_MAP`; replace the 2 usages (`:141`, `:230`).

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 2: `<PhoneField>` shared component

Create `frontend/src/components/shared/phone-field.tsx` — take the leads copy (`leads/page.tsx:504-541`, the most complete: has the ۱۱ رقم hint span) as the base:

```tsx
"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { normalizePhone, validateIranianPhone } from "@/lib/validations";

interface PhoneFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  hint?: string; // e.g. "۱۱ رقم"
  required?: boolean;
}

/** Phone input with shared normalize-on-type/paste + length validation. */
export function PhoneField({ value, onChange, label = "شماره تماس (موبایل یا خط ثابت با پیش‌شماره)", hint = "۱۱ رقم", required }: PhoneFieldProps) {
  const [error, setError] = useState<string | null>(null);

  const applyClean = (clean: string) => {
    onChange(clean);
    if (clean.length === 11) {
      const res = validateIranianPhone(clean);
      setError(res.isValid ? null : res.error || null);
    } else if (clean.length > 0) {
      setError("شماره باید ۱۱ رقم باشد");
    } else {
      setError(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-foreground flex items-center justify-between">
        <span>{label}</span>
        {hint && <span className="text-[10px] text-muted-foreground font-normal">{hint}</span>}
      </label>
      <Input
        type="tel"
        dir="ltr"
        maxLength={11}
        value={value}
        onChange={(e) => applyClean(normalizePhone(e.target.value))}
        onPaste={(e) => {
          e.preventDefault();
          applyClean(normalizePhone(e.clipboardData.getData("text")));
        }}
        placeholder="09121234567 یا 02188888888"
        className={error ? "border-destructive focus-visible:ring-destructive" : ""}
        required={required}
      />
      {error && <p className="text-[11px] font-bold text-destructive">{error}</p>}
    </div>
  );
}
```

Then replace the three call-site blocks:
1. `leads/page.tsx:504-541` → `<PhoneField value={leadPhone} onChange={setLeadPhone} required />`
2. `customers/page.tsx:395-432` → `<PhoneField value={custPhone} onChange={setCustPhone} required />`
3. `customer-profile-sheet.tsx:375-410` → `<PhoneField value={phone} onChange={setPhone} label="شماره تلفن همراه یا ثابت" required />`

Remove now-unused local `phoneError` state and the `setPhoneError` calls in each file's submit handler (keep the submit-handler validation call itself — it's the trust-boundary check; just drop the duplicated UI-state wiring by calling `setError`-equivalent logic: submit handlers keep `validateIranianPhone(phone)` and on failure set their form error, as they do today).

**Verify**: `cd frontend && npm run typecheck` → exit 0; manual: typing and pasting `+98 912 345 6789` in all three forms normalizes to `09123456789` and shows the red error for a short number.

### Step 3: `<EmailField>` shared component

Create `frontend/src/components/shared/email-field.tsx`, same pattern:

```tsx
"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { validateEmail } from "@/lib/validations";

interface EmailFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  required?: boolean;
}

/** Email input with shared validate-on-type + error display. */
export function EmailField({ value, onChange, label = "پست الکترونیکی", required }: EmailFieldProps) {
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-foreground">{label}</label>
      <Input
        type="email"
        dir="ltr"
        value={value}
        onChange={(e) => {
          const val = e.target.value;
          onChange(val);
          if (val.trim()) {
            const res = validateEmail(val);
            setError(res.isValid ? null : res.error || null);
          } else {
            setError(null);
          }
        }}
        className={error ? "border-destructive focus-visible:ring-destructive" : ""}
        required={required}
      />
      {error && <p className="text-[11px] font-bold text-destructive">{error}</p>}
    </div>
  );
}
```

Replace the three call-site blocks (same three files as Step 2), removing local `emailError` state. Keep the submit-handler `validateEmail` guards.

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 4: `<MoneyField>` shared component

Create `frontend/src/components/shared/money-field.tsx`:

```tsx
"use client";

import React from "react";
import { Input } from "@/components/ui/input";
import { toPersianDigits, parsePersianDigits, formatMoney } from "@/lib/formatters";

interface MoneyFieldProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  required?: boolean;
}

/** Toman amount input: Persian-digit display, ASCII digits in state, live equivalent. */
export function MoneyField({ value, onChange, label = "ارزش معامله (تومان)", required }: MoneyFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-foreground">{label}</label>
      <Input
        type="text"
        inputMode="numeric"
        dir="ltr"
        value={value ? toPersianDigits(value.toLocaleString("en-US")) : ""}
        onChange={(e) => onChange(Number(parsePersianDigits(e.target.value)) || 0)}
        required={required}
      />
      {value > 0 && (
        <p className="text-[11px] font-bold text-muted-foreground bg-muted/60 px-3 py-1.5 rounded-xl flex items-center justify-between">
          <span>معادل:</span>
          <span className="text-foreground">{formatMoney(value)}</span>
        </p>
      )}
    </div>
  );
}
```

Replace:
1. `pipeline/page.tsx:414-436` → `<MoneyField value={newDealValue} onChange={setNewDealValue} required />`
2. `deal-sheet.tsx:249-268` → `<MoneyField value={value} onChange={setValue} required />`

Note: pipeline's copy has `placeholder="۰"` and deal-sheet's has none — pass `placeholder` through as an optional prop if you want to preserve both exactly; either way is acceptable, but typecheck must stay green.

**Verify**: `cd frontend && npm run typecheck` → exit 0; manual: entering `۱۸۵۰۰۰۰۰۰` shows `۱۸۵٬۰۰۰٬۰۰۰` in the field and the equivalent line.

### Step 5: label-map unit test

Create `frontend/src/lib/__tests__/label-maps.test.ts` modeled on `frontend/src/lib/__tests__/validations.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { LEAD_STATUS_MAP, LEAD_PRIORITY_MAP, ROLE_LABEL_MAP } from "../label-maps";

describe("label maps", () => {
  it("covers all lead statuses the backend enum produces", () => {
    expect(Object.keys(LEAD_STATUS_MAP).sort()).toEqual(["contacted", "converted", "lost", "new", "qualified"]);
  });

  it("covers all lead priorities", () => {
    expect(Object.keys(LEAD_PRIORITY_MAP).sort()).toEqual(["high", "low", "medium", "urgent"]);
  });

  it("covers all user roles", () => {
    expect(Object.keys(ROLE_LABEL_MAP).sort()).toEqual(["admin", "sales_agent", "sales_manager"]);
  });
});
```

(If a STOP-condition check reveals the backend enums differ, adjust the test to the backend's `app/models/lead.py` and `app/models/user.py` enums — the test is the drift guard.)

**Verify**: `cd frontend && npm test` → all pass including 3 new tests.

## Test plan

- New file `frontend/src/lib/__tests__/label-maps.test.ts` (3 tests, see Step 5) — structural pattern: `frontend/src/lib/__tests__/validations.test.ts`.
- Existing suites (`api.test.ts`, `validations.test.ts`) must keep passing.
- Manual smoke per Steps 2-4 verify lines (forms create/edit still normalize and validate).
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0, including `label-maps.test.ts`
- [ ] `grep -rn "statusLabelMap\|leadStatusMap" frontend/src` returns no matches (only `LEAD_STATUS_MAP` remains)
- [ ] `grep -rn "شماره باید ۱۱ رقم باشد" frontend/src` returns exactly 1 match (`phone-field.tsx`)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The code at the cited locations doesn't match the excerpts (drift).
- A call-site block differs materially from the others in a way the shared component can't cover with a prop (e.g. different validation rules) — report the diff instead of forcing it.
- Submit handlers in any of the three forms rely on `phoneError`/`emailError` state beyond rendering the error `<p>` (i.e. removing the state breaks submit gating).
- `npm test` reveals the label-map keys don't match the backend enums — report the actual backend enum values rather than guessing.

## Maintenance notes

- When the backend adds a lead status/priority or role, update `lib/label-maps.ts` — the unit test will fail loudly if the UI map misses a value.
- `<PhoneField>` is the single place to change phone-validation UX (e.g. live formatter) — don't reintroduce local copies.
- Reviewer should scrutinize: the three form submit handlers still validate before POST (defense at the trust boundary), and no payload field changed.
