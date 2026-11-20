# Feature Specification: Comprehensive UI/UX Consistency, Design System Polish, and Refinement

**Feature Branch**: `006-ui-consistency-and-polish`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "تمامی دکمه و کارت ها رو از لحاظ تراز ها بررسی کن؛ تمای تگ های خام باعث ظاهر زشت شندن رو بررسی کن؛ تمای بااکس های ورودی که اعداد می پذیرند فارسی باشند رو بررسی کن؛ اعتبار سنجی تمامی ورودی های تلفن و ایمیل رو بررسی کن؛ کلا هر جا که اسکرول میشه با کامپوننت های shadcn زیباش کن؛ دراپ‌داون‌های خام در تمام بخش‌ها (تقویم، پایپ‌لاین، کمپین‌ها، اتومیشن‌ها) و رفع مشکل تراز عمودی متن؛ دیالوگ‌های ساده و قدیمی در حذف قانون اتومیشن، ارسال گروهی کمپین و ثبت موفق/ناموفق معامله همراه با نمایش شفاف دلیل خطا؛ امکان انتخاب هر روز دلخواه در تقویم برای موعد وظیفه؛ محدودیت طول ارقام و اعتبارسنجی شماره تماس (۱۱ رقم)؛ اصلاح هدر در صفحات بزرگ برای حذف المان‌های تکراری و تعبیه بهینه اعلان‌ها و دارک‌مود؛ رفع مشکل پنهان شدن انتهای سایدبار در صفحات با محتوای بلند؛ نمایش وضعیت جاری معامله با نشان (Badge) شفاف و جلوگیری از کلیک‌های بی‌اثر در معاملات نهایی‌شده (موفق/باخت) و ارائه بازخورد فوری (Toast) پس از ذخیره تغییرات یا تغییر وضعیت معامله."

## Clarifications

### Session 2026-11-20
- Q: آیا اعتبارسنجی شماره تماس در فرم‌های سرنخ و مشتریان باید صرفاً شماره‌های همراه ایران (۱۱ رقم با پیش‌شماره ۰۹) را مجاز بداند یا شماره‌های ثابت شرکتی با پیش‌شماره شهر (۱۱ رقم با پیش‌شماره ۰ مانند ۰۲۱) را نیز بپذیرد؟ → A: هر دو شماره همراه ایران (`09...`) و شماره ثابت کشوری با کد استان (`0...` - دقیقاً ۱۱ رقم) مجاز باشند.
- Q: هنگامی که یک معامله به وضعیت نهایی «موفق (Won)» یا «باخت (Lost)» می‌رسد، آیا کارشناس فروش می‌تواند مستقیماً آن را مجدداً به وضعیت «در جریان (Open)» بازگشایی کند یا بازگشایی معاملات نهایی‌شده صرفاً باید در اختیار مدیران (Admin / Sales Manager) باشد؟ → A: دکمه بازگشایی معامله («بازگشایی مجدد») فقط برای مدیران (Admin / Sales Manager) فعال باشد و برای کارشناس فروش قفل باشد.
- Q: در مودال ثبت وظیفه در تقویم (`/calendar`)، انتخاب تاریخ دلخواه شمسی برای موعد انجام وظیفه به چه صورت باید در اختیار کاربر قرار گیرد؟ → A: تقویم بازشونده ماهانه شمسی (Calendar Popover) با امکان انتخاب مستقیم روز، ماه و سال شمسی در کنار گزینه‌های بازه سریع.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Universal Button, Card, and Trigger Alignment (Priority: P1)

As a CRM user navigating through dashboards, leads, pipeline boards, campaigns, and calendars, I want all buttons, cards, and dropdown triggers to have flawless horizontal and vertical text alignment, centered icons, and uniform padding, so that the user interface looks polished, balanced, and structurally coherent in Right-to-Left (RTL) mode.

**Why this priority**: Inconsistent button heights, uncentered text baselines, misaligned icons, and uneven card padding significantly degrade the professional feel and readability of the application.

**Independent Test**: Can be tested by visiting `/dashboard`, `/leads`, `/pipeline`, `/calendar`, and `/campaigns`, visually verifying that:
1. Every button and dropdown trigger vertically centers its Persian text (`leading-none`, `items-center`).
2. Action icons (plus, edit, trash, search, phone) maintain consistent margins with labels (`gap-2` / `me-2`).
3. Cards in the dashboard, pipeline columns, and customer lists have uniform padding, vertically centered header titles, and aligned action footers.

**Acceptance Scenarios**:

1. **Given** any button, tab, or select trigger on any page, **When** rendered, **Then** text is centered along the vertical axis without drifting toward the top or bottom edge.
2. **Given** a button containing an icon and label, **When** rendered in RTL, **Then** the icon is positioned logically before the text with consistent spacing and optical alignment.
3. **Given** cards across Dashboard, Pipeline, Leads, and Automations, **When** displayed side by side or in a grid, **Then** headers, metrics, and footers align consistently across all cards.

---

### User Story 2 - Complete Eradication of Raw Unstyled HTML Tags (Priority: P1)

As a user interacting with forms, filters, and dialogs across Automations, Calendar, Campaigns, Pipeline, Leads, and Customer management, I want every input, dropdown, textarea, and dialog to use unified shadcn/ui components (`@/components/ui/`), so that no ugly, operating-system-default HTML tags (such as raw `<select>`, raw `<textarea>`, or native browser confirm dialogs) appear anywhere in the system.

**Why this priority**: Raw OS controls break theme consistency (light/dark mode), ignore RTL typography, and produce an unpolished appearance.

**Independent Test**: Can be tested by auditing the DOM across all routes (`/automations`, `/calendar`, `/campaigns`, `/pipeline`, `/leads`, `/customers`) and verifying that 100% of dropdowns use shadcn `Select`, 100% of multiline text areas use styled shadcn `Textarea`, and 100% of confirmations use shadcn `AlertDialog`.

**Acceptance Scenarios**:

1. **Given** filter bars or creation forms on `/calendar`, `/campaigns`, `/automations`, `/pipeline`, and deal sheets, **When** opening a selection dropdown, **Then** it renders as an animated shadcn `Select` popover with RTL alignment, theme styling, and checkmarks.
2. **Given** description and note inputs (e.g. Lead notes, Deal lost reason, Activity notes, Campaign message templates), **When** rendered, **Then** they use styled shadcn `Textarea` with smooth focus rings and theme-adaptive backgrounds.
3. **Given** destructive actions (e.g. deleting an automation rule, trashing an item), **When** clicked, **Then** an accessible shadcn `AlertDialog` displays instead of a browser-native alert.

---

### User Story 3 - Persian Localization for Numeric Inputs & Currency Values (Priority: P1)

As a Persian-speaking sales manager or agent entering monetary amounts, deal values, campaign budgets, or quantities, I want input fields that accept numbers to support Persian digits seamlessly, convert English/Persian numerals reliably, and display real-time Persian currency formatting (e.g., `معادل: ۱۸۵,۰۰۰,۰۰۰ تومان`), so that large financial figures are effortless to verify and read without transcription errors.

**Why this priority**: Financial values and numbers are central to CRM operations; forcing English numerals or unformatted raw numbers creates cognitive strain and leads to costly data entry mistakes.

**Independent Test**: Can be tested by opening the deal creation form or deal sheet, typing digits in Persian (`۱۲۳۴۵۶`) or English (`123456`), verifying that the input accepts both, normalizes the underlying value, and displays live formatted Persian currency with thousand separators below the input.

**Acceptance Scenarios**:

1. **Given** any numeric input (deal value, campaign budget, target amount), **When** the user types in Persian or English digits, **Then** the value is accepted, normalized, and displayed with clean readability.
2. **Given** a financial value input, **When** digits are entered, **Then** a helper label dynamically displays the formatted amount in Tomans with thousand separators in Persian digits (e.g. `معادل ۱۸۵,۰۰۰,۰۰۰ تومان`).
3. **Given** statistics, metric counters, list indices, and card values across all pages, **When** rendered, **Then** all numbers display using Persian digits (`toPersianDigits`).

---

### User Story 4 - Strict Phone & Email Input Validation with Persian Feedback (Priority: P1)

As a user creating or editing contacts, leads, customers, and team members, I want phone number and email fields to enforce strict format validation (maximum 11 digits accepting both Iranian mobile numbers starting with `09` and provincial corporate landlines starting with `0`, plus valid email syntax), with immediate Persian error messages and automatic character filtering, so that invalid or malformed communication channels never enter the database.

**Why this priority**: Corrupted phone numbers and broken email addresses cause failed SMS campaigns, broken automated notifications, and duplicated customer records.

**Independent Test**: Can be tested by opening the Lead or Customer creation forms, typing letters or typing more than 11 digits in the phone field (verifying rejection/truncation), submitting an invalid telephone (e.g. `1234`), submitting valid mobile (`09121234567`) and valid landline (`02188776655`), and submitting an invalid email (e.g. `user@com`), confirming clear Persian validation behavior.

**Acceptance Scenarios**:

1. **Given** any phone number input field, **When** typing, **Then** the field restricts length to exactly 11 characters (`maxLength={11}`) and filters out non-numeric characters automatically.
2. **Given** an entered phone number, **When** validated, **Then** it must match standard Iranian 11-digit telecommunication formats (mobile `^09\d{9}$` or provincial landline `^0[1-8]\d{9}$`); otherwise, a descriptive Persian error (`شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود`) displays.
3. **Given** a phone number pasted with country codes, spaces, or dashes (e.g. `+98 912 123 4567` or `۰۲۱-۸۸۷۷-۶۶۵۵`), **When** pasted, **Then** the input normalizes it into standard 11-digit format starting with `0`.
4. **Given** an email input field, **When** user enters text, **Then** it validates against standard RFC email syntax and displays a clear Persian error (`ایمیل وارد شده نامعتبر است`) if format is malformed.

---

### User Story 5 - Deal Sheet Status Indicator, Action Safety & Action Feedback Toasts (Priority: P1)

As a user managing deals, automation rules, and campaigns, I want:
1. The deal detail drawer to visibly display the current status of the deal (Open / Won / Lost) as a prominent color-coded badge next to the status label, and disable or visually indicate the active state on Won/Lost buttons so I never wonder why clicking "موفق" on an already won deal does not do anything.
2. Terminal deal status reopening control: when a deal is closed (Won/Lost), regular sales agents see a locked status badge without action buttons, while authorized managers (Admin / Sales Manager) have access to a secure "بازگشایی مجدد" (Reopen Deal) action to return the deal to Open status.
3. Immediate visual toast confirmation when I click "ذخیره تغییرات" or change deal status, so I know the update was successfully recorded.
4. Styled, accessible shadcn `AlertDialog` and `Dialog` modals instead of primitive browser `window.confirm` alerts, with transparent explanations when an operation fails.

**Why this priority**: Eliminates user confusion around deal states (where a user cannot tell why a won deal seems unresponsive), protects statistical accuracy by preventing accidental status changes by agents, removes jarring browser alerts, and provides immediate visual reassurance.

**Independent Test**: Can be tested by opening an existing won deal in `/pipeline` (verifying the green "موفق" status badge and disabled win button for agents, or reopen action for managers), modifying deal details and clicking "ذخیره تغییرات" (verifying the success toast notification), and clicking "حذف قانون" in Automations (verifying shadcn AlertDialog).

**Acceptance Scenarios**:

1. **Given** a deal detail sheet in `/pipeline`, **When** opened, **Then** next to "وضعیت جاری", a prominent badge displays the exact status ("موفق", "در جریان", or "باخت") with appropriate semantic coloring.
2. **Given** a deal that is already in `WON` or `LOST` state, **When** viewed by a regular sales agent, **Then** the status badge is locked and status buttons are disabled; **When** viewed by an admin or sales manager, **Then** a styled "بازگشایی مجدد" button is available to transition the deal back to `open` with confirmation.
3. **Given** a user clicks "ذخیره تغییرات" or changes a deal's stage or status, **When** the operation completes successfully, **Then** a visible toast notification confirms the change, and the deal drawer and pipeline reflect the updated state.
4. **Given** an automation rule in `/automations`, **When** the user clicks "حذف قانون", **Then** a styled shadcn `AlertDialog` opens with clear warning text, an "انصراف" button, and a destructive "حذف قطعی" button.
5. **Given** a campaign in `/campaigns`, **When** clicking "ارسال گروهی", **Then** a styled confirmation dialog confirms recipient count before execution.

---

### User Story 6 - Shamsi Calendar Date Picking, Global Scrollbars & Persistent Layout (Priority: P2)

As a sales agent working across long lists, calendar schedules, and desktop displays, I want:
1. An interactive Shamsi (Jalali) date picker popover in the calendar task modal to pick any specific calendar date visually alongside quick duration presets.
2. Sleek, theme-adaptive slim scrollbars across all scrollable containers and tables.
3. The desktop sidebar to remain pinned with its bottom profile card and AI Assistant permanently accessible without scrolling off screen.
4. The desktop top header to remain streamlined without duplicate brand logos.

**Why this priority**: Improves overall ergonomics and productivity across daily CRM workflows on desktop displays while maintaining authentic Jalali date consistency.

**Independent Test**: Can be tested by opening the new task modal in `/calendar`, clicking the Shamsi date popover picker, picking a custom Jalali day/month, saving the task, scrolling horizontally in the pipeline, and checking the sidebar on tall pages in desktop mode.

**Acceptance Scenarios**:

1. **Given** the task creation dialog in `/calendar`, **When** setting the due date, **Then** clicking custom date opens a Shamsi calendar popover picker with visual month/day selection and Shamsi month labels.
2. **Given** any scrollable viewport (Kanban board, table, dialog body), **When** scrolling, **Then** the scrollbar thumb is sleek, slim (6-8px), and adapts seamlessly to dark and light modes.
3. **Given** desktop viewport (`lg:` and up), **When** scrolling tall pages, **Then** the sidebar is sticky/fixed (`h-screen sticky top-0`) so the profile card and AI assistant button never disappear below the fold.

---

### Edge Cases

- **Pasted phone numbers with international codes**: Handles prefixes like `+98`, `0098`, leading zeros, spaces, and dashes, normalizing cleanly to 11 digits starting with `0`.
- **Landline vs Mobile distinction for SMS**: When triggering automated or manual SMS campaigns, only numbers matching mobile prefix `09` are queued for SMS gateway; landlines display an informative note.
- **Persian and Arabic digits in numeric inputs**: Digits like `۱۲۳۴۵۶` or `١٢٣٤٥٦` are automatically converted to standard digits for backend persistence while remaining Persian in display.
- **Shamsi leap years and 31/30/29 day months**: The Shamsi date picker popover correctly calculates Esfand leap years and month lengths without invalid date errors.
- **Large financial values**: Numbers in billions or trillions of Tomans render formatted with Persian separators without truncating or breaking line wraps.
- **Terminal deal reopening permissions**: Sales agents attempting to reopen a won or lost deal receive an informative permission toast, while managers are prompted with confirmation.
- **Network errors during deal closing or saving**: When closing or saving a deal fails (e.g. lost reason mandatory, or permission error), the error modal or toast displays the server's Persian error message (`detail`) instead of a cryptic code.
- **Browser zoom levels (80% to 150%)**: Sticky sidebar and layout header flex gracefully without breaking layout or causing double scrollbars.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST replace all raw HTML `<select>` elements in `/calendar`, `/pipeline`, `/campaigns`, `/automations`, and deal sheets with the centralized shadcn `Select` component (`@/components/ui/select.tsx`).
- **FR-002**: System MUST replace all raw HTML `<textarea>` elements across Leads, Pipeline, Customer Profile, Calendar, and Campaigns with styled shadcn `Textarea` (`@/components/ui/textarea.tsx`).
- **FR-003**: System MUST replace all raw unstyled `<input>` and button elements with centralized `@/components/ui/input` and `@/components/ui/button`.
- **FR-004**: All button and select triggers MUST enforce centered vertical text alignment (`items-center justify-between min-h-[40px] leading-none`) with no awkward top/bottom text drift, and consistent optical alignment for icons (`gap-2`, `me-2`).
- **FR-005**: All select dropdown menus MUST enforce Right-to-Left (`dir="rtl"`, `text-right`) text direction, semantic highlighting, and checkmark positioning.
- **FR-006**: All cards across Dashboard, Pipeline, Leads, Automations, and Campaigns MUST adhere to consistent padding tokens (`p-4` or `p-6`), aligned typography baselines, and structured header/content/footer layouts.
- **FR-007**: Numeric inputs (deal values, amounts, budgets) MUST accept both Persian (`۰-۹`) and English (`0-9`) digits, sanitize input, and display dynamic Persian currency helper text with thousand separators (e.g. `معادل ۱۸۵,۰۰۰,۰۰۰ تومان`).
- **FR-008**: System MUST render all numeric metrics, counts, prices, timestamps, table indices, and statistics using Persian digits (`toPersianDigits` / `formatMoney`).
- **FR-009**: Phone number input fields across all modules (Customers, Leads, Profiles, Login) MUST enforce an 11-digit maximum limit (`maxLength={11}`), automatically filter non-numeric characters, and validate against Iranian telecommunication formats (either mobile `^09\d{9}$` or provincial landline `^0[1-8]\d{9}$`) with immediate Persian error feedback.
- **FR-010**: Phone number inputs MUST support paste normalization, automatically stripping `+98`, `0098`, spaces, and dashes into standard 11-digit format starting with `0`.
- **FR-011**: Email input fields across all modules MUST validate standard RFC email syntax and provide clear Persian error feedback upon invalid entry.
- **FR-012**: The deal details sheet (`deal-sheet.tsx`) MUST display a prominent status badge for the deal's current state (`در جریان / Open`, `موفق / Won`, `ناموفق / Lost`) next to the "وضعیت جاری" label.
- **FR-013**: The deal details sheet MUST disable status transition buttons for regular sales agents on terminal deals (Won/Lost). A 'بازگشایی مجدد معامله' (Reopen Deal) action MUST be conditionally enabled only for users with role `admin` or `sales_manager`.
- **FR-014**: System MUST provide immediate visual feedback via toast notifications upon saving changes, updating statuses, or completing asynchronous actions.
- **FR-015**: All destructive operations (including automation rule deletion in `/automations` and deal deletion in `/trash`) MUST utilize shadcn `AlertDialog` with explicit confirmation steps.
- **FR-016**: The task creation modal in `/calendar` MUST provide a Shamsi (Jalali) calendar popover date picker allowing selection of any arbitrary day, month, and year alongside quick duration presets.
- **FR-017**: System MUST apply custom, sleek, theme-adaptive scrollbar styling globally (`globals.css`) for both desktop and mobile viewports, eliminating default wide browser scrollbars.
- **FR-018**: The desktop sidebar (`aside`) MUST be anchored as `h-screen sticky top-0 flex flex-col justify-between` to ensure the bottom section (AI Assistant button and user profile card) is permanently visible across all pages regardless of content height.
- **FR-019**: The top bar on desktop viewports MUST NOT duplicate the full brand header and logo already present in the open sidebar, while keeping notification bell and theme toggle accessible.
- **FR-020**: All inputs and dialogs MUST strictly utilize shadcn/ui components (`@/components/ui/`) without creating duplicate primitives, without hardcoding arbitrary CSS values, and adhering strictly to the Vazirmatn font and semantic tokens.

### Key Entities

- **Centralized Form Primitives**: Reusable, validated controls (`Select`, `Input`, `Textarea`, `Button`, `AlertDialog`, `Dialog`, `Badge`) in `@/components/ui/`.
- **Global Theme & Scroll Styling**: Unified CSS variables and custom scrollbar utility classes defined in `globals.css`.
- **Shamsi Calendar Picker**: Jalali date selection popover component utilizing existing `formatters.jalaliDayInfo` and Shamsi calendar calculations.
- **Localization Utilities**: Extended Persian numeral parser and currency formatter (`toPersianDigits`, `parsePersianDigits`, `formatMoney`).
- **Validation Schemas**: Unified Zod or regex validators for Iranian mobile/landline numbers and RFC-compliant email addresses.
- **Deal Status Presentation Model**: Visual representation pairing status enum values (`open`, `won`, `lost`) with badge tokens, Persian labels («در جریان»، «موفق»، «باخت»), role-based reopen actions, and action button states.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0% raw unstyled HTML `<select>`, `<textarea>`, or browser-native dialogs remain in the CRM client codebase; 100% use shadcn components.
- **SC-002**: 100% of buttons, action triggers, and dropdown triggers display vertically centered text (`leading-none`, `items-center`) and uniform icon margins.
- **SC-003**: 100% of numeric inputs accept both Persian and English digits, with 100% of displayed monetary values formatted in Persian digits with thousand separators.
- **SC-004**: 100% of phone number inputs restrict length to <= 11 digits and enforce valid Iranian telecommunication format (mobile or provincial landline).
- **SC-005**: 100% of email inputs validate syntax and display localized Persian error messages on invalid input.
- **SC-006**: 100% of deal detail sheets clearly indicate current deal status via a color-coded status badge with zero ambiguity about whether a deal is open, won, or lost, and enforce role-based reopening control.
- **SC-007**: 100% of deal save actions and state updates provide immediate visual feedback (toast notification) within 300ms.
- **SC-008**: 100% of scrollable viewports (desktop and mobile) render custom theme-adaptive slim scrollbars (width <= 8px).
- **SC-009**: 0% disappearance of sidebar footer elements across all routes on desktop viewports.
- **SC-010**: 100% of destructive operations (trash, automation deletion) use styled shadcn `AlertDialog` with zero browser-native `confirm()` popups.

## Assumptions

- Standard Iranian phone numbers follow the 11-digit format starting with `09` (mobile) or `0` + province code (landlines like `021`).
- Pasted phone numbers may contain `+98`, `0098`, leading zeros, dashes, or spaces; these are stripped to 11 digits upon paste.
- Terminal deals (Won/Lost) locked for agents can be reopened by Admin or Sales Manager back to Open state.
- Modern browsers support CSS scrollbar styling (`::-webkit-scrollbar` and standard `scrollbar-width: thin`).
- The backend API accepts ISO-8601 UTC date-time strings for task `due_date`.
- No new external runtime dependencies are required; all UI enhancements compose existing Radix UI primitives and Tailwind tokens.
