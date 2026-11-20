# Research: Comprehensive UI/UX Consistency, Design System Polish, and Refinement

**Feature Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20

## 1. Eradication of Raw HTML Tags & Unified shadcn Components

### Decision
Replace all remaining raw HTML `<select>`, `<textarea>`, and primitive confirm alerts across all modules with shadcn-compliant UI primitives located in `@/components/ui/`:
- **Dropdowns**: Use `@/components/ui/select.tsx` (built on `@radix-ui/react-select`), replacing raw `<select>` tags in `/automations`, `/calendar`, `/campaigns`, `/pipeline`, and `/components/deals/deal-sheet.tsx`.
- **Textareas**: Create `@/components/ui/textarea.tsx` utilizing semantic tokens (`bg-background text-foreground border-input ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring focus-visible:ring-2 rounded-xl text-sm p-3 font-vazirmatn`) to replace raw `<textarea>` tags in Leads, Customer Profile Sheet, Deal Sheet, Calendar, and Campaigns.
- **Confirmation Modals**: Implement `@/components/ui/alert-dialog.tsx` composing `@radix-ui/react-dialog` (already installed) into accessible confirmation modals with title, description, destructive confirm, and cancel buttons.

### Rationale
- Composes installed Radix UI primitives with zero additional npm package bloat, strictly fulfilling Constitution Principle II (No duplicate primitives, semantic tokens, Vazirmatn font) and Ponytail minimalism.
- Replaces unstyled operating system widgets with theme-adaptive, keyboard-accessible, RTL-compliant components.

### Alternatives Considered
- Installing `@radix-ui/react-alert-dialog`: Rejected as unnecessary since `@radix-ui/react-dialog` is already installed and capable of constructing alert dialogs cleanly.
- Leaving browser `confirm()` / `alert()`: Rejected because they break user context, look inconsistent, and prevent rich Persian error descriptions.

---

## 2. Persian Localization & Normalization for Numeric Inputs

### Decision
Implement two core utilities in `frontend/src/lib/formatters.ts`:
1. `parsePersianDigits(input: string): string`: Converts Persian digits (`۰-۹`) and Arabic digits (`٠-٩`) to ASCII digits (`0-9`), stripping non-numeric noise for backend persistence.
2. Formatted Currency Helper: Leverage existing `formatMoney(amount, "IRT")` to display a live, prominent Persian helper label below numeric inputs (e.g. `معادل: ۱۸۵,۰۰۰,۰۰۰ تومان`), while keeping the input field clean and responsive.

### Rationale
- Allowing both Persian and English typing prevents input lockouts on mobile keyboards or Persian keyboard layouts.
- Live helper text avoids cursor-jumping bugs in masked RTL inputs while providing instant visual confirmation of the magnitude of large currency figures.

### Alternatives Considered
- In-place input masking (e.g. inserting commas directly into input text on change): In RTL environments, masking often repositions the cursor unexpectedly to the wrong end of the string and interferes with backspace behavior. A live helper label under the input preserves flawless typing ergonomics and guarantees readable formatting.

---

## 3. Strict Phone & Email Validation with Paste Normalization

### Decision
Create `frontend/src/lib/validations.ts` with dedicated validation functions:
1. `validateIranianPhone(phone: string): { isValid: boolean; type: "mobile" | "landline" | "invalid"; error?: string }`:
   - Mobile pattern: `^09\d{9}$` (11 digits, starts with 09).
   - Provincial landline pattern: `^0[1-8]\d{9}$` (11 digits, starts with 0 + province code like 021).
   - Error messages: Persian descriptions («شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود»).
2. `normalizePhone(phone: string): string`:
   - Strips non-digits (supports Persian digits conversion).
   - Replaces international prefix `+98` or `0098` with `0`.
   - Enforces maximum 11 digits (`slice(0, 11)`).
3. `validateEmail(email: string): { isValid: boolean; error?: string }`:
   - RFC pattern: `^[^\s@]+@[^\s@]+\.[^\s@]+$`.

### Rationale
- Satisfies Clarification Session Q1 allowing both mobile and corporate landlines while safeguarding against malformed data.
- Normalizes pasted numbers cleanly without requiring users to manually delete spaces or international dial codes.

---

## 4. Deal State Machine & Role-Based Reopening Control

### Decision
Enhance `frontend/src/components/deals/deal-sheet.tsx`:
1. **Status Badge**: Display a semantic badge next to `وضعیت جاری:`
   - `open`: «در جریان» (`bg-blue-500/10 text-blue-600 border-blue-200`)
   - `won`: «موفق (Won)» (`bg-emerald-500/10 text-emerald-600 border-emerald-200`)
   - `lost`: «باخت (Lost)» (`bg-rose-500/10 text-rose-600 border-rose-200`)
2. **Terminal State Actions**:
   - When status is `won` or `lost`, the standard "موفق" and "باخت" buttons are hidden/disabled to eliminate no-op confusion.
   - For users with role `admin` or `sales_manager` (derived from `useAuth()`), provide a distinct "بازگشایی مجدد معامله" (Reopen Deal) button that sends `PATCH /deals/{id}` with `{ status: "open" }` after confirmation.
   - For `sales_agent`, terminal deals are strictly read-only regarding status.

### Rationale
- Direct resolution for user question regarding why "موفق" and "ذخیره تغییرات" appeared unresponsive on won deals.
- Enforces Clarification Session Q2 and Constitution Principle III (3-Tier RBAC integrity).

---

## 5. Lightweight Feedback Toast System

### Decision
Implement a zero-dependency, accessible Toast notification system:
- `frontend/src/components/ui/toast.tsx` + `frontend/src/lib/use-toast.ts`:
  - Provides `toast({ title, description, variant: "default" | "destructive" })`.
  - Fixed portal container positioned at `bottom-start` (bottom-left in RTL mode), ensuring it never covers the persistent sidebar or mobile tab bar.
  - Smooth slide-up animation, auto-dismiss in 4000ms, and manual close button.
  - Mount `<Toaster />` in `frontend/src/app/layout.tsx`.

### Rationale
- Completely replaces silent state mutations with immediate visual feedback across Deal updates, Lead status changes, Customer creation, and Automation deletions.

---

## 6. Shamsi (Jalali) Popover Date Picker for Calendar Tasks

### Decision
Create `frontend/src/components/calendar/shamsi-date-picker.tsx`:
- Reusable popover date picker that leverages existing Jalali helpers (`jalaliDayInfo`, `jalaliDayLabel` in `formatters.ts`).
- Allows selecting year, Shamsi month, and day visually from a clean month grid.
- Converts the selected Shamsi date to a UTC ISO string for backend activity scheduling.

### Rationale
- Direct resolution for Clarification Session Q3, maintaining 100% Shamsi calendar fidelity across the CRM.

---

## 7. Global Slim Theme-Adaptive Scrollbar & Sticky Desktop Layout

### Decision
1. In `frontend/src/app/globals.css`:
   - Style `*::-webkit-scrollbar` with width `6px`, transparent track, and theme-adaptive rounded thumb (`hsl(var(--muted-foreground) / 0.3)` hover `hsl(var(--muted-foreground) / 0.5)`).
   - Set standard `scrollbar-width: thin` and `scrollbar-color`.
2. In `frontend/src/components/layout/shell.tsx`:
   - Add `sticky top-0 h-screen overflow-y-auto` to the desktop sidebar `<aside>`.
   - Hide redundant brand header on `lg:` viewports while preserving bell and theme toggle.
