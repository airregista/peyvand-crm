# Plan 033: RTL for all Radix Selects (DirectionProvider + trigger text alignment)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20. Re-open the files in "Current state" and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW (one provider at the root + one class swap; no per-usage changes)
- **Depends on**: none
- **Category**: bug
- **Planned at**: working tree of 2026-11-20

## Why this matters

Every dropdown in the app renders LTR inside an RTL app: the trigger's value text is center-aligned (not right-aligned) and the dropdown menu items are left-aligned with the check indicator on the wrong side. Persian users see every Select as visually "broken" across all 17 usage sites. Root cause: Radix primitives read direction from React `DirectionContext`, never from the DOM `dir` attribute — and no `DirectionProvider` is mounted, so the context falls back to LTR.

## Current state

- `frontend/src/app/layout.tsx:17-28` — root layout:
  ```tsx
  return (
    <html lang="fa" dir="rtl" className="h-full">
      <body className="h-full bg-background font-vazirmatn text-foreground antialiased ...">
        <QueryProvider>
          <AuthProvider>
            {children}
            <Toaster />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
  ```
  The DOM `dir="rtl"` exists but Radix ignores it.
- `frontend/src/components/ui/select.tsx:21` — SelectTrigger class contains `[&>span]:flex-1 [&>span]:text-center` — forces the value/placeholder span to center-align regardless of direction.
- `frontend/src/components/ui/select.tsx:113-133` — SelectItem uses `justify-between` with ItemText first and the check indicator last; under `dir="ltr"` text starts at the left edge and the check lands on the right.
- Radix internals (verified in `frontend/node_modules/@radix-ui/react-direction/dist/index.mjs` and `react-select/dist/index.mjs`):
  - `useDirection(localDir)` = `localDir || useContext(DirectionContext) || "ltr"` — DOM attribute never consulted.
  - SelectContent renders `dir: context.dir` (`index.mjs:518`); SelectTrigger renders `dir: context.dir` (`:214`).
  - The item-aligned positioning logic branches on `context.dir !== Direction.RTL` (`:576-580`) — under LTR the content min-width/offset math is computed against the trigger's left edge, subtly misplacing the popup in an RTL layout.
- `@radix-ui/react-direction@1.2.0` is already present in `frontend/node_modules` (transitive dep of `react-select@2.4.x`) but is NOT a direct dependency in `frontend/package.json`.
- No `DirectionProvider` import exists anywhere in `frontend/src` (grep `react-direction|DirectionProvider` → 0 matches).
- Other Radix primitives in use (dialog, alert-dialog, tabs) do not consume direction — verified `react-dialog` bundle contains no `dir` usage. Only Select is affected, but it has 17 call sites across deals/pipeline/calendar/campaigns/leads/automations.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Install (register existing transitive dep) | `cd frontend && npm install` | exit 0, lockfile updated with `@radix-ui/react-direction` as direct dep |
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass |

## Scope

**In scope** (the only files you should modify):
- `frontend/package.json` (+ lockfile via `npm install`)
- `frontend/src/app/layout.tsx`
- `frontend/src/components/ui/select.tsx`

**Out of scope** (do NOT touch):
- Any of the 17 Select call sites — the root provider fixes all of them at once.
- `ui/dialog.tsx`, `ui/alert-dialog.tsx`, `ui/tabs.tsx` — they don't consume direction.
- The `dir="rtl"` attributes on individual components (textarea, toast, csv-import-dialog) — they are correct belt-and-suspenders; leave them.

## Git workflow

- Branch `advisor/033-select-rtl`, one commit. Style: `fix:` prefix, e.g. `fix: mount Radix DirectionProvider (rtl) — selects were rendering LTR`.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Register the dependency

In `frontend/package.json` `dependencies`, add:

```json
"@radix-ui/react-direction": "^1.2.0",
```

(keep alphabetical order alongside the other `@radix-ui/*` entries), then run `cd frontend && npm install` to sync `package-lock.json`. The physical package is already at 1.2.0, so no download should occur beyond lockfile resolution.

**Verify**: `cd frontend && npm ls @radix-ui/react-direction` → shows `@radix-ui/react-direction@1.2.0` as a direct dep (and still nested under react-select).

### Step 2: Mount DirectionProvider at the root

In `frontend/src/app/layout.tsx`:

```tsx
import { DirectionProvider } from "@radix-ui/react-direction";
```

and wrap the provider tree:

```tsx
<DirectionProvider dir="rtl">
  <QueryProvider>
    <AuthProvider>
      {children}
      <Toaster />
    </AuthProvider>
  </QueryProvider>
</DirectionProvider>
```

This must sit at the very root so the login page's selects (none today, but future ones) and every dashboard select inherit it. `DirectionProvider` is a client-compatible React context provider; the root layout renders it fine (the Select primitives are all `"use client"` and read context through the portal — context crosses portals by React design).

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 3: Fix the trigger text alignment

In `frontend/src/components/ui/select.tsx:21`, change the trigger class:

- `[&>span]:text-center` → `[&>span]:text-start`

Leave `[&>span]:flex-1` and `[&>span]:line-clamp-1` untouched. Under the now-RTL context, `justify-between` on the trigger puts the value at the start (right in RTL) and the chevron at the end (left), and `text-start` right-aligns the text within the flex-1 span — the standard Persian select look.

**Verify**: `cd frontend && npm run typecheck` → exit 0.

### Step 4: Browser smoke

1. `cd frontend && npm run dev`, log in, open Leads page.
2. Status/priority filter dropdowns:
   - Trigger: value text is right-aligned, chevron on the LEFT end.
   - Open dropdown: item text right-aligned, check indicator on the LEFT, popup aligned to the trigger's right edge.
3. Open the calendar page task dialog and the pipeline create-deal dialog — same behavior in all nested dropdowns.
4. Pick a value in one select, reopen — the selected item's text stays right-aligned.
5. `cd frontend && npm test` → all pass.

**Verify**: typecheck + lint + test exit 0; the visual behaviors above confirmed.

## Test plan

- No new unit tests — direction rendering is a DOM/visual property; jsdom asserts on context are low-value. The gate is the Step 4 browser smoke.
- Existing suites keep passing.
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0
- [ ] `grep -n "DirectionProvider" frontend/src/app/layout.tsx` → 1+ matches wrapping QueryProvider
- [ ] `grep -n "text-center" frontend/src/components/ui/select.tsx` → no matches; `grep -n "text-start" frontend/src/components/ui/select.tsx` → 1 match
- [ ] `grep -n "@radix-ui/react-direction" frontend/package.json` → 1 match in dependencies
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `@radix-ui/react-direction` is not resolvable after `npm install` (i.e. the transitive copy vanished from the installed react-select version — then install the package explicitly at the version react-select requires, and report which version).
- After Step 2, any Select renders with doubled/broken layout (e.g. the item-aligned position math still misplaces the popup) — screenshot/report the page and component; do not start patching Radix internals or adding per-site `dir` props.
- `npm ls` shows version conflicts between the direct dep and react-select's requirement — report the tree instead of force-resolving.

## Maintenance notes

- Any future Radix primitive that uses direction (dropdown-menu, popover content alignment) inherits the correct RTL automatically — do not add per-component `dir="rtl"` attributes for direction; the root provider is the single source.
- Reviewer should scrutinize: the provider wraps BOTH auth pages and dashboard (it's the root layout), and no Select call site gained a local `dir` override that would fight the provider.
