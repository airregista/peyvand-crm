# Data Model: Audit Plans Remediation (Feature 004)

This feature adds **no database entities**. It executes 22 documents against the existing Peyvand CRM schema. The only "data" it manages is the plan-tracking state. New schema objects appear only inside individual plans (e.g., Plan 012's delivery-outcome records, Plan 018's indexes) — those plans are their own design truth.

## Process Entities

### Remediation Plan (existing, `plans/001–022*.md`)

| Field | Type | Rules |
|---|---|---|
| number | 001–022 | identifier, referenced by tracker row |
| priority | P1/P2/P3 | from audit severity |
| effort | S/M/L | executor sizing |
| depends_on | list of plan numbers | loop-free (verified in review) |
| stop_conditions | documented per plan | halting is a valid terminal state |

### Plan Tracker Row (`plans/README.md` execution table)

| Field | Type | Transitions |
|---|---|---|
| status | TODO → IN PROGRESS → DONE / BLOCKED / REJECTED | one terminal disposition per plan (SC-001); BLOCKED/REJECTED require a one-line reason in the row |

State rules: a plan enters IN PROGRESS only after its drift check passes and gates are green; DONE requires gates green immediately after. No plan may return to TODO (re-open = new review decision).

### Execution Wave (existing, `plans/README.md`)

Read-only ordering context: W1 `001→002/003/004/008` · W2 `005/006/007→010` · W3 `011/012/013/014/015/016/018/021` · W4 `017/019/020/022`.

### Delivery Outcome Record (Plan 012, FR-015)

Design truth lives in Plan 012; spec-level contract: one row per campaign recipient per dispatch (recipient, channel, provider ref, error text, status) — counts shown to managers MUST equal its tallies (SC-006).

## Validation Rules (binding on executors)

- Existing data is never destroyed by remediation: purge-blocking (Plan 016) and recycle-window behavior precede any deletion semantics.
- Migrations must chain (015's `0003` before 018's `0004`) and keep a working `downgrade()`.
- User-facing messages remain Persian; phone normalization converges on one canonical form (Plans 014/015/019) — previously stored data is left untouched.
