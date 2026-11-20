# Plan 029: Replace emojis with lucide icons + raw elements with shadcn ui components

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20 (the tree has plan-024..027 work ahead of commit `63faedc`). Re-open every "Current state" file and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW (visual-only changes; the notification-bell dropdown must not break — it has no Radix primitive, only class changes)
- **Depends on**: none (no file overlap with 028 except leads/page.tsx — merge 028 first or coordinate)
- **Category**: tech-debt / dx
- **Planned at**: working tree of 2026-11-20 (uncommitted plan-024..027 work ahead of commit `63faedc`)

## Why this matters

Three quick-prompt chips in the AI assistant drawer use emojis (🔍 📊 ⏰) while every other icon in the app comes from `lucide-react` — emojis render inconsistently across OS/browser and clash with the icon set. Separately, ~30 raw `<button>` and ~7 raw `<input>` elements bypass the house `ui/button.tsx` and `ui/input.tsx` components, losing built-in focus rings, disabled handling, and the variant system. This plan makes icon usage uniform and routes interactive elements through the design-system components.

## Current state

### Emojis (the only 4 in the codebase)

- `frontend/src/components/assistant/ai-assistant-drawer.tsx:136-153` — quick prompts bar:
  ```tsx
  <button onClick={() => handleQuickPrompt("سرنخ‌های جدید را نشان بده")} className="px-2.5 py-1 rounded-xl bg-muted/50 hover:bg-muted text-muted-foreground whitespace-nowrap">
    🔍 سرنخ‌های جدید
  </button>
  <button ...>📊 آمار درآمد</button>
  <button ...>⏰ ثبت تسک</button>
  ```
- `frontend/src/components/deals/deal-sheet.tsx:107` — toast title: `title: "معامله با موفقیت برنده شد! 🎉"`

(`calendar/page.tsx:71` is a code comment, not UI — leave it.)

### Raw elements vs existing ui components

- `frontend/src/components/ui/button.tsx` — variants: default/accent/destructive/outline/secondary/ghost/link; sizes: default/sm/lg/**icon** (`h-10 w-10 rounded-2xl p-0`). Ghost+icon is exactly what the raw icon buttons reimplement.
- `frontend/src/components/ui/input.tsx` — standard input: `h-11 rounded-2xl border border-input bg-muted/40 px-4 ... focus-visible:ring-2 focus-visible:ring-ring`.
- Raw `<input>` sites:
  - `login/page.tsx:177-192` (phone), `:204-210` (full name), `:246-256` (OTP code) — larger custom heights (h-12/h-14), keep custom classes via Input's className merge
  - `ai-assistant-drawer.tsx:209-215` (chat input)
  - `customers/page.tsx:226-235` (search), `leads/page.tsx:247-256` (search)
  - `lead-convert-dialog.tsx:106-111` (checkbox) — NOTE: no ui/checkbox component exists; leave as-is, see Out of scope
  - `csv-import-dialog.tsx:121-126` (file input) — styled file input; leave as-is, see Out of scope
- Raw `<button>` icon-button sites (the mechanical ones — `h-8 w-8`/`h-9 w-9`/`h-10 w-10` rounded-full icon-only):
  - `deal-sheet.tsx:162-167` (close X)
  - `customer-profile-sheet.tsx:194-206` (delete Trash2, close X)
  - `ai-assistant-drawer.tsx:126-131` (close X)
  - `shell.tsx:146-152` (dark-mode toggle), `:194-199` (mobile close X), `:232-238` (logout), `:249-254` (hamburger menu), `:267-273` (dark-mode toggle)
  - `notification-bell.tsx:44-55` (bell trigger), `:73-78` (dropdown close X)
  - `leads/page.tsx:406-417` (تماس / تایید chips), `automations/page.tsx:222-241` (فعال/غیرفعال toggle chip)
- Raw `<button>` text-button sites (styled like ghost/link Button):
  - `login/page.tsx:159-168` (بازگشت به صفحه ورود — pill primary), `:213-223` (دریافت کد — pill primary), `:267-276` (ارسال مجدد — text-primary link), `:279-289` (تایید و ورود — pill primary)
  - `customer-profile-sheet.tsx:233-252` (tab underline buttons), `:269-301` (نوع تعامل chips)
  - `customers/page.tsx:195-222` (tab chips)
  - `calendar/page.tsx:251-274` (view-mode toggle chips), `:373-378` (+ افزودن)
  - `pipeline/page.tsx:325-351` (stage prev/next mini buttons)
  - `automations/page.tsx:271-276` (حذف قانون text-destructive)
  - `trash/page.tsx:192-203` (حذف دائمی text-destructive)
  - `shell.tsx:124-130` (AI trigger button — has custom gradient, see Step 3 note)

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass |

## Scope

**In scope** (the only files you should modify):
- `frontend/src/components/assistant/ai-assistant-drawer.tsx`
- `frontend/src/components/deals/deal-sheet.tsx`
- `frontend/src/components/customers/customer-profile-sheet.tsx`
- `frontend/src/components/layout/shell.tsx`
- `frontend/src/components/layout/notification-bell.tsx`
- `frontend/src/app/(auth)/login/page.tsx`
- `frontend/src/app/(dashboard)/customers/page.tsx`
- `frontend/src/app/(dashboard)/leads/page.tsx`
- `frontend/src/app/(dashboard)/calendar/page.tsx`
- `frontend/src/app/(dashboard)/automations/page.tsx`
- `frontend/src/app/(dashboard)/pipeline/page.tsx`
- `frontend/src/app/(dashboard)/trash/page.tsx`

**Out of scope** (do NOT touch):
- `frontend/src/components/leads/lead-convert-dialog.tsx` checkbox — no `ui/checkbox.tsx` exists and adding a Radix dependency is a separate decision; leave the raw checkbox.
- `frontend/src/components/shared/csv-import-dialog.tsx` file input — the `file:` pseudo-class styling is a deliberate pattern; leave it.
- `frontend/src/components/ui/*` — do not modify the primitives; only consume them.
- Adding `ui/sheet.tsx` or `ui/dropdown-menu.tsx` — plan 030 (Sheet) covers drawers; the bell dropdown's behavior stays as-is.
- `calendar/page.tsx:71` comment (contains an arrow char — it's a comment, not UI).

## Git workflow

- Branch `advisor/029-icons-and-primitives`, commit per step. Style: `refactor:`/`fix:`/`style:` prefixes.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Emojis → lucide icons

In `ai-assistant-drawer.tsx`:
1. Add to the lucide import: `Search`, `BarChart3`, `Clock` (already imports Sparkles, X, Send, Bot, UserIcon, RefreshCw, HelpCircle).
2. Replace the three chip contents (`:136-153`), adding `className="inline h-3 w-3"` icons before the text:

```tsx
<button onClick={() => handleQuickPrompt("سرنخ‌های جدید را نشان بده")} className="...">
  <Search className="inline h-3 w-3" /> سرنخ‌های جدید
</button>
<button ...><BarChart3 className="inline h-3 w-3" /> آمار درآمد</button>
<button ...><Clock className="inline h-3 w-3" /> ثبت تسک</button>
```

3. In `deal-sheet.tsx:107` change the toast title to `"معامله با موفقیت برنده شد"` (drop the 🎉 — the toast already renders a success icon).

**Verify**: `grep -rPn "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}\x{FE0F}]" frontend/src --include=*.tsx` → no matches in JSX text (the calendar comment may remain).

### Step 2: Raw `<input>` → `<Input>` where the ui component fits

1. Search bars — `customers/page.tsx:226` and `leads/page.tsx:247`: replace `<input` with `<Input`, drop the duplicated base classes, keep the page-specific ones:

```tsx
<Input
  type="text"
  value={search}
  onChange={...}
  placeholder="جستجو در مخاطبان..."
  className="h-10 bg-muted/40 ps-9 pe-4"
/>
```

(the Input primitive already provides `h-11 rounded-2xl border border-input bg-muted/40 px-4 font-bold focus-visible:ring-2`; the className merge via `cn`/tailwind-merge lets overrides like `h-10 ps-9` win — keep `ps-9` for the absolute Search icon).

2. Chat input — `ai-assistant-drawer.tsx:209`: same swap; keep `h-11 rounded-2xl px-4` overrides.
3. Login page — `login/page.tsx:177,204,246`: swap to `<Input>` keeping the custom height/alignment classes (`h-12 text-center text-base tracking-wider`, `h-12`, `h-14 text-2xl tracking-widest`) in `className`.

**Verify**: `cd frontend && npm run typecheck` → exit 0; `grep -n "<input" frontend/src -r --include=*.tsx` → only `lead-convert-dialog.tsx` (checkbox), `csv-import-dialog.tsx` (file), and `components/ui/input.tsx` remain.

### Step 3: Raw `<button>` → `<Button>` — mechanical sites

Use the primitive's existing variants; do not invent new ones:

1. **Icon buttons** (close/delete/toggle/menu) → `Button variant="ghost" size="icon"` + a `h-8 w-8`/`h-9 w-9` className override as the original sizing:
   - deal-sheet `:162`, customer-profile-sheet `:194,201`, ai-assistant-drawer `:126`, shell `:146,194,232,249,267`, notification-bell `:44,73`
   - Example (deal-sheet close):
     ```tsx
     <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8 rounded-full text-muted-foreground" aria-label="بستن">
       <X className="h-5 w-5" />
     </Button>
     ```
   - Keep each button's `title` attribute. Add `aria-label` where the original had only `title` (accessibility parity is required, don't drop it).
   - notification-bell's trigger keeps its border + badge child: `className="relative border border-border"`.
   - Destructive icon buttons (customer-profile-sheet Trash2 `:194`, shell logout `:154,232`) → keep `text-destructive hover:bg-destructive/10` in className.
2. **Text-chip buttons** → `Button variant="ghost"` or `variant="outline"` with size="sm" plus the chip classes:
   - leads `:406,412` (تماس ghost, تایید outline with amber classes kept in className)
   - automations `:222` (active/inactive toggle — keep the conditional emerald/muted classes)
   - customers tabs `:195,209`, customer-profile-sheet interaction chips `:269,280,291`, calendar view-mode `:251,263` — these have active/inactive conditional styling; convert to `Button` keeping the conditional className. If a conditional produces `bg-primary text-primary-foreground`, that is what `variant="default"` renders — prefer variant when the classes match, className otherwise.
3. **Login CTAs** `:159,213,279` → `<Button size="lg" className="w-full rounded-full">` (Button's `lg` size is `min-h-[48px] rounded-full px-8` — exactly these buttons). Keep the loading spinner branch inside.
4. **Text-destructive links-as-buttons** (automations `:271`, trash `:192`) → `Button variant="ghost"` + `text-destructive font-bold hover:underline` className, `size="sm"`.
5. **pipeline stage arrows** `:325,339` → `Button variant="secondary" size="icon"` with `h-6 w-6 rounded-lg` override. NOTE: these sit inside a clickable deal card and rely on the parent's `onClick={(e) => e.stopPropagation()}` wrapper (pipeline `:320-323`) — do not alter that wrapper.
6. **calendar + افزودن** `:373` → `Button variant="ghost" size="sm"` + `text-[10px] text-muted-foreground`.
7. **shell AI trigger** `:124` — keep it a raw `<button>`: its gradient + min-h-[44px] + full-width layout has no Button variant equivalent, and forcing className overrides on every axis is uglier than the raw element. Add a one-line comment: `// raw: gradient CTA without a Button-variant equivalent`.
8. **customer-profile-sheet tabs** `:233,243` — keep raw `<button>`: the `after:` underline pseudo-element pattern isn't reachable through Button. Same one-line comment exception.

**Verify**: `cd frontend && npm run typecheck` → exit 0 and `cd frontend && npm run lint` → exit 0.

### Step 4: Visual smoke + regression

1. Run the app (`cd frontend && npm run dev`) and check in browser:
   - Login page: both CTAs look as before (pill, full-width), OTP resend appears when timer hits 0.
   - Leads page: تماس/تایид chips still fire status change; search input still positions the Search icon correctly.
   - Shell: dark-mode toggle still toggles the `dark` class; mobile drawer opens/closes.
   - Notification bell: dropdown still opens over the header (z-index unchanged), badge still overlays.
   - AI assistant: quick-prompt chips show icons, not emojis.
2. `cd frontend && npm test` → all pass.

**Verify**: typecheck + lint + test all exit 0.

## Test plan

- No new unit tests — this is a mechanical refactor with no logic change; vitest suites (`api.test.ts`, `validations.test.ts`) must keep passing.
- Manual smoke is the gate (Step 4 list) — the notification-bell dropdown and login CTAs are the two spots where class merging could regress layout.
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0
- [ ] `grep -rPn "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}\x{FE0F}]" frontend/src --include=*.tsx` → no JSX-text matches
- [ ] `grep -rn "<input" frontend/src --include=*.tsx` → matches only in `ui/input.tsx`, `lead-convert-dialog.tsx`, `csv-import-dialog.tsx`
- [ ] `grep -rn "🎉" frontend/src` → no matches
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The cited code doesn't match the excerpts (drift — e.g. plan 028 already rewrote leads/page.tsx form blocks; coordinate rather than re-checking out).
- Converting a raw button to `<Button>` changes its behavior (e.g. `type` default: raw buttons inside forms default to `submit` — a raw `<button>` inside a `<form>` that relies on that default MUST become `<Button type="submit">`, and any raw `<button>` NOT meant to submit inside a form needs `type="button"`; if the Button primitive's default type differs from the original element's, report it instead of silently changing submit semantics).
- A class-merge produces visually broken spacing you cannot resolve with className overrides — report the specific site.
- The lucide icon import names `Search`/`BarChart3`/`Clock` collide with existing imports in the file — resolve locally; if the collision is with a page-level re-export, report.

## Maintenance notes

- Future icon additions should use lucide only — a reviewer should reject emoji text in JSX.
- When `ui/checkbox.tsx` or `ui/sheet.tsx` are added later, the two raw inputs in `lead-convert-dialog.tsx` and the shell AI button are their first consumers.
- Reviewer should scrutinize: no `type="submit"` semantics changed on form CTAs (login submit, drawer send, dialog submits).
