# Plan 030: Shared Sheet drawer (ui/sheet.tsx) for deal-sheet and customer-profile-sheet

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20 (the tree has plan-024..027 work ahead of commit `63faedc`). Re-open every "Current state" file and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: MED (two hand-rolled drawers get real overlay/ESC semantics — behavior visibly improves; verify drag-and-drop on pipeline still works after the deal-sheet swap)
- **Depends on**: plan 029 recommended (deal-sheet/customer-profile-sheet are also touched by 029's button swaps — merge 029 first to avoid conflicts)
- **Category**: tech-debt / a11y
- **Planned at**: working tree of 2026-11-20 (uncommitted plan-024..027 work ahead of commit `63faedc`)

## Why this matters

Two drawers — `DealDetailSheet` and `CustomerProfileSheet` — are hand-rolled `fixed inset-0` divs. Unlike every other overlay in the app (Dialog, AlertDialog), they have **no ESC-to-close, no backdrop-click-to-close, and no focus trap**: clicking the dimmed background does nothing, keyboard users can't dismiss, and background page content stays scrollable/interactive behind the sheet. Both copy the same ~10 lines of overlay markup. A shared `ui/sheet.tsx` (the standard shadcn pattern, on the already-installed `@radix-ui/react-dialog`) removes the duplication and fixes all three gaps at once.

## Current state

- `frontend/src/components/deals/deal-sheet.tsx:142-168` — `DealDetailSheet` overlay:
  ```tsx
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-background/80 backdrop-blur-sm animate-in fade-in-0 duration-200">
      <div className="w-full max-w-lg bg-card border-s border-border h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-300 font-vazirmatn"
        onClick={(e) => e.stopPropagation()}>
        {/* Header ... */}
  ```
  Component signature (props): `{ deal: any; stages: any[]; onClose: () => void; onUpdated: () => void; onTriggerLostModal: (deal: any) => void }`. Rendered from `pipeline/page.tsx:365-379` gated by `{selectedDeal && ...}`.
- `frontend/src/components/customers/customer-profile-sheet.tsx:161-208` — `CustomerProfileSheet` overlay, same pattern with `max-w-xl`; props `{ customer: any; onClose: () => void; onUpdated: () => void }`; rendered from `customers/page.tsx:360-369` gated by `{selectedCustomer && ...}`.
- Installed primitive: `@radix-ui/react-dialog` is in `frontend/package.json` dependencies; `frontend/src/components/ui/dialog.tsx` wraps it. There is **no** `ui/sheet.tsx`.
- Repo conventions for ui primitives: `frontend/src/components/ui/dialog.tsx` — forwardRef components, `cn()` class merge, `displayName`, exports at the bottom. Match it exactly.
- The two sheets' close buttons (`deal-sheet.tsx:162`, `customer-profile-sheet.tsx:201`) are raw buttons calling `onClose`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass |
| Install | (nothing new — radix dialog already installed) | — |

## Scope

**In scope** (the only files you should modify):
- `frontend/src/components/ui/sheet.tsx` (create)
- `frontend/src/components/deals/deal-sheet.tsx`
- `frontend/src/components/customers/customer-profile-sheet.tsx`
- `frontend/src/app/(dashboard)/pipeline/page.tsx` (mounting changes only, if any)
- `frontend/src/app/(dashboard)/customers/page.tsx` (mounting changes only, if any)

**Out of scope** (do NOT touch):
- `LostReasonModal` in deal-sheet.tsx — already a proper Dialog; only the sheet above it changes.
- `ai-assistant-drawer.tsx` — same hand-rolled pattern, but it is triggered from Shell state and has its own scroll/animation nuances; migrating it is a follow-up, not this plan (record in the plan's maintenance note).
- `notification-bell.tsx` dropdown — popover, not a sheet.
- Backend files.
- Adding new npm dependencies — `@radix-ui/react-dialog` is already present.

## Git workflow

- Branch `advisor/030-ui-sheet`, commit per step. Style: `refactor:`/`feat:` prefixes.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Create `ui/sheet.tsx` on the installed Radix dialog

Create `frontend/src/components/ui/sheet.tsx` following the composition style of `ui/dialog.tsx` (read it first; mirror its forwardRef/displayName/export structure):

```tsx
"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Sheet = DialogPrimitive.Root;
const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;
const SheetPortal = DialogPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn("fixed inset-0 z-50 bg-background/80 backdrop-blur-sm", className)}
    {...props}
  />
));
SheetOverlay.displayName = "SheetOverlay";

const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    side?: "right" | "left";
  }
>(({ className, children, side = "right", ...props }, ref) => (
  <DialogPrimitive.Portal>
    <SheetOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed inset-y-0 z-50 flex flex-col bg-card border-s border-border shadow-2xl font-vazirmatn",
        side === "right" ? "end-0 w-full max-w-lg slide-in-from-right" : "start-0 w-full max-w-lg slide-in-from-left",
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute top-4 end-4 h-8 w-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors" aria-label="بستن">
        <X className="h-5 w-5" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
SheetContent.displayName = "SheetContent";

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("p-6 border-b border-border flex items-center justify-between", className)} {...props} />
);
SheetHeader.displayName = "SheetHeader";

const SheetBody = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex-1 overflow-y-auto", className)} {...props} />
);
SheetBody.displayName = "SheetBody";

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetBody };
```

Adjust the exact classes to what the two sheets use today (keep `max-w-lg`/`max-w-xl` overridable via className; keep the `animate-in fade-in-0` / `slide-in-from-right` utilities if `tailwindcss-animate`-style classes resolve — the repo already uses them in raw markup, so they resolve).

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 2: Migrate `DealDetailSheet`

In `deal-sheet.tsx`:
1. Import `{ Sheet, SheetContent, SheetHeader, SheetBody }` from `@/components/ui/sheet`.
2. Replace the outer markup (`:142-168`) with:

```tsx
return (
  <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
    <SheetContent className="max-w-lg">
      <SheetHeader>
        {/* the existing header inner content (title, customer name, rotten badge) */}
      </SheetHeader>
      <SheetBody className="p-6">
        {/* the existing <form> unchanged */}
      </SheetBody>
    </SheetContent>
  </Sheet>
);
```

3. Delete the sheet's own close `<button>` (`:162-167`) — SheetContent's built-in Close replaces it.
4. Keep the `onTriggerLostModal` flow unchanged (it calls `onClose()` then opens the LostReasonDialog — with Radix this now happens on ESC/backdrop too, which is correct).
5. Radix dialogs require `Description` or `aria-describedby={undefined}` to avoid a console warning — add `aria-describedby={undefined}` on `SheetContent` (there's no natural description text here).

**Verify**: typecheck exit 0; manual: open a deal card → sheet slides in; ESC closes; clicking the dimmed background closes; header/body render as before.

### Step 3: Migrate `CustomerProfileSheet`

Same swap in `customer-profile-sheet.tsx` (`:161-253`):
1. Replace the overlay div + tab-bar wrapper: header content goes in `SheetHeader`, the tab bar + body go in `SheetBody` (keep the internal `activeTab` state and both tab panes untouched).
2. Delete the sheet's own close/delete buttons from the header — BUT the delete (Trash2) button is functional, not decorative: keep it, rendered inside `SheetHeader` (it stays a custom button; only the X close goes away).
3. `aria-describedby={undefined}` on `SheetContent`.

**Verify**: typecheck exit 0; manual: open a customer → tabs switch, timeline form posts, delete AlertDialog still opens above the sheet, ESC/backdrop close the sheet.

### Step 4: Regression pass on pipeline drag-and-drop

1. `cd frontend && npm run dev`
2. Pipeline: drag a deal card between stages — the `onDrop` handler (`pipeline/page.tsx:235-244`) must still fire; stage-move arrows still work.
3. Customers: open sheet from a card click (`customers/page.tsx:260-263` card onClick) — the click must not leak into the sheet.
4. `cd frontend && npm test` → all pass.

**Verify**: typecheck + lint + test exit 0; manual behaviors above confirmed.

## Test plan

- No new unit tests — the change is markup/behavior wiring verified by manual smoke (ESC/backdrop-close can't be asserted in the existing jsdom suites without new infra; note as follow-up).
- Existing suites keep passing.
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0
- [ ] `frontend/src/components/ui/sheet.tsx` exists and exports `Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetBody`
- [ ] `grep -n "fixed inset-0 z-50 flex justify-end" frontend/src/components/deals/deal-sheet.tsx frontend/src/components/customers/customer-profile-sheet.tsx` → no matches (hand-rolled overlays gone)
- [ ] Both sheets close on ESC and on backdrop click (manual)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The cited overlay markup doesn't match (drift — e.g. plan 029 already converted the close buttons; take the post-029 state as base and proceed).
- Radix dialog's focus-trap breaks a nested interaction (the delete AlertDialog inside customer-profile-sheet is a Radix dialog nested in another — if the inner AlertDialog fails to open or the outer sheet swallows its events, report; nesting Radix dialogs is supported but verify before continuing).
- `tailwindcss-animate`-style classes (`slide-in-from-right` etc.) don't resolve — the repo uses them today in raw markup, so they must; if the build warns about unknown classes, report.
- The pipeline drag-and-drop regression (Step 4) fails and the cause isn't your markup (i.e. pre-existing) — report with the reproduction.

## Maintenance notes

- `ai-assistant-drawer.tsx` uses the same hand-rolled overlay — migrating it onto `Sheet` (side="right", max-w-md) is the natural follow-up; deferred here because its trigger state lives in Shell.
- Future drawers must use `ui/sheet.tsx`, not raw `fixed inset-0` divs — reviewer should reject new hand-rolled overlays.
- Reviewer should scrutinize: the deal-sheet's `onTriggerLostModal → onClose()` sequence still results in the LostReasonDialog opening (Radix unmount timing), and the customer sheet's Trash2 button survived the header swap.
