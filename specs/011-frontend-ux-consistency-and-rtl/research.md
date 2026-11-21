# Research: Frontend UX Consistency, Component Deduplication, and RTL Fixes (Wave 7)

**Feature**: `011-frontend-ux-consistency-and-rtl`
**Status**: Resolved
**Date**: 2026-11-20

---

## 1. Direction Provider & Radix Select RTL (Plan 033)

### Decision
Register `@radix-ui/react-direction@1.2.0` in `frontend/package.json`, mount `<DirectionProvider dir="rtl">` at the root layout (`frontend/src/app/layout.tsx`) wrapping the entire provider tree, and update `frontend/src/components/ui/select.tsx` trigger styling from `[&>span]:text-center` to `[&>span]:text-start`.

### Rationale
- Radix UI primitives (notably `@radix-ui/react-select`) do **not** inspect the DOM `dir="rtl"` attribute. They rely strictly on React context via `useDirection(localDir)`, falling back to `"ltr"` when `DirectionContext` is absent.
- Without `DirectionProvider`, all 17 Radix Select dropdowns across deals, pipeline, calendar, campaigns, leads, and automations calculate positioning offsets from the left edge and force center/left text alignment.
- `@radix-ui/react-direction@1.2.0` is already physically present in `frontend/node_modules` (as a transitive dependency of `react-select`). Registering it in `package.json` requires zero new npm downloads.
- Changing `[&>span]:text-center` to `[&>span]:text-start` in `SelectTrigger` immediately aligns selected values and placeholders to the right in RTL mode, while preserving flex grow and line clamping.
- Root layout mounting ensures all current and future portals/dialogs inherit the RTL context automatically with zero per-call-site boilerplate.

### Alternatives Considered
- *Add `dir="rtl"` attribute to every `<Select>` call site*: Rejected. Requires editing 17 files, adds boilerplate, easily forgotten on future pages, and does not fix internal Radix offset math without context provider.
- *Write custom dropdown components*: Rejected. Violates Constitution Principle II and Principle VI (Ponytail); Radix Select is already accessible, keyboard-friendly, and integrated.

---

## 2. Shared Form Fields & Centralized Label Maps (Plan 028)

### Decision
Extract the duplicated 30-line phone validation/normalization block, 20-line email block, and formatted money input into three lightweight, controlled components in `frontend/src/components/shared/`:
1. `PhoneField` (`phone-field.tsx`): Normalizes Persian/Arabic digits, strips invalid characters on paste/change, enforces 11-digit Iranian mobile length, and renders localized Persian error messages.
2. `EmailField` (`email-field.tsx`): Wraps shadcn `Input`, runs `validateEmail`, and provides instant error feedback.
3. `MoneyField` (`money-field.tsx`): Normalizes Persian digits, parses numeric values, and formats with Persian thousands separators (`toLocaleString("en-US")` converted to Persian numerals).

Consolidate `statusLabelMap`, `priorityLabelMap`, and `roleLabelMap` into `frontend/src/lib/label-maps.ts`.

### Rationale
- Identical phone and email blocks are currently copy-pasted across `leads/page.tsx`, `customers/page.tsx`, and `customer-profile-sheet.tsx`.
- Money inputs are copy-pasted between `pipeline/page.tsx` and `deal-sheet.tsx`.
- `statusLabelMap` and `leadStatusMap` are duplicated verbatim in `leads/page.tsx` and `dashboard/page.tsx`.
- `roleLabelMap` is duplicated between `shell.tsx` and `dashboard/page.tsx`.
- Centralizing collapses ~150 lines of duplicate logic to reusable primitives that match the pattern of `frontend/src/components/shared/pagination-footer.tsx`.
- Retains existing tested validation functions in `frontend/src/lib/validations.ts` without modifying backend API contracts.

### Alternatives Considered
- *Use react-hook-form + zod schemas everywhere*: Deferred. Current pages use controlled component state (`value` / `onChange`). Refactoring entire pages to react-hook-form would create an unnecessarily large diff (violating Principle VI). Controlled field components drop in with minimal lines changed.
- *Leave copy-pasted blocks*: Rejected. Causes validation and styling drift whenever validation rules or badge styles are updated.

---

## 3. Production Constants, Standardized Login Validation, and Nullable Shell User (Plan 031)

### Decision
Create `frontend/src/lib/constants.ts` holding:
- `USD_TO_IRR_RATE = 65000`
- `EUR_TO_IRR_RATE = 70000`
- `OTP_RESEND_DELAY_SECONDS = 120`
- `DEFAULT_PAGE_SIZE = 12`
- `PIPELINE_CUSTOMERS_PAGE_SIZE = 50`
- `DASHBOARD_LEADS_PAGE_SIZE = 5`

Update `frontend/src/app/(auth)/login/page.tsx` to use `validateIranianPhone` and `OTP_RESEND_DELAY_SECONDS`.
Remove default mock user prop (`09121234567`) in `frontend/src/components/layout/shell.tsx`.

### Rationale
- Conversion rates (65,000 / 70,000) are currently magic numbers buried inside `formatMoney` in `formatters.ts`.
- OTP resend timer (120) is hardcoded in 3 places in `login/page.tsx`.
- Login page currently hand-rolls a phone regex check that is less thorough than the tested `validateIranianPhone` in `validations.ts`.
- The fake user in `Shell.tsx` (`09121234567`, "مدیر سیستم") is dangerous: if an unauthenticated or loading session renders the shell, it displays fake admin credentials instead of an empty/skeleton state.
- Existing guards in `Shell.tsx` already use optional chaining (`user?.fullName?.slice(0, 1) || "ک"`), so making `user` optional/nullable without a fake default safely handles unauthenticated/loading states.

### Alternatives Considered
- *Add backend API endpoint `/config` to fetch OTP TTL*: Rejected. Adds network latency, unnecessary backend coupling, and violates Ponytail simplicity. 120s is standard and rarely changes.
- *Dynamic FX rate API*: Rejected (YAGNI). No external FX feed is integrated in the project scope. Centralized constant makes updates trivial.

---

## 4. Shared `ui/sheet.tsx` Primitive for Side Drawers (Plan 030)

### Decision
Create `frontend/src/components/ui/sheet.tsx` wrapping `@radix-ui/react-dialog` following standard shadcn/ui patterns (matching `ui/dialog.tsx`).
Migrate `DealDetailSheet` (`deal-sheet.tsx`) and `CustomerProfileSheet` (`customer-profile-sheet.tsx`) to use `Sheet`, `SheetContent`, `SheetHeader`, `SheetTitle`, `SheetDescription`, and `SheetClose`.

### Rationale
- `@radix-ui/react-dialog` is already an explicit dependency in `frontend/package.json`.
- Current drawers use `fixed inset-0` div overlays that lack:
  1. `Escape` key dismissal.
  2. Backdrop click to close.
  3. Focus trap (screen readers and keyboard users can tab into background elements).
  4. Scroll lock on background body content.
- Using `@radix-ui/react-dialog` primitives under the `Sheet` naming convention fixes all accessibility defects out of the box with zero new npm packages.
- Keeps drawer placement on the right side (`side="right"`, sliding in from `start` in RTL / right edge).

### Alternatives Considered
- *Install `@radix-ui/react-sheet` or `vaul`*: Rejected. Radix UI does not have a separate `@radix-ui/react-sheet` package; shadcn's official Sheet implementation is a specialized styled wrapper over `@radix-ui/react-dialog`. `vaul` is for mobile touch drawers and adds an unnecessary dependency.
- *Manually add `keydown` ESC listener and click handlers to the hand-rolled divs*: Rejected. Re-inventing focus traps and portal management is bug-prone and violates Principle II.

---

## 5. Lucide Icons vs Emojis & Raw HTML Migration (Plan 029)

### Decision
Replace all 4 emojis in the codebase:
- AI assistant quick prompts: `🔍` → `<Search className="h-3.5 w-3.5" />`, `📊` → `<BarChart3 className="h-3.5 w-3.5" />`, `⏰` → `<Clock className="h-3.5 w-3.5" />`.
- Deal toast title: `معامله با موفقیت برنده شد! 🎉` → `معامله با موفقیت برنده شد!` (or with toast icon).

Migrate raw `<button>` icon buttons and text buttons across `deal-sheet.tsx`, `customer-profile-sheet.tsx`, `ai-assistant-drawer.tsx`, `shell.tsx`, `notification-bell.tsx`, `leads/page.tsx`, `customers/page.tsx`, `calendar/page.tsx`, `pipeline/page.tsx`, `automations/page.tsx`, and `trash/page.tsx` to shadcn `Button` (`variant="ghost" size="icon"`, `variant="outline"`, etc.).
Migrate raw search and text `<input>` elements to shadcn `Input`.

### Rationale
- Emojis render inconsistently across Windows, macOS, Android, and Linux, clashing with the clean monochrome/lime brand identity.
- Raw `<button>` and `<input>` elements lack consistent `:focus-visible` outlines, disabled state opacity, and design system padding tokens.
- Shadcn `Button` and `Input` are already built and tested in `components/ui/`.
- Raw checkbox in `lead-convert-dialog.tsx` and raw file input in `csv-import-dialog.tsx` remain out of scope for now as documented in `plans/README.md` (no `ui/checkbox` primitive exists; file input pseudo-class is deliberate).

### Alternatives Considered
- *Add `@radix-ui/react-checkbox` for one checkbox*: Rejected. One single checkbox does not justify adding another dependency.
- *Rewrite notification-bell dropdown to Radix Popover*: Rejected for this wave. Changing DOM structure of the notification bell could break existing open/close animation. Simple class modernization meets all requirements.

---

## 6. Dead UI Components Strategy: Adopt vs Delete (Plan 032)

### Decision
**Adopt** both `ui/tabs.tsx` and `ui/card.tsx`:
- **Tabs**: Adopt `Tabs, TabsList, TabsTrigger, TabsContent` in `frontend/src/app/(dashboard)/customers/page.tsx` (Customers vs Companies toggle) and in `frontend/src/components/customers/customer-profile-sheet.tsx` (Timeline vs Edit).
- **Card**: Adopt `Card` primitive (`rounded-3xl border border-border bg-card`) at repetitive list-card sites across `customers/page.tsx`, `leads/page.tsx`, `campaigns/page.tsx`, `automations/page.tsx`, `trash/page.tsx`, and `calendar/page.tsx`.

### Rationale
- `@radix-ui/react-tabs` is already paid for in `package.json`. Adopting `Tabs` provides accessible roving tabindex and keyboard arrow navigation for tabbed views without adding bundle weight.
- `Card` standardizes container borders, padding, and background color tokens across 7 different page list views, eliminating CSS string fragmentation.
- Fulfills Constitution Principle II: strictly zero dead UI primitives and zero duplicate UI patterns.

### Alternatives Considered
- *Delete `ui/tabs.tsx` and `ui/card.tsx`*: Rejected. Both represent foundational design system primitives that belong in a modern CRM UI kit. Since real call sites exist that directly benefit from them, adoption is strictly superior to deletion.
