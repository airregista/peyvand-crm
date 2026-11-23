# Feature Specification: Frontend Codebase Cleanup, Dead Code Elimination, and Architecture Normalization

**Feature Branch**: `017-frontend-codebase-cleanup`

**Created**: 2026-11-24

**Status**: Draft

**Input**: User description: "همه موارد رو درست کن" (Remediate all vetted code health findings and eliminate hand-made/ad-hoc components across the frontend architecture:
1. Standardizing non-shadcn components:
   - `switch.tsx` using `@radix-ui/react-switch`.
   - `shamsi-date-picker.tsx` using accessible `Popover`.
   - `components/charts/` (`bar-chart`, `funnel-chart`, `gauge-chart`) aligned with design system tokens and `@/components/ui/chart`.
   - `shell.tsx` mobile navigation drawer refactored to use shadcn `<Sheet>`.
   - `ai-assistant-drawer.tsx` refactored to use shadcn `<Sheet>`.
   - `notification-bell.tsx` popover menu refactored to use accessible `Popover`/`DropdownMenu`.
   - `toast.tsx` standardized with accessible primitives (eliminating raw `<button>`).
   - `pagination-footer.tsx` refactored to standard shadcn `Pagination`.
2. Eliminating dead code (`alert.tsx`, `form.tsx`, unused exports/types in `lib/`).
3. Deduplicating Persian/Arabic digit normalization into a single shared function (`toAsciiDigits`).
4. Centralizing `API_BASE_URL` fallback and magic constants in `constants.ts`.
5. Adopting `PhoneField` across all forms (`company-dialog.tsx` and `login/page.tsx`).
6. Unifying `leads-metrics-bar.tsx` and `pipeline-metrics-bar.tsx` into a shared `SegmentedMetricsBar`.
7. Dynamically mapping role select options from `roleLabelMap` in `admin/users/page.tsx`.
8. Normalizing `edit-user-quota-modal.tsx` to `edit-user-quota-dialog.tsx`.
9. Replacing 42 hardcoded hex colors in `peyvand-logo.tsx` with semantic theme tokens/CSS variables.
10. Enforcing strict typing on `TrashItem` in `trash/page.tsx`).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consistent Form Inputs & Phone Validation (Priority: P1)

Users and sales managers interacting with customer, company, and authentication forms experience consistent input formatting, bidirectional handling (LTR for phone numbers with Persian UI labels), and unified validation feedback without broken layout or ad-hoc error messages.

**Why this priority**: Directly impacts data capture integrity and user experience across core CRM entity creation workflows. Replaces fragile, unnormalized manual inputs with the battle-tested, accessible `PhoneField` component in both `CompanyDialog` and `LoginPage`.

**Independent Test**: Open the company creation dialog (`CompanyDialog`) and the login page (`LoginPage`), input various phone numbers (Persian digits, landlines with provincial codes, mobile numbers), and verify automatic digit normalization, error indicators, and form submission.

**Acceptance Scenarios**:

1. **Given** a user opens the company creation or editing modal (`CompanyDialog`), **When** they type or paste a phone number containing Persian or Arabic digits (`۰۹۱۲...`), **Then** the input automatically normalizes to standard ASCII digits and formats according to Iranian telecommunication standards via `PhoneField`.
2. **Given** a user enters an invalid phone number in `CompanyDialog` or `LoginPage`, **When** the input loses focus or the form is submitted, **Then** an explicit Persian error message ("شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود") is displayed cleanly without custom style overrides.
3. **Given** the login page (`app/(auth)/login/page.tsx`), **When** entering phone and OTP, **Then** phone entry uses `PhoneField` (or its underlying `normalizePhone`), and OTP input slicing references `OTP_CODE_LENGTH` from `constants.ts` rather than hardcoded `.slice(0, 5)`.

---

### User Story 2 - Standardizing Non-Shadcn Primitives, Drawers & Popovers (Priority: P1)

Developers and users interact with standardized, accessible UI primitives that adhere strictly to shadcn/ui and Radix UI specifications, eliminating ad-hoc overlay layers, manual translate animations, and unstyled raw buttons.

**Why this priority**: Enforces Project Constitution Principle II (strict prohibition against ad-hoc/raw HTML implementations of standard primitives and mandatory `<Sheet>` for drawers) and removes dead assets (`alert.tsx`, `form.tsx`) that create bundle bloat and developer confusion.

**Independent Test**:
1. Open the mobile menu on a small viewport and verify it opens via shadcn `Sheet` with standard escape-key and outside-click dismissal.
2. Open the AI Assistant and verify its side drawer operates cleanly via `<Sheet>` without manual backdrop `div` elements.
3. Click the notification bell and verify it opens as an accessible `Popover` with automatic collision detection.
4. Inspect `switch.tsx` to confirm it wraps the official `@radix-ui/react-switch` primitive.
5. Inspect `toast.tsx` to confirm dismiss triggers utilize accessible button primitives without raw `<button>`.

**Acceptance Scenarios**:

1. **Given** a mobile viewport (< lg), **When** a user clicks the hamburger menu in `Shell`, **Then** the mobile navigation opens using shadcn `<Sheet>` and `<SheetContent side="right">` with smooth focus trapping and body scroll lock.
2. **Given** the AI assistant floating trigger button, **When** clicked, **Then** the assistant panel slides in using shadcn `<Sheet>` without custom `fixed inset-0` or `e.stopPropagation()` handlers.
3. **Given** the notification bell in the top navigation, **When** toggled, **Then** the notifications panel opens as an accessible Radix `Popover` (or `DropdownMenu`) anchored to the bell button with auto-placement.
4. **Given** the `Switch` component in `src/components/ui/switch.tsx`, **When** rendered in forms or settings tables, **Then** it operates using `@radix-ui/react-switch` with standard `SwitchPrimitives.Root` and `SwitchPrimitives.Thumb`.
5. **Given** the `ShamsiDatePicker` in `src/components/calendar/shamsi-date-picker.tsx`, **When** toggling the date grid, **Then** it uses shadcn/Radix `Popover` rather than a global `document.addEventListener("mousedown")` listener.
6. **Given** system toasts in `src/components/ui/toast.tsx`, **When** rendered, **Then** dismiss actions use accessible button components and announce to assistive technologies.
7. **Given** the frontend source tree, **When** examining `src/components/ui/`, **Then** dead primitives `alert.tsx` and `form.tsx` are completely removed.

---

### User Story 3 - Design System Purity & Hex Color Theme Alignment (Priority: P2)

Users toggling between light and dark themes see flawless, high-contrast visual styling across brand logos, charts, and paginated footers without unstyled raw hex colors or inconsistent palette overrides.

**Why this priority**: Eliminates 42 hardcoded hex color values in `peyvand-logo.tsx`, standardizes `pagination-footer.tsx` with shadcn `Pagination`, and aligns visual charts in `components/charts/` (`bar-chart.tsx`, `funnel-chart.tsx`, `gauge-chart.tsx`) with semantic design system tokens (`hsl(var(--primary))`, `hsl(var(--card))`, `hsl(var(--accent))`), satisfying Constitution Principle II.

**Independent Test**: Switch the CRM between light and dark mode, confirming that `PeyvandLogo`, the Bar Chart, the Funnel Chart, the Gauge Chart, and the Pagination controls adapt their fills, strokes, and tracks seamlessly using CSS variables.

**Acceptance Scenarios**:

1. **Given** the brand logo component `src/components/shared/peyvand-logo.tsx`, **When** rendered across any header, drawer, or login view, **Then** emblem and wordmark paths consume semantic CSS variables/tokens (`hsl(var(--primary))`, `hsl(var(--muted-foreground))`, `currentColor`, etc.) rather than hardcoded hex literals (`#68727D`, `#090D12`, `#C4F91A`).
2. **Given** chart components in `src/components/charts/` (`bar-chart.tsx`, `funnel-chart.tsx`, `gauge-chart.tsx`), **When** displaying metric values, **Then** all progress bars, SVG arcs, and text badges strictly use semantic design tokens and integrate with `@/components/ui/chart` container standards where applicable.
3. **Given** lists in leads and customers, **When** pagination renders, **Then** `PaginationFooter` composes standard shadcn `Pagination` primitives with accessible next/prev and page links.

---

### User Story 4 - Unified Metric Distribution Visualization & Digit Normalization (Priority: P2)

Users viewing leads and sales pipelines see consistent, high-contrast, segmented ratio distribution bars across marketing and deal funnels, while developers maintain a single shared component rather than duplicate copy-pasted implementations.

**Why this priority**: Eliminates more than 350 lines of duplicate code across `leads-metrics-bar.tsx` and `pipeline-metrics-bar.tsx` while ensuring identical Persian typography, responsive segmented tracks, and accessibility semantics. Deduplicates Persian/Arabic numeral conversion into one canonical utility.

**Independent Test**:
1. Render both the Leads page and the Pipeline Kanban page, verifying that both display the segmented distribution bar using the shared `SegmentedMetricsBar` component.
2. Convert various numbers with Persian/Arabic digits and verify identical output across formatters, phone validation, and time picker.

**Acceptance Scenarios**:

1. **Given** leads or pipeline stages with deal counts, **When** rendered on desktop or mobile, **Then** the distribution is visualized using a shared, accessible `SegmentedMetricsBar` component in `src/components/shared/` with semantic theme tokens.
2. **Given** any component converting Persian/Arabic digits to ASCII (time pickers, phone inputs, money inputs), **When** processing strings with eastern numerals, **Then** all callers invoke a single unified `toAsciiDigits` utility in `src/lib/formatters.ts` (retiring duplicate implementations in `validations.ts` and `time-picker.tsx`).

---

### User Story 5 - Configuration Centralization, Admin Role Map Dynamic Binding & Type Safety (Priority: P2)

System administrators managing user accounts and viewing soft-deleted items in the trash experience robust type safety without runtime property errors, while user roles are dynamically mapped from the centralized label definitions and fallback URLs are centralized.

**Why this priority**: Eliminates `any` casting in critical administrative tables (`trash/page.tsx`), replaces three redundant hardcoded role `<SelectItem>` blocks with single-source data mapping, standardizes dialog naming, and eliminates hardcoded API URLs.

**Independent Test**:
1. Navigate to `/admin/users` as an administrator; verify that role select controls in the filter bar, desktop table, and mobile cards render dynamically from `roleLabelMap`.
2. Inspect `trash/page.tsx` and verify that all item operations use `TrashItem` without `any`.
3. Check `API_BASE_URL` in `constants.ts` and confirm hooks and pages import it from one source.

**Acceptance Scenarios**:

1. **Given** the user administration page (`admin/users/page.tsx`), **When** role filters, table selectors, and mobile card role dropdowns render, **Then** all `<SelectItem>` options are generated dynamically from `roleLabelMap` rather than duplicated static strings.
2. **Given** the trash management page (`trash/page.tsx`), **When** items are retrieved and filtered by entity type, **Then** records are strongly typed with the `TrashItem` interface, ensuring autocomplete and compile-time verification.
3. **Given** `NEXT_PUBLIC_API_URL` is undefined or customized, **When** `useReportingStream` or `campaigns/page.tsx` initializes, **Then** both subscribe to stream endpoints constructed using the single, authoritative `API_BASE_URL` constant from `src/lib/constants.ts`.
4. **Given** the quota editing dialog, **When** referenced across the project, **Then** it follows project conventions with filename `edit-user-quota-dialog.tsx` and updated imports.

---

### Edge Cases

- **Mixed Numeral Inputs**: When user input combines Persian (`۰-۹`), Arabic-Indic (`٠-٩`), and Western ASCII digits with hyphens or whitespace, the unified digit normalizer must reliably extract clean ASCII numerals without corrupting characters.
- **Empty Metric Distribution**: When leads or pipeline stages contain zero total items or zero value, `SegmentedMetricsBar` must render a graceful fallback or empty indicator without zero-division NaN errors.
- **Dynamic Role Additions**: If new roles are added to `roleLabelMap` in the future, user admin dropdowns must automatically reflect them without modifying view JSX.
- **Modal Naming Refactoring**: Renaming `edit-user-quota-modal.tsx` to `edit-user-quota-dialog.tsx` must preserve all export signatures and update every consumer import (`admin/users/page.tsx`, etc.) without regression.
- **Theme Switching on Brand Logo**: When switching between light and dark themes, SVG paths in `PeyvandLogo` must immediately reflect theme CSS variables without requiring page reload.
- **Nested Drawers and Overlays**: When opening the mobile menu or AI assistant while a dialog is open, the z-index stacking of Radix `Sheet` and `Dialog` must prevent background click leaks or overlay trapping.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST replace the ad-hoc button/hidden-input implementation of `frontend/src/components/ui/switch.tsx` with the official accessible implementation wrapping `@radix-ui/react-switch`.
- **FR-002**: The system MUST refactor `frontend/src/components/calendar/shamsi-date-picker.tsx` to use the shadcn/Radix `Popover` primitive for floating dropdown display and click-outside dismissal, removing the global `document.addEventListener("mousedown")` listener.
- **FR-003**: The system MUST refactor `bar-chart.tsx`, `funnel-chart.tsx`, and `gauge-chart.tsx` in `frontend/src/components/charts/` to utilize semantic design system tokens and align with the `@/components/ui/chart` container styling standards.
- **FR-004**: The system MUST remove dead UI primitives `frontend/src/components/ui/alert.tsx` and `frontend/src/components/ui/form.tsx` from the project.
- **FR-005**: The system MUST consolidate Persian and Arabic digit normalization into a single authoritative function `toAsciiDigits` in `frontend/src/lib/formatters.ts` and refactor `validations.ts` and `time-picker.tsx` to consume this single helper.
- **FR-006**: The system MUST declare the canonical `API_BASE_URL` constant with environment fallback in `frontend/src/lib/constants.ts` and import it across `lib/api.ts`, `hooks/use-reporting-stream.ts`, and `app/(dashboard)/campaigns/page.tsx`.
- **FR-007**: The system MUST refactor both `frontend/src/components/customers/company-dialog.tsx` and `frontend/src/app/(auth)/login/page.tsx` to utilize `PhoneField` from `@/components/shared/phone-field` for phone entry.
- **FR-008**: The system MUST extract the shared visual and structural patterns of `LeadsMetricsBar` and `PipelineMetricsBar` into a reusable `SegmentedMetricsBar` component in `frontend/src/components/shared/segmented-metrics-bar.tsx`.
- **FR-009**: The system MUST dynamically render user role options across all selectors in `frontend/src/app/(dashboard)/admin/users/page.tsx` by mapping from `roleLabelMap` in `@/lib/label-maps`.
- **FR-010**: The system MUST type-bind data elements in `frontend/src/app/(dashboard)/trash/page.tsx` using the `TrashItem` interface from `@/lib/types`.
- **FR-011**: The system MUST rename `frontend/src/components/analytics/edit-user-quota-modal.tsx` to `edit-user-quota-dialog.tsx` to comply with the project's dialog naming standard.
- **FR-012**: The system MUST replace inline numeric literals for OTP length (`.slice(0, 5)`) in `login/page.tsx` with `OTP_CODE_LENGTH` from `@/lib/constants`.
- **FR-013**: The system MUST replace hardcoded `page_size=50` query strings in `activity-dialog.tsx` and `campaign-log-sheet.tsx` with appropriate constants from `@/lib/constants`.
- **FR-014**: The system MUST replace the 42 hardcoded hex color literals in `frontend/src/components/shared/peyvand-logo.tsx` with theme-aware CSS variables or design tokens (`hsl(var(--primary))`, `hsl(var(--accent))`, `currentColor`, etc.).
- **FR-015**: The system MUST refactor the mobile navigation drawer in `frontend/src/components/layout/shell.tsx` to use shadcn `<Sheet>` and `<SheetContent side="right">` from `@/components/ui/sheet`, eliminating manual `fixed inset-0` overlays and `translate-x` classes.
- **FR-016**: The system MUST refactor the AI Assistant drawer in `frontend/src/components/assistant/ai-assistant-drawer.tsx` to use shadcn `<Sheet>` and `<SheetContent>`, eliminating manual `fixed inset-0` overlays and `e.stopPropagation()` handlers.
- **FR-017**: The system MUST refactor the notification menu in `frontend/src/components/layout/notification-bell.tsx` to use an accessible `Popover` (or `DropdownMenu`) primitive, eliminating the manual `fixed inset-0` backdrop overlay.
- **FR-018**: The system MUST standardize `frontend/src/components/ui/toast.tsx` to use accessible toast primitives, eliminating the raw `<button>` dismiss tag and ensuring proper ARIA live region announcements.
- **FR-019**: The system MUST refactor `frontend/src/components/shared/pagination-footer.tsx` to compose shadcn standard pagination primitives (`Pagination`, `PaginationContent`, `PaginationItem`), providing accessible numbered and directional navigation.

### Key Entities

- **`TrashItem`**: Canonical representation of a soft-deleted CRM record containing `id`, `entity_type` (deal, customer, lead, company), `title`, `deleted_at`, `deleted_by`, and metadata required for restore or permanent purge.
- **`SegmentedMetricSlice`**: Data structure representing an individual slice of a distribution bar, including `key`, `label`, `count`, `percentage`, `colorToken`, and optional filter callback.
- **`RoleLabelMap`**: Key-value mapping associating system RBAC role keys (`admin`, `sales_manager`, `sales_agent`) with localized Persian descriptive titles.
- **`ThemeDesignTokens`**: Semantic color tokens (`--primary`, `--accent`, `--card`, `--muted-foreground`) governing styling across both UI components and SVG vector assets.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of TypeScript compilation checks (`npm run typecheck`) and ESLint checks (`npm run lint`) pass with zero errors.
- **SC-002**: 100% of UI primitives in `src/components/ui/` use official Radix UI primitives, with `switch.tsx` wrapping `@radix-ui/react-switch` and zero manual `mousedown` listeners in date pickers.
- **SC-003**: Zero unreferenced UI primitive files exist under `src/components/ui/` in production builds (`alert.tsx` and `form.tsx` deleted).
- **SC-004**: Digit conversion logic is consolidated to exactly 1 source function across the entire frontend codebase.
- **SC-005**: Zero occurrences of raw fallback API URL strings (`http://localhost:8000/api/v1`) exist outside the centralized constants module.
- **SC-006**: All role select components render dynamically from `roleLabelMap`, with 0 hardcoded `<SelectItem>` role strings in `admin/users/page.tsx`.
- **SC-007**: The trash management interface operates with 100% strict `TrashItem` typing with zero `any` type assertions on item records.
- **SC-008**: 0 raw hex color strings remain hardcoded in `peyvand-logo.tsx`, with all fills and strokes mapped to semantic theme tokens.
- **SC-009**: Code duplication between `LeadsMetricsBar` and `PipelineMetricsBar` is reduced by at least 150 lines via `SegmentedMetricsBar`.
- **SC-010**: Zero custom `fixed inset-0` overlay workarounds remain in `shell.tsx`, `ai-assistant-drawer.tsx`, or `notification-bell.tsx`, with 100% of drawers and popovers utilizing shadcn `Sheet` and `Popover` primitives.
- **SC-011**: Zero raw `<button>` elements remain in `toast.tsx`, with all dismiss triggers utilizing accessible button primitives.

## Assumptions

- Next.js 16 (App Router) and TypeScript 5.4+ remain the project's frontend runtime environment.
- Radix UI and Tailwind CSS primitives remain the sole structural foundation for all UI components, adhering to Project Constitution Principle II.
- Existing backend API endpoint schemas (`/api/v1/trash`, `/api/v1/reporting/stream`, `/api/v1/campaigns/stream`) are preserved without requiring backend data migrations.
- The Vazirmatn font family and native Right-to-Left (RTL) styling conventions are maintained without visual regression.
