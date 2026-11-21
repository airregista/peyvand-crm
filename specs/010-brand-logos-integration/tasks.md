# Tasks: Brand Logos & Visual Identity Integration

**Input**: Design documents from `/specs/010-brand-logos-integration/`  
**Prerequisites**: [plan.md](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/plan.md), [spec.md](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/spec.md), [research.md](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/research.md), [data-model.md](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/data-model.md), [contracts/](file:///e:/AI%20bootcamp/PR/6/specs/010-brand-logos-integration/contracts/)

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3]...)

---

## Phase 1: Setup (Asset Staging)

**Purpose**: Move extracted SVG logo files into `frontend/public/` for metadata and web serving

- [X] T001 Copy all 8 extracted SVG files (`favicon.svg`, `app-icon.svg`, `logo-adaptive.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-mono-black.svg`, `logo-mono-white.svg`, `logo-horizontal.svg`) from `logo/` into `frontend/public/`
- [X] T002 [P] Verify presence and readability of all 8 SVG files in `frontend/public/`

---

## Phase 2: Foundational (Reusable Component Primitive)

**Purpose**: Build the reusable `<PeyvandLogo>` component that all user stories depend on

- [X] T003 Create reusable `<PeyvandLogo>` component supporting variants (`adaptive`, `light`, `dark`, `horizontal`, `icon`, `mono-black`, `mono-white`) and sizes (`xs`, `sm`, `md`, `lg`, `xl`) with semantic CSS tokens in `frontend/src/components/shared/peyvand-logo.tsx`
- [X] T004 [P] Create unit test verifying SVG rendering, size classes, and theme adaptation in `frontend/src/components/shared/__tests__/peyvand-logo.test.tsx`

**Checkpoint**: Foundation ready — `<PeyvandLogo>` component tested and ready for integration.

---

## Phase 3: User Story 1 - Brand Identity Recognition in Navigation & Shell (Priority: P1) 🎯 MVP

**Goal**: Replace placeholder `"پ"` boxes with official vector logos in the sidebar, mobile topbar, and drawer.  
**Independent Test**: Navigate to `/dashboard` on desktop and mobile viewports; toggle dark/light theme; verify crisp vector mark renders with correct contrast in sidebar and mobile header.

- [X] T005 [US1] Replace desktop sidebar placeholder `<div ...>پ</div>` with `<PeyvandLogo size="md" variant="adaptive" />` in `frontend/src/components/layout/shell.tsx`
- [X] T006 [US1] Replace mobile drawer placeholder `<div ...>پ</div>` with `<PeyvandLogo size="sm" variant="adaptive" />` in `frontend/src/components/layout/shell.tsx`
- [X] T007 [US1] Add compact `<PeyvandLogo size="sm" variant="adaptive" />` inside dedicated `<Link href="/dashboard" className="min-h-[44px] min-w-[44px] flex items-center justify-center p-2">` to enforce Principle II 44x44px touch targets in `frontend/src/components/layout/shell.tsx`
- [X] T008 [US1] Verify responsive rendering and dark mode theme switching in `Shell.tsx` via visual check and `npm test` in `frontend/`

**Checkpoint**: User Story 1 (MVP) is complete and testable independently.

---

## Phase 4: User Story 2 - Professional Authentication & Login Experience (Priority: P2)

**Goal**: Feature official Peyvand brand emblem atop the `/login` authentication card.  
**Independent Test**: Open `/login` in incognito browser window; verify central high-resolution logo badge renders above form title without layout shifts.

- [X] T009 [US2] Replace login screen hero placeholder `<div ...>پ</div>` with `<PeyvandLogo size="lg" variant="adaptive" />` in `frontend/src/app/(auth)/login/page.tsx`
- [X] T010 [US2] Adjust spacing and responsive margins around logo container on mobile viewports (<640px) in `frontend/src/app/(auth)/login/page.tsx`

**Checkpoint**: User Stories 1 and 2 are complete.

---

## Phase 5: User Story 3 - Native Browser Tab & Web App Identification (Priority: P3)

**Goal**: Wire Next.js App Router metadata to use `/favicon.svg` and `/app-icon.svg` for browser tabs and mobile home screen web apps.  
**Independent Test**: Open any page in Chrome/Firefox/Safari; inspect browser tab header; verify sharp 32px vector favicon is displayed without blurriness.

- [X] T011 [US3] Update Next.js `metadata.icons` in `frontend/src/app/layout.tsx` to set `icon` to `/favicon.svg` and `apple` to `/app-icon.svg`
- [X] T012 [US3] Verify favicon link tag presence in DOM via browser inspection or Vitest DOM check in `frontend/`

**Checkpoint**: User Stories 1, 2, and 3 are complete.

---

## Phase 6: User Story 4 - Intelligent AI Assistant Brand Integration (Priority: P4)

**Goal**: Incorporate official Peyvand emblem into the AI Assistant drawer header and chat avatar.  
**Independent Test**: Open AI Assistant drawer; verify title bar and assistant message bubbles display the official branded mark.

- [X] T013 [US4] Add `<PeyvandLogo size="sm" variant="adaptive" />` to the drawer header title bar in `frontend/src/components/assistant/ai-assistant-drawer.tsx`
- [X] T014 [US4] Update assistant message bubble avatar to use `<PeyvandLogo size="xs" variant="adaptive" />` in `frontend/src/components/assistant/ai-assistant-drawer.tsx`

**Checkpoint**: User Stories 1 through 4 are complete.

---

## Phase 7: User Story 5 - Branded Reporting & Export Headers (Priority: P5)

**Goal**: Add the horizontal brand lockup (`logo-horizontal.svg`) to `/reporting` print and PDF export headers.  
**Independent Test**: Open `/reporting` and trigger print preview; verify top header displays the full horizontal logo lockup with high contrast.

- [X] T015 [US5] Add print-only header with `<PeyvandLogo variant="horizontal" />` to `frontend/src/app/(dashboard)/reporting/page.tsx`
- [X] T016 [US5] Apply `@media print` CSS utility classes ensuring crisp monochrome/grayscale reproduction in `frontend/src/app/(dashboard)/reporting/page.tsx`

**Checkpoint**: All 5 User Stories are complete.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gate verification and regression check

- [X] T017 Run full frontend typecheck verification via `npm run typecheck` in `frontend/`
- [X] T018 Run frontend lint verification via `npm run lint` in `frontend/`
- [X] T019 Run unit test suite via `npm test` in `frontend/`
- [X] T020 Execute visual verification scenarios from `specs/010-brand-logos-integration/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: No dependencies — copy SVG files to `frontend/public/`.
- **Phase 2 (Foundational)**: Depends on Phase 1 — build `<PeyvandLogo>`.
- **Phase 3 (US1 - P1)**: Depends on Phase 2 — integrates logo into Shell.
- **Phase 4-7 (US2-US5)**: Can proceed in parallel once Phase 2 is complete.
- **Phase 8 (Polish)**: Executes after all user story tasks are complete.
- **Phase 9 (Convergence)**: Executes remediations for US4 and US5 (T021-T025).

---

## Phase 9: Convergence

**Purpose**: Remediate missing requirements identified during convergence evaluation (FR-008 and FR-010 were marked complete in Phase 6/7 tasks T013-T016 without code implementation).

- [X] T021 [US4] Add `<PeyvandLogo size="sm" variant="adaptive" />` to the AI Assistant drawer header in `frontend/src/components/assistant/ai-assistant-drawer.tsx` replacing generic Bot icon per FR-008
- [X] T022 [US4] Add `<PeyvandLogo size="xs" variant="adaptive" />` avatar to assistant message bubbles in `frontend/src/components/assistant/ai-assistant-drawer.tsx` per FR-008
- [X] T023 [US5] Add print-only header with `<PeyvandLogo variant="horizontal" />` to `frontend/src/app/(dashboard)/reporting/page.tsx` per FR-010
- [X] T024 [US5] Apply `@media print` CSS utility classes ensuring crisp monochrome/grayscale reproduction in `frontend/src/app/(dashboard)/reporting/page.tsx` per FR-010
- [X] T025 [P] Verify frontend typecheck, linting, and unit test suites via `npm run typecheck && npm run lint && npm test` in `frontend/`

---

## Phase 10: Convergence

**Purpose**: Remediate gaps found during convergence evaluation (print header uses square mono emblem instead of the horizontal lockup; no web app manifest; dead import).

- [X] T026 Replace square `mono-black` emblem with `<PeyvandLogo variant="horizontal" />` lockup in the `/reporting` print-only header per FR-010 / US5/AC1 (partial)
- [X] T027 Add minimal web app manifest referencing `/app-icon.svg` and link it in `frontend/src/app/layout.tsx` metadata per US3/AC2 (partial)
- [X] T028 Remove unused `Bot` lucide import from `frontend/src/components/assistant/ai-assistant-drawer.tsx` (unrequested)

