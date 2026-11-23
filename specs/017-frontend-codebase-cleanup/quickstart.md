# Quickstart & Verification Guide: Frontend Codebase Cleanup

**Feature**: `specs/017-frontend-codebase-cleanup` | **Date**: 2026-11-24

This guide provides runnable scenarios and verification gates to validate all 19 functional requirements end-to-end.

---

## 1. Prerequisites & Baseline Verification

Ensure you are located in the `frontend/` directory with dependencies in sync:

```powershell
cd frontend
npm run typecheck
npm run lint
```

Expected output: Zero TypeScript compilation errors and zero ESLint errors.

---

## 2. Verification Scenarios

### Scenario 1: Dead Code Elimination Verification
Verify that unreferenced UI primitives and files are completely removed:

```powershell
# From repo root
Test-Path frontend/src/components/ui/alert.tsx
Test-Path frontend/src/components/ui/form.tsx
```

**Expected Result**: Both commands return `False`.

Verify that running `npm run typecheck` succeeds after file deletion, proving zero broken imports.

---

### Scenario 2: Digit Normalization & Eastern Numerals Verification
Verify that `toAsciiDigits` in `src/lib/formatters.ts` functions as the single source of truth:

```powershell
node -e "
const { toAsciiDigits } = require('./frontend/src/lib/formatters.ts');
const testInput = '۰۹۱۲۳۴۵۶۷۸۹ - ٠١٢٣٤٥٦٧٨٩';
console.log('Result:', toAsciiDigits(testInput));
"
```

**Expected Result**: Outputs `Result: 09123456789 - 0123456789`.

---

### Scenario 3: Centralized `API_BASE_URL` Check
Verify that no occurrences of hardcoded fallback API URL strings remain in source code:

```powershell
Select-String -Path "frontend/src/**/*.ts", "frontend/src/**/*.tsx" -Pattern '"http://localhost:8000/api/v1"'
```

**Expected Result**: Exactly 1 occurrence found (in `frontend/src/lib/constants.ts`). Zero occurrences in `api.ts`, `use-reporting-stream.ts`, or `campaigns/page.tsx`.

---

### Scenario 4: Drawer & Popover Accessibility Verification
1. **Mobile Menu Drawer**:
   - Open browser at viewport width `375px` on `/dashboard`.
   - Click the hamburger button.
   - Verify that the drawer opens via Radix `Sheet` with `role="dialog"` and `aria-modal="true"`.
   - Press `Escape` key; verify that the drawer closes and focus returns to the hamburger button.
2. **AI Assistant Drawer**:
   - Click the floating sparkles button.
   - Verify that the panel opens as a `<Sheet>` anchored to the side, and backdrop click dismisses cleanly.
3. **Notification Bell**:
   - Click the bell icon; verify it opens via `Popover` with auto-positioning and zero `mousedown` window listeners.

---

### Scenario 5: Brand Logo Theme Tokens & Hardcoded Hex Check
Verify that zero hardcoded hex colors remain in `peyvand-logo.tsx`:

```powershell
Select-String -Path "frontend/src/components/shared/peyvand-logo.tsx" -Pattern '#[0-9a-fA-F]{3,8}'
```

**Expected Result**: Zero occurrences found. All fills and strokes use `hsl(var(--...))` or `currentColor`.

---

### Scenario 6: Full Suite Regression Test
Run the automated test suite to ensure all unit and integration tests pass cleanly:

```powershell
cd frontend
npm test
```

**Expected Result**: All test suites pass.
