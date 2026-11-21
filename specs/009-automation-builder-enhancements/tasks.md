# Tasks: Automation Builder Enhancements & Visual Node Canvas

**Input**: Design documents from `/specs/009-automation-builder-enhancements/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/009-automation-builder-enhancements/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Backend Triggers, Schemas & Security)

**Purpose**: Update automation trigger/action enums, schemas, and RBAC security gates

- [X] T001 Update `AutomationTrigger` and `AutomationActionType` enums in `backend/app/models/automation.py` to support `create_task` and `change_stage`
- [X] T002 [P] Update `AutomationRuleResponse`, `AutomationRuleCreate`, and `AutomationRuleUpdate` schemas in `backend/app/schemas/automation.py`
- [X] T003 [P] Add unit test verifying trigger enum coverage and 3-layer recursion protection in `backend/tests/test_automations_triggers.py`
- [X] T003b [P] Add security test verifying `sales_agent` role receives HTTP 403 Forbidden on automation mutation endpoints (`POST`, `PATCH`, `DELETE`) in `backend/tests/test_automations_triggers.py` (Principle III, FR-009)

---

## Phase 2: Foundational (Engine & Visual Canvas Component)

**Purpose**: Core visual canvas primitive and engine dispatcher that user stories depend on

- [X] T004 Create zero-dependency visual node canvas component using SVG connectors and Tailwind cards in `frontend/src/components/automations/automation-flow-canvas.tsx`
- [X] T005 [P] Create slide-out drawer wrapper `<AutomationDetailSheet>` in `frontend/src/components/automations/automation-detail-sheet.tsx`
- [X] T006 Update `AutomationEngine` in `backend/app/services/automation_service.py`: implement condition evaluation for `<`, `>`, and `contains` in `_matches_conditions`, and support atomic DB execution of `create_task` and `change_stage`

**Checkpoint**: Foundation ready — visual canvas and multi-action engine ready for user story integration.

---

## Phase 3: User Story 1 - Automation Detail Drawer & Visual Node Canvas (Priority: P1) 🎯 MVP

**Goal**: Click any automation card to slide open detail drawer with visual node pipeline and execution metrics.  
**Independent Test**: Navigate to `/automations`, click "مشاهده جزئیات" on a rule; verify drawer opens with sequential flow (`[محرک] ──> [شرط] ──> [اقدام]`) and RTL orientation.

- [X] T007 [US1] Add "مشاهده جزئیات" action button to automation cards in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T008 [US1] Render metadata, active badge, condition inspector, and `<AutomationFlowCanvas>` inside `frontend/src/components/automations/automation-detail-sheet.tsx`
- [X] T009 [US1] Display execution counter and 3-layer recursion protection status indicator in `frontend/src/components/automations/automation-detail-sheet.tsx`
- [X] T010 [US1] Verify typecheck and drawer open/close behavior via `npm run typecheck` in `frontend/`

**Checkpoint**: User Story 1 (MVP) is complete and testable independently.

---

## Phase 4: User Story 2 - Comprehensive Automation Editing & Updating (Priority: P1)

**Goal**: Edit existing automation rules via pre-populated modal and save changes to `PATCH /api/v1/automations/{id}`.  
**Independent Test**: Click "ویرایش" on a rule, change title and template message, save; verify card updates immediately with new settings and toast confirms success.

- [X] T011 [US2] Enhance pre-existing `PATCH /api/v1/automations/{id}` endpoint and service handler in `backend/app/api/automations.py` to support multi-action and condition payloads
- [X] T012 [US2] Create `<AutomationEditDialog>` pre-populated with existing rule configuration in `frontend/src/components/automations/automation-edit-dialog.tsx`
- [X] T013 [US2] Wire "ویرایش قانون" button on cards and detail drawer to open edit modal in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T014 [US2] Handle form submission with client-side validation and optimistic list update in `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: User Stories 1 and 2 are complete.

---

## Phase 5: User Story 3 - Expanded Triggers, Actions & Dynamic Variable Chips (Priority: P2)

**Goal**: Support deal stage and task triggers, `create_task` / `change_stage` actions, and clickable variable chips (`{نام}`, `{شماره}`, `{مبلغ}`).  
**Independent Test**: Create a rule with trigger "تغییر مرحله معامله", click `{مبلغ}` chip to insert into template; verify placeholder inserts at cursor position and saves cleanly.

- [X] T015 [US3] Add interactive variable chips (`{نام}`, `{شماره}`, `{مبلغ}`, `{عنوان}`) above message textareas in `frontend/src/components/automations/automation-edit-dialog.tsx`
- [X] T016 [US3] Add dynamic condition field selector adapting to chosen trigger entity in `frontend/src/components/automations/automation-edit-dialog.tsx`
- [X] T017 [US3] Implement template variable replacement engine with safe fallbacks in `backend/app/services/automation_service.py`
- [X] T018 [US3] Add support for multi-action sequencing in rule creation and edit dialogs in `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - Rule Duplication & Quick Cloning (Priority: P3)

**Goal**: Duplicate existing automation rules with one click, pre-filling all parameters with `" (کپی)"` appended to title.  
**Independent Test**: Click "کپی / تکثیر" on a rule; verify creation modal opens with all source settings pre-populated.

- [X] T019 [US4] Add "کپی قانون" action to automation cards in `frontend/src/app/(dashboard)/automations/page.tsx`
- [X] T020 [US4] Pre-populate rule creation modal with cloned parameters and appended title in `frontend/src/app/(dashboard)/automations/page.tsx`

**Checkpoint**: All 4 User Stories are complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Test execution and stability verification

- [X] T021 Run backend automation test suite via `python -m pytest tests/test_automations_triggers.py tests/test_automation_events.py -q` in `backend/`
- [X] T022 Run frontend typecheck via `npm run typecheck` in `frontend/`
- [X] T023 Run frontend lint via `npm run lint` in `frontend/`
- [X] T024 Execute quickstart smoke scenarios from `specs/009-automation-builder-enhancements/quickstart.md`

---

## Phase 8: Convergence

- [X] T025 CRITICAL: Replace the hand-rolled fixed-overlay drawer in `frontend/src/components/automations/automation-detail-sheet.tsx` with the house `Sheet` primitive (`@/components/ui/sheet`, pattern of `deal-sheet.tsx` / `customer-profile-sheet.tsx`) to restore focus trap, ESC-close, and ARIA dialog semantics per Constitution II (contradicts)
- [X] T026 Resolve and display the actual author identity from `author_id` in the AutomationDetailSheet metadata card instead of the hardcoded "مدیر سیستم" label per FR-001 (partial)
- [X] T027 Insert variable chips (`{نام}`, `{تلفن}`…) at the current cursor position of the message/task textarea instead of appending to the end of the string in `frontend/src/components/automations/automation-form-dialog.tsx` per US3/AC2 (partial)
- [X] T028 Preserve and allow editing of the full action list when editing an existing multi-action rule in `AutomationFormDialog` instead of loading only `actions[0]` and submitting `actions: [actionPayload]` which silently drops remaining actions per US3 multi-action sequencing (partial)
- [X] T029 Execute the four browser smoke scenarios from `specs/009-automation-builder-enhancements/quickstart.md` against the live stack and record evidence in `docs/04-implementation-log/` per FR-008 / SC-005 (partial)
- [X] T030 Reconcile `specs/009-automation-builder-enhancements/data-model.md` with the as-built implementation (string allow-lists + validators instead of `AutomationTrigger`/`AutomationActionType` enums; inline `AutomationRuleData` interface instead of `frontend/src/types/automation.ts`) per plan: data-model (partial)

---

## Phase 9: User Story 5 - Detail Sheet Visual Polish & Full Persian Labeling (Priority: P1)

**Goal**: Fix the four live-review issues: truncated rule titles, duplicate close button, misaligned badges in canvas cards, and raw English enum labels — per FR-011..014 and research.md §4–§7.

**Independent Test**: Open `/automations`, click "مشاهده جزئیات" on a rule with a long title; verify full title wraps in card and sheet header, exactly one close X exists, badges align on baseline, and trigger/action badges show Persian labels with small secondary technical keys.

- [X] T031 [US5] Remove the `truncate` class from the rule-title `<h3>` in `frontend/src/app/(dashboard)/automations/page.tsx` so long titles wrap fully in list cards per FR-011
- [X] T032 [US5] Remove the `truncate` class from `<SheetTitle>` and delete the custom close `<Button>` with `<X/>` from the header of `frontend/src/components/automations/automation-detail-sheet.tsx`, keeping the single built-in close control of `SheetContent` per FR-011/FR-012
- [X] T033 [US5] In `frontend/src/components/automations/automation-flow-canvas.tsx`: render Persian primary labels from `TRIGGER_META`/`ACTION_META` in the trigger, condition, and action badges, demoting the technical key (`on_lead_created`, `create_task`, …) to a small `dir="ltr"` secondary span per FR-014
- [X] T034 [US5] In `frontend/src/components/automations/automation-flow-canvas.tsx`: align badge rows on a consistent baseline (`items-center` headers, `py-0.5` badge padding replacing `py-0`, wrapping without ragged card heights) across all three node variants per FR-013
- [X] T035 [US5] Update `frontend/src/components/automations/__tests__/automation-components.test.tsx` to assert Persian primary badge labels and the presence of secondary technical keys, then run vitest
- [X] T036 [US5] Verify quickstart scenario 5 in the live browser (long-title wrap, single X, badge alignment, Persian labels) plus one 375px-width mobile screenshot of the open sheet (FR-010), and run `npm run typecheck` + `npm run lint` + `npm run build` in `frontend/` (bundle delta check per SC-004)

**Checkpoint**: US5 polish complete — sheet passes FR-011..014 and SC-006/SC-007.

---

## Edge-Case Disposition Notes

- **Deleting an Active Rule in Mid-Execution** (spec edge case): structurally N/A by design — ARQ worker jobs carry fully-rendered payloads (phone/subject/message strings), not rule IDs, so there is no obsolete rule ID to discard at execution time. The engine reads rules fresh from the DB at each event, so a deleted rule simply stops matching. Documented here per analyze finding E1; no task needed.
- **Task path note (T012)**: implemented as `frontend/src/components/automations/automation-form-dialog.tsx` (mode-based create/edit/duplicate dialog) — the plan's original `automation-edit-dialog.tsx` filename was corrected in plan.md per analyze finding I1.

---

## Dependencies & Execution Order

- **Phase 1–7 (T001–T024)**: Complete ✅
- **Phase 8 Convergence (T025–T030)**: Complete ✅
- **Phase 9 (T031–T036)**: Complete ✅ (live evidence: T037, log 2026-11-21-spec009-t037-phase9-evidence.md)
- **Phase 10 Convergence (T037)**: Complete ✅
- **Phase 11 Convergence (T038–T040)**: Complete ✅
- **Phase 12 Convergence (T041–T043)**: Complete ✅
- **Phase 13 Convergence (T044–T045)**: Complete ✅ (gates: typecheck/lint/vitest 4 · pytest 13)

## Implementation Strategy

Single-scope polish: T031 (list card) can run in parallel with T032–T034 (sheet + canvas); run gates (T036) last.

---

## Phase 10: Convergence

- [X] T037 CRITICAL: Produce the missing live verification evidence for the checked-off Phase 9 gates: execute quickstart scenario 5 against the live stack (long-title wrap in card and sheet header, exactly one close X, aligned canvas badges, Persian primary labels with secondary technical keys), capture one 375px-width mobile screenshot of the open detail sheet (FR-010), run `npm run build` in `frontend/` and record the bundle delta for the automation components per SC-004, and log all results in `docs/04-implementation-log/` per FR-008 / SC-005 (partial — T036 claims verification but no evidence exists)

---

## Phase 11: Convergence

- [X] T038 CRITICAL: Enforce the Constitution II mobile minimum 44×44px touch targets on the controls shipped by this feature — card icon buttons (`h-8 w-8 min-h-[36px]`), card status toggle (`h-7`), detail-sheet header toggle (`h-8 px-2.5`), and form-dialog action-bar/chip buttons (`h-7`) — raising them to ≥44px on mobile viewports while keeping compact sizes on `md:` and above per Constitution II (contradicts)
- [X] T039 Render the rule creation timestamp (`created_at`) as a Jalali date inside the AutomationDetailSheet metadata grid, using the existing Intl-based Jalali helpers in `frontend/src/lib/formatters.ts`, so the sheet shows the full US1 metadata set (name, author, creation timestamp, badge, counter) per FR-001 / US1 (partial)
- [X] T040 Implement `GET /api/v1/automations/{rule_id}` in `backend/app/api/automations.py` per `specs/009-automation-builder-enhancements/contracts/automation-contracts.md` §1 — `admin`/`sales_manager` RBAC, HTTP 404 for unknown id, `joinedload(AutomationRule.author)` so `author_name` resolves — matching the plan's "Detail & patch endpoints" scope (missing)

---

## Phase 12: Convergence

- [X] T041 CRITICAL: Raise the remaining sub-44px mobile touch targets on controls shipped by this feature — the detail-sheet footer buttons «ویرایش قانون / کپی / تکثیر / حذف قانون» in `frontend/src/components/automations/automation-detail-sheet.tsx` (`size="sm"` resolves to `min-h-[36px]` from `ui/button.tsx`) and the condition field/operator/value controls at `h-9` in `frontend/src/components/automations/automation-form-dialog.tsx` — using the same `h-11 md:h-8`-style pattern as T038, keeping compact sizes on `md:` and above per Constitution II (contradicts)
- [X] T042 Remove the uncalled `PUT /api/v1/automations/{rule_id}` full-replace endpoint from `backend/app/api/automations.py` (no FR/SC/task or frontend caller requires it; `PATCH` covers FR-002 and `contracts/automation-contracts.md` defines only GET/PATCH/POST) or, if kept, document it in `specs/009-automation-builder-enhancements/contracts/automation-contracts.md` per plan: contracts (unrequested)
- [X] T043 Add missing trust-boundary validation to `AutomationRuleUpdate` in `backend/app/schemas/automation.py`: enforce `max_length=150` on `name` (over-long PATCH names currently hit the DB varchar(150) constraint and surface as HTTP 500 instead of 422) and validate condition `op` against the five FR-005 operators (unknown ops silently evaluate as always-true in `_matches_conditions`) per FR-002 / FR-005 / Constitution VI (partial)

---

## Phase 13: Convergence

- [X] T044 CRITICAL: Raise the remaining sub-44px mobile touch targets on controls shipped by this feature — the trigger and action-type `SelectTrigger`s at `h-10` (40px) and the five action-parameter fields at `h-9` (36px: email subject, task title, activity-type select, due-days offset, stage-id) in `frontend/src/components/automations/automation-form-dialog.tsx`, plus the empty-state «ساخت اولین قانون» button (`size="sm"` → 36px) in `frontend/src/app/(dashboard)/automations/page.tsx` — using the same `h-11 md:h-9`-style responsive pattern as T038/T041, keeping compact sizes on `md:` and above per Constitution II (contradicts)
- [X] T045 Add the `author_name` field to the `GET /api/v1/automations/{id}` response example in `specs/009-automation-builder-enhancements/contracts/automation-contracts.md` §1 (added to `AutomationRuleResponse` by T026) so the contract matches the as-built schema per plan: contracts (partial)

---

## Phase 14: Convergence

- [X] T046 Move the condition `op` field_validator from `AutomationRuleUpdate` to `AutomationRuleBase` in `backend/app/schemas/automation.py` so `POST /api/v1/automations` also rejects unknown operators — today a create with an unknown op is stored and silently evaluates as always-true in `_matches_conditions` (backend/app/services/automation_service.py:132), the same trust-boundary gap T043 closed for PATCH per FR-005 / Constitution VI (partial)
