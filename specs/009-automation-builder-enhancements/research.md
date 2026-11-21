# Research: Enterprise Automation Builder & Visual Workflow Canvas

**Feature**: `009-automation-builder-enhancements`
**Status**: Resolved
**Date**: 2026-11-20 (US5 additions: 2026-11-21)

---

## 1. Visual Node Canvas: Heavy Library (ReactFlow) vs Lightweight Native Tailwind/SVG Flow

### Decision
Implement a lightweight, zero-dependency visual node canvas directly using Tailwind CSS cards and SVG curved bezier connector lines (`automation-flow-canvas.tsx`).

### Rationale
- Standard heavy workflow builder libraries (such as ReactFlow or xyflow) introduce ~150KB–200KB of runtime bundle overhead, complex canvas viewport math, and frequent LTR/RTL layout inversion bugs.
- For 3-to-5 step sequential CRM automations (`Trigger ──> Condition Check ──> Action Step 1 ──> Action Step 2`), an elegant flex/grid layout with styled SVG step connectors and Lucide icons delivers 100% of the desired visual insight with zero bundle bloat and zero external dependencies.
- Perfect adherence to Constitution Principle II (RTL by default) and Principle VI (Ponytail: the simplest, cleanest solution that fully achieves the user goal).

### Alternatives Considered
- *Installing `@xyflow/react`*: Rejected. Excessively heavy for sequential CRM rule representation; difficult to style with native Vazirmatn font and Persian RTL flow without custom adapters.
- *Plain text lists*: Rejected. The user explicitly requested a visual node canvas ("بوم بصری گره‌ای").

---

## 2. Hybrid Action Execution Model (Sync Atomic DB Writes vs Async Communication Queue)

### Decision
Partition automation action execution between:
1. **Synchronous Atomic Database Writes**: Actions modifying internal CRM entities (`create_task`, `change_stage`) execute immediately within the triggering database session in `AutomationEngine`.
2. **Asynchronous Background Queue**: External communications (`send_sms`, `send_email`) dispatch through Redis ARQ background workers with retry policies.

### Rationale
- Internal entity mutations (such as advancing a deal stage or creating an assigned follow-up task) must be immediately visible to the user and roll back cleanly if an integrity constraint is violated.
- External communications (SMS/Email) involve network latency and third-party gateways (Kavenegar, SMTP); offloading them to Redis queue guarantees sub-100ms API response times (Constitution Principle IV).

---

## 3. Dynamic Variable Replacement & Fallback Policy

### Decision
Provide interactive variable chips (`{نام}`, `{شماره}`, `{مبلغ}`, `{عنوان}`) in the rule editor. The template substitution engine replaces placeholders from the triggering entity, with safe fallbacks (e.g. `{نام}` falls back to `"مشتری گرامی"` if null).

### Rationale
- Personalization is essential for CRM communications.
- Safe fallbacks prevent template parsing crashes or broken SMS messages when optional fields are empty.

---

## 4. (US5) Rule Title Truncation: `truncate` vs Multi-line Wrap

### Decision
Remove the `truncate` class from the rule title in both the automation list card (`automations/page.tsx` h3) and the detail sheet header (`automation-detail-sheet.tsx` SheetTitle); allow natural wrapping with `line-clamp`-free full display.

### Rationale
- Rule names are user-authored content of unknown length; truncation hides information the user explicitly typed (verified live: long titles render as `...`).
- Titles are short prose (max 150 chars per schema); wrapping costs at most one extra line in a card layout that already has variable height.
- Constitution Principle II: information parity on all viewports; hiding content contradicts first-class usability.

### Alternatives Considered
- *Tooltip on hover (`title` attr)*: Rejected — hides content on touch devices and mobile; also requires extra attribute plumbing.
- *`line-clamp-2`*: Rejected — still truncates at 2 lines; spec requires full visibility (FR-011).

---

## 5. (US5) Duplicate Close Button: Radix Built-in X vs Custom X

### Decision
Rely on the single `DialogPrimitive.Close` control already rendered by the house `SheetContent` in `ui/sheet.tsx` (top-inline position), and delete the custom `Button` with `<X/>` that the detail sheet header adds alongside it.

### Rationale
- The house primitive renders exactly one close control; adding a second in the header produces two visually stacked X buttons (verified live, FR-012).
- The primitive's built-in close already carries `sr-only` "بستن", focus ring, and correct positioning — duplicating it violates Constitution Principle II (no duplicate UI).

### Alternatives Considered
- *Hiding the primitive's X and keeping the custom one*: Rejected — diverges from the `deal-sheet.tsx`/`customer-profile-sheet.tsx` pattern and would need `SheetContent` API changes.

---

## 6. (US5) Badge Alignment in Canvas Node Cards

### Decision
Align node-card header rows to a consistent baseline: title labels and status badges sit on one flex row with `items-center`, badges keep fixed vertical rhythm (`px-1.5 py-0.5` instead of `py-0`), and long badge text is allowed to wrap without breaking card height rhythm.

### Rationale
- Verified live: badges ("RTL Native • ۳ لایه محافظت", "دارای شرط") sit off-baseline against the uppercase step labels, and `py-0` collapses badge height producing ragged rows (FR-013).
- One flex-consistency pass across the three node variants (trigger/condition/action) fixes all cards with class-string edits only.

### Alternatives Considered
- *Absolute-positioned badges*: Rejected — brittle against text length variance and RTL wrapping.

---

## 7. (US5) Persian Primary Labels for Trigger/Action Badges

### Decision
Trigger and action badges in the flow canvas render the Persian label (`TRIGGER_META.label` / `ACTION_META.label`) as the primary visible text, with the technical key (`on_lead_created`, `create_task`) demoted to a small `dir="ltr"` secondary span; list-card action summary likewise uses the Persian map.

### Rationale
- Verified live: badges show raw enum strings (`on_lead_created`, `create_task`) as the only text, violating the Persian-first interface (FR-014, SC-006).
- Both Persian maps already exist in `automation-flow-canvas.tsx` (`TRIGGER_META`, `ACTION_META`) — the fix is a render-site swap, no new data.

### Alternatives Considered
- *Removing technical keys entirely*: Rejected — operators copy/paste identifiers into condition values and support tickets; keeping them as secondary small-print preserves that.
