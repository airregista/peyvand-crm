# Interface Contracts: Validation & Formatting Utilities

**Feature Branch**: `006-ui-consistency-and-polish` | **Date**: 2026-11-20

## 1. Phone & Email Validation (`@/lib/validations.ts`)

### `validateIranianPhone`

```typescript
export function validateIranianPhone(phone: string): {
  isValid: boolean;
  type: "mobile" | "landline" | "invalid";
  normalized: string;
  error?: string;
};
```

- **Input**: Any raw string typed or pasted by the user.
- **Normalization**: Strips spaces, hyphens, and `+98`/`0098` prefixes; converts Persian/Arabic digits to ASCII.
- **Rules**:
  - If matches `^09\d{9}$`: `isValid: true, type: "mobile"`.
  - If matches `^0[1-8]\d{9}$`: `isValid: true, type: "landline"`.
  - Otherwise: `isValid: false, type: "invalid", error: "شماره تلفن باید ۱۱ رقم و با پیش‌شماره معتبر شروع شود"`.

### `validateEmail`

```typescript
export function validateEmail(email: string): {
  isValid: boolean;
  normalized: string;
  error?: string;
};
```

- **Input**: Raw email string.
- **Rules**: If non-empty and fails `^[^\s@]+@[^\s@]+\.[^\s@]+$`: `isValid: false, error: "ایمیل وارد شده نامعتبر است"`.

---

## 2. Numeral Normalization (`@/lib/formatters.ts`)

### `parsePersianDigits`

```typescript
export function parsePersianDigits(input: string | number | null | undefined): string;
```

- Replaces all Persian digits `[۰-۹]` and Arabic digits `[٠-٩]` with standard ASCII digits `[0-9]`.
- Strips any non-digit character (excluding minus or dot if floating point).

### `formatMoney` (Existing Contract)

```typescript
export function formatMoney(amountToman: number | string | null | undefined, currency?: "IRT" | "USD" | "EUR"): string;
```

- Returns Persian-formatted currency string with thousand separators (e.g. `۱۸۵,۰۰۰,۰۰۰ تومان`).
