# Plan 032: Decide the fate of dead ui components (tabs/card) — delete or adopt

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md` — unless a reviewer dispatched you and told you they maintain the index.
>
> **Drift check (run first)**: This plan was written against the **uncommitted working tree** of 2026-11-20 (the tree has plan-024..027 work ahead of commit `63faedc`). Re-open every "Current state" file and confirm the excerpts match the live code before proceeding; on a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW (delete two provably-dead files, or adopt them at two sites; either path is small and reversible)
- **Depends on**: plan 029 (customers page + customer-profile-sheet get button conversions there; run 029 first so this plan works on the post-029 state)
- **Category**: tech-debt
- **Planned at**: working tree of 2026-11-20 (uncommitted plan-024..027 work ahead of commit `63faedc`)

## Why this matters

`ui/tabs.tsx` and `ui/card.tsx` are complete shadcn primitives that **zero files import** — dead code that still ships in typecheck scope and misleads contributors into thinking they're in use. Meanwhile hand-rolled equivalents exist: tab bars built from raw buttons in two files, and every "card" on every page is the same div class-string repeated ~15 times (`p-5 rounded-3xl border border-border bg-card`). Pick one path per component: adopt at the two real call sites (tabs) or delete (either is defensible); for Card, adopt the primitive at the repetitive list-card sites. The worst outcome — shipping both a dead primitive and its hand-rolled double — is what the codebase has today.

## Current state

- `frontend/src/components/ui/tabs.tsx` (54 lines) — Radix `@radix-ui/react-tabs` wrapper exporting `Tabs, TabsList, TabsTrigger, TabsContent`. Verified dead: `grep -rn "ui/tabs" frontend/src` → 0 matches; the only `@radix-ui/react-tabs` import is the component itself. `@radix-ui/react-tabs` is a runtime dependency in `frontend/package.json`.
- `frontend/src/components/ui/card.tsx` (78 lines) — exports `Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent`. Verified dead: `grep -rn "ui/card" frontend/src` → 0 matches.
- Hand-rolled tab bars:
  - `frontend/src/app/(dashboard)/customers/page.tsx:193-223` — customers/companies toggle: two raw buttons with conditional `bg-primary text-primary-foreground shadow-sm` vs `text-muted-foreground hover:bg-muted`, inside a `p-2 rounded-3xl bg-card border border-border` container. State: `const [activeTab, setActiveTab] = useState<"customers" | "companies">("customers")` (`:42`), also drives `setPage(1)`.
  - `frontend/src/components/customers/customer-profile-sheet.tsx:231-253` — timeline/edit tabs: two raw buttons with an `after:` underline pseudo-element for the active state. State: `const [activeTab, setActiveTab] = useState<"timeline" | "edit">("timeline")` (`:49`).
- Hand-rolled "card" class-string — repeated with minor variations:
  - List cards: `customers/page.tsx:263` (`p-5 rounded-3xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all cursor-pointer space-y-4 group select-none`), `:329` (companies), `leads/page.tsx:337`, `campaigns/page.tsx:190`, `automations/page.tsx:197`, `trash/page.tsx:154`, `calendar/page.tsx:395`
  - Section wrappers: `dashboard/page.tsx:168,222` (`p-6 rounded-3xl border border-border bg-card space-y-4`), `reporting/page.tsx:137`, `automations/page.tsx:244` (inner box), pagination containers
  - The dead `Card` primitive renders exactly: `rounded-3xl border border-border bg-card text-card-foreground shadow-sm` — note it has **shadow-sm** baked in while the hand-rolled list cards omit shadow.
- Repo primitive conventions: `ui/dialog.tsx` / `ui/alert-dialog.tsx` — forwardRef, `cn()`, displayName, bottom exports.
- Note for the Radix tabs option: `ui/tabs.tsx` uses `@radix-ui/react-tabs`; the customers page toggle controls **data fetching** (which tab's list renders), and the profile sheet controls which pane renders — both are semantically tabs.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `cd frontend && npm run typecheck` | exit 0 |
| Lint | `cd frontend && npm run lint` | exit 0 |
| Tests | `cd frontend && npm test` | all pass |
| Dead-check | `grep -rn "ui/tabs\|ui/card" frontend/src --include=*.tsx --include=*.ts` | 0 matches (pre-plan baseline) |

## Scope

**In scope**:
- `frontend/src/components/ui/tabs.tsx` (delete or keep per chosen path)
- `frontend/src/components/ui/card.tsx` (delete or adopt)
- `frontend/src/app/(dashboard)/customers/page.tsx` (tab bar + list cards)
- `frontend/src/components/customers/customer-profile-sheet.tsx` (tab bar)
- `frontend/src/app/(dashboard)/leads/page.tsx`, `campaigns/page.tsx`, `automations/page.tsx`, `trash/page.tsx`, `calendar/page.tsx`, `dashboard/page.tsx`, `reporting/page.tsx` (Card adoption only, path B)

**Out of scope** (do NOT touch):
- `frontend/package.json` — if you DELETE ui/tabs.tsx, removing the `@radix-ui/react-tabs` dependency is allowed and encouraged as part of this plan (it exists solely for this file); if you ADOPT, the dep stays. Either way, edit package.json only for exactly that dependency line, and run `npm install` in `frontend/` to sync the lockfile.
- `pipeline/page.tsx` kanban columns — a board, not cards; its structure differs deliberately.
- `ui/dialog.tsx`, `ui/alert-dialog.tsx` and every other live primitive.
- Any visual redesign — class outcomes must match today's rendering as closely as the primitive allows.

## Git workflow

- Branch `advisor/032-dead-ui-components`, commit per step. Style: `refactor:`/`chore:` prefixes.
- Do NOT push or open a PR unless the operator instructed it.

## Steps

> **Path decision (make it first, record it in the commit message):**
> - **Tabs → ADOPT** is recommended: the primitive exists, `@radix-ui/react-tabs` is already paid for in package.json, and two real call sites want it. Radix tabs also add roving-tabindex keyboard navigation for free.
> - **Card → ADOPT at list-card sites** where the primitive's classes match (`rounded-3xl border border-border bg-card`); sites needing `shadow-sm`-free or extra padding keep className overrides. If a site's deviation is larger than one class override, leave it raw and note it.
>
> The DELETE path is only correct if the maintainer explicitly rejects adopting primitives — if you cannot proceed with adopt for a technical reason, STOP and report.

### Step 1: Adopt `Tabs` on the customers page toggle

1. Convert the toggle (`customers/page.tsx:193-223`) to the primitive:

```tsx
<Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as "customers" | "companies"); setPage(1); }}>
  <TabsList className="w-full sm:w-auto bg-muted/50">
    <TabsTrigger value="customers" className="gap-2 px-5 text-xs font-bold">
      <Users className="h-4 w-4" />
      اشخاص حقیقی
    </TabsTrigger>
    <TabsTrigger value="companies" className="gap-2 px-5 text-xs font-bold">
      <Building2 className="h-4 w-4" />
      شرکت‌ها و سازمان‌ها
    </TabsTrigger>
  </TabsList>
</Tabs>
```

2. The two grids below render conditionally off `activeTab` today (`:241`, `:323`) — replace with `<TabsContent value="customers">` / `<TabsContent value="companies">` wrapping the existing grids (keeps the same render behavior; Radix unmounts the inactive pane, which matches today's conditional render).
3. Keep the search bar beside it as-is.

**Verify**: typecheck exit 0; manual: toggling tabs swaps lists and resets pagination to page 1.

### Step 2: Adopt `Tabs` on the customer-profile-sheet

1. The sheet's tab bar (`customer-profile-sheet.tsx:231-253`) uses an underline active style, not the pill style — two options:
   - **Preferred:** switch to the primitive's pill style (`TabsList/TabsTrigger` with data-state classes) — a small visual change, consistent with the customers page.
   - If the underline must survive: keep the raw buttons and record in the commit that this site intentionally differs (then Tabs adoption here is rejected — the primitive stays adopted at customers page only).
2. Wrap the two panes (`:257-447`, the `activeTab === "timeline" ? ... : ...` ternary) in `TabsContent` per the chosen option. Note: this component sits inside the Sheet migration of plan 030 — if 030 landed, the panes are inside `SheetBody`; nest `Tabs` there directly.

**Verify**: typecheck exit 0; manual: tabs switch, timeline form + edit form both still submit.

### Step 3: Adopt `Card` at the list-card sites

Replace the repeated outer div class-string with the primitive, keeping page-specific extras in `className`:

```tsx
// before (customers/page.tsx:260-264)
<div onClick={...} className="p-5 rounded-3xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all cursor-pointer space-y-4 group select-none">

// after
<Card onClick={...} className="p-5 space-y-4 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer group select-none">
```

(`Card` provides `rounded-3xl border border-border bg-card text-card-foreground shadow-sm`; the hand-rolled list cards have no shadow-sm — tailwind-merge can't remove it via className, so either accept the small shadow change (visually consistent with section cards) or add `[&]:shadow-none`... prefer accepting the primitive's default: record the visual delta in the commit.)

Sites to convert (outer container only, not inner content):
- `customers/page.tsx:260` + `:327` (company cards)
- `leads/page.tsx:335`
- `campaigns/page.tsx:188`
- `automations/page.tsx:195`
- `trash/page.tsx:152`
- `calendar/page.tsx:393`
- `dashboard/page.tsx:168,222` (section wrappers — use `Card` with `space-y-4`, content unchanged)
- `reporting/page.tsx:137` (leaderboard wrapper), `:75,90,105,120` (KPI cards — these use `space-y-2` + `p-5`)

Leave raw: `automations/page.tsx:244` inner condition box, pagination bars, empty-state dashed boxes (`border-dashed` differs deliberately).

**Verify**: `cd frontend && npm run typecheck` → exit 0; `grep -rn "rounded-3xl border border-border bg-card" frontend/src --include=*.tsx` → only `ui/card.tsx` (the definition) remains.

### Step 4: Final sweep + tests

1. `cd frontend && npm test` → all pass.
2. Visual smoke: customers page tabs, profile sheet tabs, one list page per category (leads, campaigns, trash), dashboard sections.
3. If you deleted `ui/tabs.tsx` instead of adopting (only under explicit maintainer instruction): remove `@radix-ui/react-tabs` from package.json, run `npm install` in frontend, and re-run the dead-check.

**Verify**: typecheck + lint + test exit 0.

## Test plan

- No new unit tests — markup swap with manual smoke as the gate; existing suites keep passing.
- Verification: `cd frontend && npm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `cd frontend && npm run typecheck` exits 0
- [ ] `cd frontend && npm run lint` exits 0
- [ ] `cd frontend && npm test` exits 0
- [ ] Path recorded in commit message (adopt/delete per component)
- [ ] If adopted: `grep -rn "ui/tabs" frontend/src` → ≥2 call-site matches (customers page + profile sheet); if deleted: 0 matches AND `@radix-ui/react-tabs` removed from `frontend/package.json`
- [ ] If Card adopted: `grep -rn "rounded-3xl border border-border bg-card" frontend/src --include=*.tsx` → only `ui/card.tsx`; if deleted: `ui/card.tsx` absent and no raw class-string remains unhandled (report the leftover sites)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The cited code doesn't match the excerpts (drift — plan 029/030 may have already restructured customers page or the profile sheet; take the post-029/030 state as base).
- Radix `TabsContent` unmounting breaks a page behavior that relied on both panes staying mounted (e.g. form state loss when switching tabs in the profile sheet — today's conditional render has the same property, so a regression means something else was relying on it; report instead of restructuring).
- The maintainer explicitly wants the DELETE path — follow their instruction and adjust Steps 1-3 accordingly.
- Card adoption at a site requires more than one className override to match today's visuals — leave that site raw and list it in the report.

## Maintenance notes

- After this plan, `components/ui/` contains no dead files — the reviewer's standing rule: adding a primitive to `ui/` without a consumer in the same PR is rejected.
- If Tabs were adopted, keyboard navigation (arrow keys between triggers) comes free — don't disable it.
- Reviewer should scrutinize: the customers tab toggle still resets pagination (`setPage(1)`), and no list card lost its `onClick`/`cursor-pointer` behavior.
