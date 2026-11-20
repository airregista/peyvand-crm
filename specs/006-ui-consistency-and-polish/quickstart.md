# Quickstart & Verification Guide: Comprehensive UI/UX Consistency & Polish

**Feature Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20

## Prerequisites

1. Development services running:
   - Backend on `:8000` (Docker or local)
   - Frontend on `:3000` (`cd frontend; npm run dev`)
2. Logged in as Admin (`admin`) or Sales Agent in browser at `http://localhost:3000`.

---

## Verification Scenarios

### Scenario 1: Elimination of Raw Controls & Alignment Verification
1. Visit `http://localhost:3000/calendar`, `http://localhost:3000/pipeline`, and `http://localhost:3000/automations`.
2. Inspect dropdown triggers:
   - Check that all dropdowns render with rounded corners, subtle border, chevron icon, and centered vertical text (`items-center leading-none`).
   - Click to open: verify shadcn animated popover, Right-to-Left alignment (`dir="rtl"`), and checkmarks on selected items.
3. Open a modal or note field (e.g. Activity notes, Deal lost reason):
   - Confirm textarea uses styled shadcn `Textarea` with smooth focus rings, instead of primitive raw `<textarea>`.

### Scenario 2: Persian Numerals & Live Currency Helper
1. Navigate to `/pipeline` and click "معامله جدید" or open an existing open deal.
2. Type digits in Persian (`۱۲۵۰۰۰۰`) or English (`1250000`) into the deal value field.
3. Verify that:
   - The value is accepted without error.
   - A live Persian helper label appears below the input: `معادل: ۱,۲۵۰,۰۰۰ تومان`.

### Scenario 3: Phone (Mobile / Landline) and Email Validation
1. Navigate to `/customers` or `/leads` and click "مشتری جدید" / "سرنخ جدید".
2. In the phone number field:
   - Attempt to type letters or symbols → Verify they are rejected.
   - Attempt to type 12 digits → Verify input halts at 11 digits (`maxLength={11}`).
   - Paste `+98 912 345 6789` → Verify auto-normalized to `09123456789`.
   - Paste corporate landline `۰۲۱-۸۸۷۷-۶۶۵۵` → Verify auto-normalized to `02188776655`.
3. In the email field:
   - Enter `invalid-email` → Verify instant Persian error message (`ایمیل وارد شده نامعتبر است`).
   - Enter `user@peyvand.ir` → Verify error clears.

### Scenario 4: Deal Sheet Terminal State, Status Badge, Role Reopen & Toasts
1. Open the Kanban pipeline at `http://localhost:3000/pipeline`.
2. Click on the deal "قرارداد استقرار ERP سازمانی" (which is currently `WON`).
3. Verify:
   - Next to `وضعیت جاری:`, a prominent green status badge displays: `موفق (Won)`.
   - The redundant "موفق" button is disabled/hidden to prevent no-op clicks.
   - If logged in as Admin, the "بازگشایی مجدد معامله" button is visible; clicking it displays an AlertDialog confirmation.
4. Modify the deal title and click "ذخیره تغییرات":
   - Verify immediate toast notification appears at bottom-start confirming the update (`تغییرات معامله با موفقیت ذخیره شد`).

### Scenario 5: Shamsi Date Picker in Calendar Task Scheduling
1. Open `http://localhost:3000/calendar` and click "ثبت وظیفه جدید".
2. In the due date section:
   - Click "انتخاب تاریخ دلخواه" → Verify Shamsi calendar popover opens showing current Shamsi month and days.
   - Click a future day → Verify date is selected, formatted in Persian, and saved accurately into the calendar.

### Scenario 6: Global Slim Scrollbars & Sticky Desktop Sidebar
1. On a desktop screen, scroll down on tall pages (e.g. `/calendar` or long customer list).
2. Verify:
   - The desktop sidebar remains fixed (`sticky top-0 h-screen`), and the bottom user profile card and AI assistant button remain permanently accessible.
   - Scrollbars throughout the page (horizontal pipeline scroll, modal bodies, table scroll) are sleek and slim (<= 8px width) with rounded thumbs.
