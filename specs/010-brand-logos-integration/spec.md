# Feature Specification: 010-brand-logos-integration

**Feature Branch**: `010-brand-logos-integration`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "در فولدر logo انواع لوگو ها رو برای این پروژه قرار دادم در هر جایی که نیاز هست ازشون استفاده کن"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Brand Identity Recognition in Navigation & Shell (Priority: P1)

As an authenticated system user (Admin, Sales Manager, or Sales Agent) accessing Peyvand CRM on desktop workstations or mobile devices, I want to see the official, high-definition Peyvand CRM logo clearly displayed in the navigation sidebar, mobile header, and drawer menu instead of temporary placeholder boxes, so that I experience a polished, cohesive, professional enterprise brand identity that adapts seamlessly to light and dark themes.

**Why this priority**: Navigation and shell headers are the primary visual anchor seen on every single page of the application (100% of user sessions). Replacing rudimentary text placeholders ("پ") with the engineered brand emblem establishes immediate product credibility and visual hierarchy.

**Independent Test**: Navigate to any dashboard page (`/dashboard`, `/leads`, `/customers`, etc.) on both desktop and mobile screen sizes, toggle between light and dark themes, and verify that the crisp, vector Peyvand CRM emblem renders with perfect resolution, correct contrast, and appropriate brand margins.

**Acceptance Scenarios**:

1. **Given** a user is logged into the CRM on a desktop screen, **When** they view the persistent sidebar, **Then** the official Peyvand CRM emblem mark is rendered at the top header with sharp vector lines and brand color accents, linking back to `/dashboard`.
2. **Given** a user is on a mobile device, **When** viewing the top navigation bar or opening the mobile drawer menu, **Then** the compact Peyvand brand icon is displayed with crisp clarity and appropriate touch targets.
3. **Given** a user switches the theme between light mode and dark mode, **When** the theme transition occurs, **Then** the logo smoothly transitions its strokes, fills, and contrast to match the active background (Obsidian black in light mode, Ice white in dark mode, maintaining the Neon Lime highlight) without visual glitches or inverted artifacts.

---

### User Story 2 - Professional Authentication & Login Experience (Priority: P2)

As a sales agent or administrator arriving at the login portal, I want to see the prominent official Peyvand brand identity and typography atop the authentication card, so that I have complete confidence in the security and authenticity of the enterprise workspace.

**Why this priority**: The login page (`/login`) is the first screen encountered by users and external stakeholders. A placeholder box undermines enterprise trust, whereas the official brand mark sets an executive, polished tone.

**Independent Test**: Open the login screen in an incognito browser window, verify the central brand badge above the OTP login form, and confirm that it scales cleanly across high-DPI retina screens and mobile displays.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor opens `/login`, **When** the page renders, **Then** the central header displays the official Peyvand brand mark with high-resolution vector geometry, accompanied by "سامانه ارتباط با مشتریان پیوند" in Vazirmatn typography.
2. **Given** the login card on mobile viewports (<640px), **When** the viewport width decreases, **Then** the logo maintains proportional spacing, zero overflow, and crisp legibility without crowding the OTP phone input field.

---

### User Story 3 - Native Browser Tab & Web App Identification (Favicon & PWA Icons) (Priority: P3)

As a daily CRM user with multiple browser tabs or pinned web apps, I want the Peyvand CRM tab to show a distinctive, optimized browser favicon and mobile touch icon, so that I can immediately identify and switch to my CRM tab among dozens of open browser tabs or launch it directly from my device homescreen.

**Why this priority**: Without a dedicated favicon, modern browsers display a generic globe or blank document icon, causing tab disorientation and loss of daily productivity.

**Independent Test**: Open the application in Google Chrome, Firefox, or Safari; inspect the browser tab title and favicon slot; bookmark the page or save to homescreen; verify that the simplified, high-contrast 32px favicon is displayed without blurriness.

**Acceptance Scenarios**:

1. **Given** any page in the CRM is loaded, **When** inspecting the browser tab header, **Then** the browser tab displays the custom, simplified Peyvand vector favicon (`favicon.svg`) with sharp lines even at 16x16 and 32x32 pixel sizes.
2. **Given** a user adds the CRM to their home screen on mobile or desktop, **When** inspecting the web application manifest and Apple touch icon, **Then** the dedicated squircle app icon (`app-icon.svg`) is used as the application launcher icon.

---

### User Story 4 - Intelligent AI Assistant Brand Integration (Priority: P4)

As a sales manager interacting with the AI Assistant drawer, I want the assistant's floating trigger, header badge, and chat avatar to reflect the Peyvand brand identity, so that the intelligent assistant feels like a native, cohesive capability of the Peyvand platform rather than a detached third-party add-on.

**Why this priority**: The AI assistant is a cornerstone differentiator in Peyvand CRM (Principle V). Giving the AI agent the official Peyvand emblem elevates the perceived integration and enterprise intelligence.

**Independent Test**: Click the floating assistant trigger button on any dashboard page, verify the drawer header icon and incoming assistant message avatars, and confirm that the Peyvand brand mark is integrated into the assistant identity.

**Acceptance Scenarios**:

1. **Given** the AI Assistant drawer is opened, **When** viewing the drawer title bar, **Then** the header badge incorporates the Peyvand brand emblem next to "دستیار هوشمند پیوند".
2. **Given** assistant messages and Generative UI widgets stream in the chat timeline, **When** assistant responses appear, **Then** the avatar displays the branded Peyvand mark rather than a generic robot icon.

---

### User Story 5 - Branded Reporting & Export Headers (Priority: P5)

As an executive or sales manager generating performance reports, pipeline summaries, or campaign previews, I want print views and export documents to include the full horizontal Peyvand brand lockup ("PEYVAND CLOUD CRM"), so that shared analytics and customer-facing materials carry official enterprise branding.

**Why this priority**: Reports and campaign previews frequently get printed or exported for stakeholders. A standardized brand header ensures consistent external representation.

**Independent Test**: Navigate to `/reporting`, initiate browser print/export preview, and verify that the print header features the clean horizontal logo lockup with high-contrast monochrome printing support.

**Acceptance Scenarios**:

1. **Given** a user views the analytics reporting screen or triggers a print preview, **When** the page header formats for export or presentation, **Then** the horizontal brand logo (`logo-horizontal.svg`) is rendered at top-end alignment.
2. **Given** a monochrome or grayscale printer is used, **When** printing reports, **Then** the logo maintains crisp legibility without murky gray artifacts.

---

## Edge Cases

- **High-DPI / Retina Scaling**: Vector SVG assets MUST render infinitely sharp across 1x, 2x, and 4x display densities without raster pixelation or blurry edges.
- **Dark Mode / Light Mode High-Contrast Switching**: The logo must never become invisible due to dark strokes on dark backgrounds or white strokes on white backgrounds; the adaptive version or theme-aware variant selection MUST ensure minimum WCAG AAA contrast ratio in all states.
- **RTL Directional Layout**: In horizontal lockups, the emblem mark and brand typography must respect Persian right-to-left reading flow when placed alongside Persian text strings, maintaining balanced margin spacing (`ms-` and `me-`).
- **Network / Asset Load Failures**: When served statically or inline, the logo components must render without layout shift (CLS = 0) and without broken image placeholders.
- **Micro-Scale Rendering (16px to 24px)**: Intricate vector details that become visual noise at micro sizes must use the dedicated simplified favicon version (`favicon.svg`) rather than shrinking the complex multi-node lockup.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide the full set of 8 official vector brand assets in the public web root (`frontend/public/`):
  - `logo-light.svg` (primary full-color for light backgrounds)
  - `logo-dark.svg` (primary full-color for dark backgrounds)
  - `logo-adaptive.svg` (dynamic theme-aware vector using `currentColor` and semantic CSS variables)
  - `logo-horizontal.svg` (wide lockup with emblem mark + PEYVAND CLOUD CRM wordmark)
  - `logo-mono-black.svg` (pure monochrome black for grayscale print/documents)
  - `logo-mono-white.svg` (pure monochrome white for inverted surfaces)
  - `favicon.svg` (simplified high-contrast 32x32 vector for browser tabs)
  - `app-icon.svg` (squircle app icon for PWA and mobile touch shortcuts)
- **FR-002**: System MUST configure HTML head metadata in the root layout (`app/layout.tsx`) referencing `favicon.svg` for browser tab icons and `app-icon.svg` for Apple touch icons.
- **FR-003**: System MUST provide a single reusable, zero-duplication React logo component (`PeyvandLogo`) in the design system supporting variant selection (`adaptive`, `horizontal`, `mark`, `app-icon`, `favicon`, `mono-black`, `mono-white`) and responsive size presets.
- **FR-004**: System MUST replace all temporary placeholder avatar boxes (e.g., `<div ...>پ</div>`) in the desktop navigation sidebar (`Shell.tsx`) with the official Peyvand CRM logo.
- **FR-005**: System MUST replace placeholder boxes in the mobile top navigation bar with the official compact brand mark.
- **FR-006**: System MUST replace placeholder boxes in the mobile drawer slide-out menu with the official brand logo.
- **FR-007**: System MUST replace the temporary placeholder badge on the authentication login card (`/login`) with the official Peyvand brand mark and accompanying Persian typography.
- **FR-008**: System MUST integrate the official brand mark into the AI Assistant drawer header and assistant chat avatars.
- **FR-009**: System MUST ensure that all logo renderings strictly adhere to the project constitution: no hardcoded hex styles in component wrappers, Vazirmatn typography alignment, full desktop and mobile parity, and WCAG accessibility standards (`aria-label`, `role="img"`).
- **FR-010**: System MUST support the horizontal logo lockup in executive reporting (`/reporting`) and print stylesheets.

### Key Entities

- **Brand Asset (Vector SVG)**: A standardized, standalone XML/SVG graphic asset engineered with monoline geometry, transparent background, and precise stroke weights (256x256 mark, 540x160 horizontal, 32x32 favicon).
- **Brand Display Context**: Any user-facing interface surface where the organization identity is presented (Shell Sidebar, Mobile Header, Mobile Drawer, Login Card, AI Assistant, Favicon, Export Document).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of temporary placeholder brand elements (the letter "پ" in generic colored squares) are completely eradicated from the entire application codebase.
- **SC-002**: Browser tab favicon is displayed correctly across all major browsers (Chrome, Edge, Firefox, Safari) immediately upon page load with zero 404 asset errors.
- **SC-003**: All logo variants render with 0ms visual delay and 0 Cumulative Layout Shift (CLS = 0) during theme switching and page navigation.
- **SC-004**: Full responsiveness and optical clarity verified across 100% of target viewport widths (from 360px mobile to 4K desktop screens).
- **SC-005**: 100% of logo usages utilize the centralized, reusable `PeyvandLogo` design system primitive or static public vectors, strictly maintaining Principle II (zero duplicated UI primitives).

---

## Assumptions

- The 8 SVG brand assets generated and stored in `logo/` represent the approved, final visual identity of Peyvand CRM.
- All modern browsers supporting SVG favicons will render `image/svg+xml` seamlessly; fallback raster formats are not required for modern evergreen browsers.
- Dark mode toggle in `Shell.tsx` uses standard `.dark` HTML class and CSS custom variables, which `PeyvandLogo` can observe natively.
