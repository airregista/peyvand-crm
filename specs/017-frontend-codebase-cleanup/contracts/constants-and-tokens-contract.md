# Constants, Theme Tokens & Digit Conversion Contract

**Feature**: `specs/017-frontend-codebase-cleanup` | **Date**: 2026-11-24

This contract specifies the authoritative single sources of truth for application constants, design tokens, and numeral conversion utilities.

---

## 1. Single Source of Truth: Digit Normalization

All digit normalization across the application routes through `toAsciiDigits` in `src/lib/formatters.ts`:

```typescript
const PERSIAN_ARABIC_DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

/**
 * Authoritative utility to convert Persian and Arabic-Indic numerals to ASCII digits.
 * Replaces duplicate local implementations in validations.ts and time-picker.tsx.
 */
export function toAsciiDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return "";
  return String(input).replace(/[۰-۹٠-٩]/g, (char) => PERSIAN_ARABIC_DIGIT_MAP[char] ?? char);
}
```

### Callers & Migrations:
1. `src/lib/formatters.ts`: `parsePersianDigits` calls `toAsciiDigits(input)`.
2. `src/lib/validations.ts`: re-exports `toAsciiDigits` directly from `formatters.ts`.
3. `src/components/ui/time-picker.tsx`: deletes local `toEnglishDigits` and calls `toAsciiDigits`.

---

## 2. Single Source of Truth: API Base URL

```typescript
// src/lib/constants.ts
export const API_BASE_URL: string =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
```

### Callers & Migrations:
1. `src/lib/api.ts`:
   ```typescript
   import { API_BASE_URL } from "@/lib/constants";
   ```
2. `src/hooks/use-reporting-stream.ts`:
   ```typescript
   import { API_BASE_URL } from "@/lib/constants";
   // EventSource(`${API_BASE_URL}/reporting/stream`)
   ```
3. `src/app/(dashboard)/campaigns/page.tsx`:
   ```typescript
   import { API_BASE_URL } from "@/lib/constants";
   // EventSource(`${API_BASE_URL}/campaigns/stream`)
   ```

---

## 3. Brand Logo Theme Token Mapping (`PeyvandLogo`)

Eliminating 42 hardcoded hex color literals by mapping SVG strokes and fills to semantic CSS variables:

| Path Element | Replaced Hex Literals | Semantic CSS Variable / Token |
|---|---|---|
| Primary Rings & Wordmark | `#090D12` (light) / `#F8FAFC` (dark) | `hsl(var(--primary))` / `hsl(var(--foreground))` |
| Accent Slash / Marker | `#C4F91A` | `hsl(var(--accent))` |
| Secondary Rings & Subtext | `#68727D` (light) / `#94A3B8` (dark) | `hsl(var(--muted-foreground))` |
| Center Fill Core | `#FFFFFF` (light) / `#090D12` (dark) | `hsl(var(--card))` / `hsl(var(--background))` |
| Monochrome variants | Fixed `#000000` / `#FFFFFF` | `currentColor` |
