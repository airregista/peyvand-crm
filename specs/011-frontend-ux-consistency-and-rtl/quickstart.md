# Quickstart & Verification Guide: 011-frontend-ux-consistency-and-rtl

**Feature**: `011-frontend-ux-consistency-and-rtl`
**Status**: Ready
**Date**: 2026-11-20

This guide outlines end-to-end verification procedures to confirm all Wave 7 enhancements (Plans 028–033) operate correctly without regressions.

---

## 1. Prerequisites & Environment Setup

Ensure backend services and the frontend dev server are active:

```bash
# Verify backend containers
docker compose ps

# In frontend directory
cd frontend
npm install
npm run dev
```

---

## 2. Automated Quality Gates

Run the three mandatory quality checks from the `frontend/` directory:

```bash
# 1. Typecheck (MUST pass with 0 errors)
npm run typecheck

# 2. Linting (MUST pass with 0 warnings/errors)
npm run lint

# 3. Unit test suite (MUST pass all existing tests + new label-map / constants tests)
npm test
```

---

## 3. End-to-End Visual & Interaction Smoke Tests

### Scenario A: Radix Select RTL Alignment (Plan 033 / Story 1)
1. Open browser at `http://localhost:3000/leads`.
2. Inspect the closed **Status** and **Priority** dropdown triggers:
   - *Expected*: The text is right-aligned (`text-start`), and the chevron icon sits on the far left.
3. Click to open any select dropdown:
   - *Expected*: Dropdown popup coordinates calculate from the right margin; item text begins on the right; the checkmark appears on the left; no horizontal overflow or jump occurs.
4. Navigate to `/pipeline` or `/calendar` and verify dialog/pipeline select dropdowns exhibit identical RTL geometry.

### Scenario B: Shared Form Fields & Real-time Validation (Plan 028 / Story 2)
1. Navigate to `/leads` and click "افزودن سرنخ" (Add Lead).
2. **Phone validation**:
   - Type Persian digits: `۰۹۱۲۳۴۵۶۷۸۹` → *Expected*: normalized to English `09123456789`.
   - Type short number: `09123` → *Expected*: Shows Persian warning `"شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود"`.
   - Paste dirty string: `+98 912 345 6789` → *Expected*: Sanitized directly to `09123456789`.
3. **Email validation**:
   - Type `invalid-email` → *Expected*: Displays `"فرمت ایمیل نامعتبر است"`.
   - Type `test@example.com` → *Expected*: Error clears.
4. Open `/pipeline` and create a deal:
   - Type `25000000` in the amount field → *Expected*: Formats with Persian thousands separators as `۲۵,۰۰۰,۰۰۰ تومان`.

### Scenario C: Standardized Login Validation & Safe Shell State (Plan 031 / Story 3)
1. Navigate to `http://localhost:3000/login`.
2. Enter invalid phone `123456` and submit → *Expected*: Error `"شماره همراه باید ۱۱ رقم بوده و با ۰۹ شروع شود"`.
3. Request OTP for `09120000000` → *Expected*: 120-second countdown initiates (`OTP_RESEND_DELAY_SECONDS`).
4. Inspect unauthenticated state:
   - *Expected*: In unauthenticated sessions, no fake user `"09121234567"` or `"مدیر سیستم"` is visible in the sidebar or header.

### Scenario D: Accessible Sheet Dismissal (Plan 030 / Story 4)
1. Navigate to `/pipeline` and click any deal card to open `DealDetailSheet`.
2. Press the `Escape` key on your keyboard:
   - *Expected*: Drawer smoothly closes and keyboard focus returns to the board.
3. Click another deal to open the drawer again, then click the dimmed backdrop outside the drawer:
   - *Expected*: Drawer closes immediately.
4. Navigate to `/customers` and click a customer row to open `CustomerProfileSheet`. Repeat ESC and backdrop tests:
   - *Expected*: Closes effortlessly with full focus restoration.

### Scenario E: Design System Icons & Tab Primitives (Plans 029 & 032 / Stories 5 & 6)
1. Open the AI Assistant drawer from the top-bar:
   - *Expected*: Quick prompts render Lucide icons (`Search`, `BarChart3`, `Clock`) instead of emojis (🔍, 📊, ⏰).
2. Inspect close buttons, search bars, and action chips across `/customers` and `/leads`:
   - *Expected*: Render through shadcn `Button` and `Input` with visible focus rings.
3. On `/customers`, switch between "اشخاص حقیقی" and "شرکت‌ها و سازمان‌ها":
   - *Expected*: Rendered via `ui/tabs.tsx`, smooth keyboard arrow navigation, reset to page 1.
4. Verify list cards across `/leads`, `/customers`, and `/campaigns`:
   - *Expected*: Unified border, padding, and background card tokens via `ui/card.tsx`.
